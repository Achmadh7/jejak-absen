import { NextResponse } from "next/server";
import { invalidateAdminOverviewCache } from "@/lib/admin-overview-cache";
import {
  buildAdminStudentUpdatePatch,
  formatStudentConstraintError,
  type AdminUpdateStudentInput,
} from "@/lib/student-admin";
import { requireAdminUser } from "@/lib/supabase/auth-guard";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/server";
import type { SchoolClass, StudentRecord } from "@/lib/types";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminUser(request);
  if (!auth.ok) return auth.response;

  const { supabase } = auth.ctx;
  const { id } = await context.params;

  try {
    const body = (await request.json()) as AdminUpdateStudentInput;

    const { data: existingRow, error: existErr } = await supabase
      .from("students")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (existErr) {
      return NextResponse.json({ error: existErr.message }, { status: 500 });
    }
    if (!existingRow) {
      return NextResponse.json(
        { error: "Data siswa tidak ditemukan." },
        { status: 404 }
      );
    }

    const existingStudent = existingRow as StudentRecord;
    let targetClass: Pick<SchoolClass, "id" | "class_name" | "grade_level"> | null =
      null;

    const requestedTargetClassId = body.target_school_class_id?.trim() ?? "";
    if (requestedTargetClassId) {
      const { data: scRow, error: scErr } = await supabase
        .from("school_classes")
        .select("id, class_name, grade_level")
        .eq("id", requestedTargetClassId)
        .maybeSingle();

      if (scErr || !scRow) {
        return NextResponse.json(
          { error: "Kelas tujuan tidak ditemukan." },
          { status: 404 }
        );
      }
      targetClass = scRow as Pick<SchoolClass, "id" | "class_name" | "grade_level">;
    }

    const built = buildAdminStudentUpdatePatch(body, targetClass);
    if (!built.ok) {
      return NextResponse.json({ error: built.error }, { status: 400 });
    }

    const { data: updated, error: updateErr } = await supabase
      .from("students")
      .update(built.patch)
      .eq("id", id)
      .select("*")
      .single();

    if (updateErr) {
      const candidateNis =
        typeof built.patch.nis === "string" ? built.patch.nis : existingStudent.nis;
      return NextResponse.json(
        { error: formatStudentConstraintError(updateErr.message, candidateNis) },
        { status: 400 }
      );
    }

    // Keep pending leave requests aligned with the student's new class so the new homeroom teacher reviews them.
    if (targetClass && targetClass.id !== existingStudent.school_class_id) {
      const adminClient = createServiceRoleSupabaseClient();
      if (adminClient) {
        const { error: lrErr } = await adminClient
          .from("leave_requests")
          .update({ school_class_id: targetClass.id })
          .eq("student_id", id)
          .eq("review_status", "PENDING");
        if (lrErr) {
          return NextResponse.json(
            {
              error:
                "Siswa dipindahkan, tetapi gagal memindahkan pengajuan izin yang masih menunggu: " +
                lrErr.message,
            },
            { status: 500 }
          );
        }
      }
    }

    invalidateAdminOverviewCache();
    return NextResponse.json({
      student: updated,
      targetClassName: targetClass?.class_name ?? null,
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memperbarui data siswa." },
      { status: 500 }
    );
  }
}
