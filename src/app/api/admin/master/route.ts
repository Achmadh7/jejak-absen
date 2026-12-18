import { NextResponse } from "next/server";
import {
  normalizeClassKey,
  parseStudentsCsv,
} from "@/lib/attendance-rules";
import { ensureSchoolClass } from "@/lib/server-attendance";
import { requireAdminUser } from "@/lib/supabase/auth-guard";
import type { SchoolClass, StudentRecord } from "@/lib/types";
import { normalizeIndonesianPhone } from "@/lib/whatsapp";

export async function GET(request: Request) {
  const auth = await requireAdminUser(request);
  if (!auth.ok) return auth.response;

  const { supabase, admin } = auth.ctx;
  const { searchParams } = new URL(request.url);
  const schoolClassId = searchParams.get("schoolClassId")?.trim() ?? "";

  const [{ data: schoolClassesData }, { data: allStudentsData }] =
    await Promise.all([
      supabase
        .from("school_classes")
        .select("*")
        .order("grade_level", { ascending: true })
        .order("class_name", { ascending: true }),
      supabase
        .from("students")
        .select("*")
        .eq("is_active", true)
        .order("full_name", { ascending: true }),
    ]);

  const schoolClasses = (schoolClassesData as SchoolClass[] | null) ?? [];
  const allStudents = (allStudentsData as StudentRecord[] | null) ?? [];

  const countByClass = new Map<string, number>();
  for (const s of allStudents) {
    countByClass.set(
      s.school_class_id,
      (countByClass.get(s.school_class_id) ?? 0) + 1
    );
  }

  const filteredStudents = schoolClassId
    ? allStudents.filter((s) => s.school_class_id === schoolClassId)
    : allStudents.slice(0, 100);

  return NextResponse.json({
    admin,
    schoolClasses: schoolClasses.map((sc) => ({
      ...sc,
      studentCount: countByClass.get(sc.id) ?? 0,
    })),
    students: filteredStudents,
    totalStudents: allStudents.length,
  });
}

export async function POST(request: Request) {
  const auth = await requireAdminUser(request);
  if (!auth.ok) return auth.response;

  const { supabase } = auth.ctx;

  try {
    const body = (await request.json()) as {
      action?: "import_students";
      defaultClassName?: string;
      defaultGrade?: number;
      csvText?: string;
    };

    if (body.action === "import_students") {
      const csvText = body.csvText ?? "";
      const defaultGrade = Number(body.defaultGrade ?? 1);
      const defaultClassName = body.defaultClassName?.trim() ?? "";
      const parsed = parseStudentsCsv(csvText, defaultGrade);

      if (parsed.rows.length === 0) {
        return NextResponse.json(
          { error: parsed.errors[0] ?? "Tidak ada baris siswa valid." },
          { status: 400 }
        );
      }

      const classCache = new Map<string, SchoolClass>();
      const preparedRows = [];
      const extraErrors = [...parsed.errors];

      for (const row of parsed.rows) {
        const rawCls =
          row.class_name || defaultClassName || `Kelas ${row.grade_level}A`;
        const key = normalizeClassKey(rawCls);
        let sc = classCache.get(key);
        if (!sc) {
          const { schoolClass, error } = await ensureSchoolClass(
            supabase,
            rawCls,
            row.grade_level
          );
          if (!schoolClass || error) {
            extraErrors.push(`Gagal membuat kelas ${rawCls}: ${error}`);
            continue;
          }
          classCache.set(key, schoolClass);
          sc = schoolClass;
        }

        preparedRows.push({
          school_class_id: sc.id,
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
        });
      }

      if (preparedRows.length === 0) {
        return NextResponse.json(
          { error: extraErrors[0] ?? "Gagal memproses kelas pada CSV." },
          { status: 400 }
        );
      }

      const { data, error } = await supabase
        .from("students")
        .upsert(preparedRows, { onConflict: "school_class_id,nis" })
        .select("*");

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      return NextResponse.json({
        importedCount: data?.length ?? 0,
        errors: extraErrors,
      });
    }

    return NextResponse.json(
      { error: "Aksi tidak dikenal." },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { error: "Gagal memproses master siswa." },
      { status: 500 }
    );
  }
}
