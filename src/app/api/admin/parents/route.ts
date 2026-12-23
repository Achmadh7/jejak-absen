import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/supabase/auth-guard";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/server";
import type { AdminParentListItem, BarcodeFormat } from "@/lib/types";

export async function GET(request: Request) {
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

  try {
    const [{ data: parentsData, error: pErr }, { data: studentsData }, { data: classesData }] =
      await Promise.all([
        adminClient
          .from("parent_users")
          .select("*")
          .order("created_at", { ascending: false }),
        adminClient
          .from("students")
          .select(
            "id, nis, full_name, grade_level, school_class_id, is_active, barcode_value, barcode_format, parent_name, parent_wa_number"
          ),
        adminClient.from("school_classes").select("id, class_name"),
      ]);

    if (pErr) {
      return NextResponse.json({ error: pErr.message }, { status: 500 });
    }

    const classMap = new Map(
      (classesData ?? []).map((c) => [c.id as string, c.class_name as string])
    );
    const studentMap = new Map(
      (studentsData ?? []).map((s) => [s.id as string, s])
    );

    const parents: AdminParentListItem[] = (parentsData ?? []).map((p) => {
      const stu = studentMap.get(p.student_id as string);
      const className = stu
        ? (classMap.get(stu.school_class_id as string) ?? `Kelas ${stu.grade_level}`)
        : "-";
      return {
        user_id: p.user_id as string,
        student_id: p.student_id as string,
        username: p.username as string,
        email: p.email as string,
        full_name: p.full_name as string,
        phone_number: (p.phone_number as string) ?? "",
        is_default_password: Boolean(p.is_default_password),
        created_at: p.created_at as string,
        student_name: (stu?.full_name as string) ?? "-",
        student_nis: (stu?.nis as string) ?? "-",
        class_name: className,
        grade_level: Number(stu?.grade_level ?? 0),
        student_is_active: Boolean(stu?.is_active ?? false),
        student_barcode_value: (stu?.barcode_value as string) ?? "-",
        student_barcode_format: ((stu?.barcode_format as BarcodeFormat) ??
          "QR_CODE") as BarcodeFormat,
        student_parent_name: (stu?.parent_name as string | null) ?? null,
        student_parent_wa_number:
          (stu?.parent_wa_number as string | null) ?? null,
      };
    });

    return NextResponse.json({ parents });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat daftar akun Wali Murid." },
      { status: 500 }
    );
  }
}
