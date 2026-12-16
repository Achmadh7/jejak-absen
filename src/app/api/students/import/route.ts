import { NextResponse } from "next/server";
import { parseStudentsCsv } from "@/lib/attendance-rules";
import { getOwnedClass } from "@/lib/server-attendance";
import { requireAuthenticatedTeacher } from "@/lib/supabase/auth-guard";
import { normalizeIndonesianPhone } from "@/lib/whatsapp";

export async function POST(request: Request) {
  const auth = await requireAuthenticatedTeacher(request);
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth.ctx;

  try {
    const body = (await request.json()) as {
      class_id?: string;
      csvText?: string;
    };

    const classId = body.class_id?.trim() ?? "";
    const csvText = body.csvText ?? "";

    if (!classId || !csvText.trim()) {
      return NextResponse.json(
        { error: "Kelas tujuan dan isi CSV wajib diisi." },
        { status: 400 }
      );
    }

    const ownedClass = await getOwnedClass(supabase, user.id, classId);
    if (!ownedClass) {
      return NextResponse.json(
        { error: "Kelas tidak ditemukan atau bukan milik Anda." },
        { status: 404 }
      );
    }

    if (ownedClass.context_type !== "HOMEROOM") {
      return NextResponse.json(
        {
          error:
            "Impor siswa hanya diizinkan untuk Wali Kelas kelas ini atau Admin sekolah.",
        },
        { status: 403 }
      );
    }

    const parsed = parseStudentsCsv(csvText, ownedClass.grade_level);
    if (parsed.rows.length === 0) {
      return NextResponse.json(
        {
          error:
            parsed.errors[0] ?? "Tidak ada baris siswa valid pada file CSV.",
          errors: parsed.errors,
        },
        { status: 400 }
      );
    }

    const records = parsed.rows.map((row) => ({
      teacher_id: user.id,
      class_id: classId,
      school_class_id: ownedClass.school_class_id,
      grade_level: row.grade_level,
      nis: row.nis,
      full_name: row.full_name,
      barcode_value: `STD:${row.nis}`,
      barcode_format: row.barcode_format,
      parent_name: row.parent_name || "",
      parent_wa_number:
        normalizeIndonesianPhone(row.parent_wa_number) ||
        row.parent_wa_number ||
        "",
      is_active: true,
    }));

    const { data, error } = await supabase
      .from("students")
      .upsert(records, {
        onConflict: "school_class_id,nis",
      })
      .select("*");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      importedCount: data?.length ?? 0,
      errors: parsed.errors,
      students: data ?? [],
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal mengimpor data siswa CSV." },
      { status: 500 }
    );
  }
}
