import { NextResponse } from "next/server";
import { getOwnedClass } from "@/lib/server-attendance";
import { requireAuthenticatedTeacher } from "@/lib/supabase/auth-guard";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedTeacher(request);
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth.ctx;
  const { searchParams } = new URL(request.url);
  const classId = searchParams.get("classId")?.trim() ?? "";
  const statusFilter = (searchParams.get("status") ?? "ALL").toUpperCase();

  if (!classId) {
    return NextResponse.json(
      { error: "Parameter classId wajib disertakan." },
      { status: 400 }
    );
  }

  const ownedClass = await getOwnedClass(supabase, user.id, classId);
  if (!ownedClass) {
    return NextResponse.json(
      { error: "Kelas tidak ditemukan atau bukan milik akun Anda." },
      { status: 404 }
    );
  }

  if (ownedClass.context_type !== "HOMEROOM") {
    return NextResponse.json({ requests: [] });
  }

  const adminClient = createServiceRoleSupabaseClient();
  if (!adminClient) {
    return NextResponse.json(
      {
        error:
          "Konfigurasi server (SUPABASE_SERVICE_ROLE_KEY) belum diatur oleh admin.",
      },
      { status: 503 }
    );
  }

  try {
    let query = adminClient
      .from("leave_requests")
      .select(
        "id, parent_id, student_id, school_class_id, request_date, status, reason, review_status, reviewed_by_teacher_id, review_note, reviewed_at, created_at"
      )
      .eq("school_class_id", ownedClass.school_class_id)
      .order("request_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(50);

    if (["PENDING", "APPROVED", "REJECTED"].includes(statusFilter)) {
      query = query.eq("review_status", statusFilter);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const rows = data ?? [];
    if (rows.length === 0) {
      return NextResponse.json({ requests: [] });
    }

    const studentIds = [...new Set(rows.map((r) => r.student_id as string))];
    const parentIds = [...new Set(rows.map((r) => r.parent_id as string))];

    const [{ data: studentsData }, { data: parentsData }] = await Promise.all([
      adminClient
        .from("students")
        .select("id, full_name, nis")
        .in("id", studentIds),
      adminClient
        .from("parent_users")
        .select("user_id, full_name")
        .in("user_id", parentIds),
    ]);

    const studentMap = new Map(
      (studentsData ?? []).map((s) => [
        s.id as string,
        { full_name: s.full_name as string, nis: s.nis as string },
      ])
    );
    const parentMap = new Map(
      (parentsData ?? []).map((p) => [p.user_id as string, p.full_name as string])
    );

    return NextResponse.json({
      requests: rows.map((r) => {
        const stu = studentMap.get(r.student_id as string);
        return {
          ...r,
          student_name: stu?.full_name ?? "Siswa",
          student_nis: stu?.nis ?? "",
          parent_name: parentMap.get(r.parent_id as string) ?? "Wali Murid",
        };
      }),
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat pengajuan izin siswa." },
      { status: 500 }
    );
  }
}
