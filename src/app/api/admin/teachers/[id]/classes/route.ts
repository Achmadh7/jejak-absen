import { NextResponse } from "next/server";
import { invalidateAdminOverviewCache } from "@/lib/admin-overview-cache";
import { assignTeacherClass } from "@/lib/server-attendance";
import { requireAdminUser } from "@/lib/supabase/auth-guard";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/server";
import {
  safeDeleteTeacherClass,
  syncTeacherRoleInDb,
} from "@/lib/teacher-role-sync";
import type { SessionContext, TeacherProfile } from "@/lib/types";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser(request);
  if (!auth.ok) return auth.response;

  const adminClient = createServiceRoleSupabaseClient();
  if (!adminClient) {
    return NextResponse.json(
      {
        error:
          "Konfigurasi server (SUPABASE_SERVICE_ROLE_KEY) belum diatur di Environment Variables Vercel.",
      },
      { status: 503 }
    );
  }

  const { id: teacherId } = await context.params;
  if (!teacherId?.trim()) {
    return NextResponse.json(
      { error: "ID guru tidak valid." },
      { status: 400 }
    );
  }

  try {
    const body = (await request.json()) as {
      schoolClassId?: string;
      contextType?: SessionContext;
      subjectName?: string | null;
      replaceExistingHomeroom?: boolean;
    };

    const schoolClassId = body.schoolClassId?.trim() ?? "";
    const contextType: SessionContext | null =
      body.contextType === "HOMEROOM" || body.contextType === "SUBJECT"
        ? body.contextType
        : null;
    const subjectName =
      contextType === "SUBJECT" ? body.subjectName?.trim() || "" : null;

    if (!schoolClassId || !contextType) {
      return NextResponse.json(
        { error: "Pilih kelas dan jenis peran (Wali Kelas atau Guru Bidang)." },
        { status: 400 }
      );
    }

    if (contextType === "SUBJECT" && !subjectName) {
      return NextResponse.json(
        { error: "Nama mata pelajaran wajib diisi untuk penugasan Guru Bidang." },
        { status: 400 }
      );
    }

    const [{ data: teacherRow }, { data: schoolClassRow }] = await Promise.all([
      adminClient
        .from("teachers")
        .select("id, name, role_type")
        .eq("id", teacherId)
        .maybeSingle(),
      adminClient
        .from("school_classes")
        .select("id, class_name, grade_level")
        .eq("id", schoolClassId)
        .maybeSingle(),
    ]);

    if (!teacherRow) {
      return NextResponse.json(
        { error: "Profil guru tidak ditemukan." },
        { status: 404 }
      );
    }
    if (!schoolClassRow) {
      return NextResponse.json(
        { error: "Kelas sekolah tidak ditemukan." },
        { status: 404 }
      );
    }

    const teacher = teacherRow as Pick<TeacherProfile, "id" | "name" | "role_type">;
    let displacedTeacherId: string | null = null;

    if (contextType === "HOMEROOM") {
      // Check existing HOMEROOM holder for this target class (SEC-01: 1 class = 1 HOMEROOM)
      const { data: targetHomeroom } = await adminClient
        .from("teacher_classes")
        .select("id, teacher_id, teachers(name)")
        .eq("school_class_id", schoolClassId)
        .eq("context_type", "HOMEROOM")
        .maybeSingle();

      if (targetHomeroom && targetHomeroom.teacher_id !== teacherId) {
        const holderRaw = targetHomeroom.teachers as
          | { name?: string }
          | Array<{ name?: string }>
          | null;
        const holderName = Array.isArray(holderRaw)
          ? holderRaw[0]?.name ?? "guru lain"
          : holderRaw?.name ?? "guru lain";

        if (!body.replaceExistingHomeroom) {
          return NextResponse.json(
            {
              error: `Kelas ${schoolClassRow.class_name} sudah dipegang oleh ${holderName}. Konfirmasi penggantian Wali Kelas terlebih dahulu.`,
              conflict: "HOMEROOM_OCCUPIED",
              existingHomeroomTeacher: {
                id: targetHomeroom.teacher_id as string,
                name: holderName,
              },
            },
            { status: 409 }
          );
        }

        const removedOldHolder = await safeDeleteTeacherClass(
          adminClient,
          targetHomeroom.id as string
        );
        if (!removedOldHolder.ok) {
          return NextResponse.json(
            { error: removedOldHolder.error },
            { status: removedOldHolder.status }
          );
        }
        displacedTeacherId = targetHomeroom.teacher_id as string;
      }

      // If this teacher already held a different HOMEROOM class, safely detach it first
      const { data: ownHomerooms } = await adminClient
        .from("teacher_classes")
        .select("id, school_class_id")
        .eq("teacher_id", teacherId)
        .eq("context_type", "HOMEROOM");

      for (const oldOwn of ownHomerooms ?? []) {
        if (oldOwn.school_class_id !== schoolClassId) {
          const removedOwn = await safeDeleteTeacherClass(
            adminClient,
            oldOwn.id as string
          );
          if (!removedOwn.ok) {
            return NextResponse.json(
              { error: removedOwn.error },
              { status: removedOwn.status }
            );
          }
        }
      }
    }

    const assigned = await assignTeacherClass(adminClient, {
      teacherId,
      className: schoolClassRow.class_name as string,
      gradeLevel: Number(schoolClassRow.grade_level),
      subjectName,
      contextType,
    });

    if (assigned.error || !assigned.teacherClass) {
      return NextResponse.json(
        { error: assigned.error ?? "Gagal menambahkan penugasan kelas." },
        { status: assigned.status }
      );
    }

    const synced = await syncTeacherRoleInDb(
      adminClient,
      teacherId,
      teacher.role_type
    );
    if (displacedTeacherId) {
      await syncTeacherRoleInDb(adminClient, displacedTeacherId, "SUBJECT");
    }

    invalidateAdminOverviewCache();

    return NextResponse.json({
      ok: true,
      teacherClass: assigned.teacherClass,
      roleType: synced.ok ? synced.derived.roleType : teacher.role_type,
      replacedTeacherId: displacedTeacherId,
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal menyimpan penugasan kelas guru." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser(request);
  if (!auth.ok) return auth.response;

  const adminClient = createServiceRoleSupabaseClient();
  if (!adminClient) {
    return NextResponse.json(
      {
        error:
          "Konfigurasi server (SUPABASE_SERVICE_ROLE_KEY) belum diatur di Environment Variables Vercel.",
      },
      { status: 503 }
    );
  }

  const { id: teacherId } = await context.params;
  const { searchParams } = new URL(request.url);
  const teacherClassId = searchParams.get("teacherClassId")?.trim() ?? "";

  if (!teacherId?.trim() || !teacherClassId) {
    return NextResponse.json(
      { error: "ID guru dan ID penugasan kelas wajib disertakan." },
      { status: 400 }
    );
  }

  try {
    const [{ data: teacherRow }, { data: tcRow }] = await Promise.all([
      adminClient
        .from("teachers")
        .select("id, role_type")
        .eq("id", teacherId)
        .maybeSingle(),
      adminClient
        .from("teacher_classes")
        .select("id, teacher_id, class_name, context_type")
        .eq("id", teacherClassId)
        .eq("teacher_id", teacherId)
        .maybeSingle(),
    ]);

    if (!teacherRow || !tcRow) {
      return NextResponse.json(
        { error: "Penugasan kelas tidak ditemukan untuk guru ini." },
        { status: 404 }
      );
    }

    const removed = await safeDeleteTeacherClass(adminClient, teacherClassId);
    if (!removed.ok) {
      return NextResponse.json(
        { error: removed.error },
        { status: removed.status }
      );
    }

    const synced = await syncTeacherRoleInDb(
      adminClient,
      teacherId,
      (teacherRow.role_type as TeacherProfile["role_type"]) ?? "SUBJECT"
    );

    invalidateAdminOverviewCache();

    return NextResponse.json({
      ok: true,
      roleType: synced.ok ? synced.derived.roleType : teacherRow.role_type,
      message: `Penugasan ${tcRow.class_name} berhasil dicabut.`,
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal mencabut penugasan kelas guru." },
      { status: 500 }
    );
  }
}
