import { NextResponse } from "next/server";
import {
  normalizeClassKey,
  parseStudentsCsv,
} from "@/lib/attendance-rules";
import {
  assignOrMergeTeacherClass,
  ensureSchoolClass,
} from "@/lib/server-attendance";
import { requireAdminUser } from "@/lib/supabase/auth-guard";
import type {
  SchoolClass,
  SessionContext,
  StudentRecord,
  TeacherClass,
  TeacherProfile,
} from "@/lib/types";
import { normalizeIndonesianPhone } from "@/lib/whatsapp";

export async function GET(request: Request) {
  const auth = await requireAdminUser(request);
  if (!auth.ok) return auth.response;

  const { supabase, admin } = auth.ctx;
  const { searchParams } = new URL(request.url);
  const schoolClassId = searchParams.get("schoolClassId")?.trim() ?? "";

  const [
    { data: schoolClassesData },
    { data: teachersData },
    { data: teacherClassesData },
    { data: allStudentsData },
  ] = await Promise.all([
    supabase
      .from("school_classes")
      .select("*")
      .order("grade_level", { ascending: true })
      .order("class_name", { ascending: true }),
    supabase.from("teachers").select("*").order("name", { ascending: true }),
    supabase
      .from("teacher_classes")
      .select("*")
      .order("context_type", { ascending: true })
      .order("class_name", { ascending: true }),
    supabase
      .from("students")
      .select("*")
      .eq("is_active", true)
      .order("full_name", { ascending: true }),
  ]);

  const schoolClasses = (schoolClassesData as SchoolClass[] | null) ?? [];
  const teachers = (teachersData as TeacherProfile[] | null) ?? [];
  const teacherClasses = (teacherClassesData as TeacherClass[] | null) ?? [];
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
    teachers: teachers.map((t) => ({
      ...t,
      classes: teacherClasses.filter((tc) => tc.teacher_id === t.id),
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
      action?: "import_students" | "assign_class" | "remove_assignment";
      defaultClassName?: string;
      defaultGrade?: number;
      csvText?: string;
      teacherId?: string;
      className?: string;
      gradeLevel?: number;
      subjectName?: string | null;
      contextType?: SessionContext;
      assignmentId?: string;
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

      // Resolve unique school classes for all CSV rows
      const classCache = new Map<string, SchoolClass>();
      const preparedRows = [];
      const extraErrors = [...parsed.errors];

      for (const row of parsed.rows) {
        const rawCls = row.class_name || defaultClassName || `Kelas ${row.grade_level}A`;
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

    if (body.action === "assign_class") {
      const teacherId = body.teacherId?.trim() ?? "";
      const rawClassName = body.className?.trim() ?? "";
      const gradeLevel = Number(body.gradeLevel ?? 1);
      const contextType: SessionContext =
        body.contextType === "SUBJECT" ? "SUBJECT" : "HOMEROOM";
      const subjectName =
        contextType === "SUBJECT" ? body.subjectName?.trim() || null : null;

      if (
        !teacherId ||
        !rawClassName ||
        !Number.isInteger(gradeLevel) ||
        gradeLevel < 1 ||
        gradeLevel > 6
      ) {
        return NextResponse.json(
          { error: "Guru, nama kelas, dan tingkat (1 sampai 6) wajib diisi." },
          { status: 400 }
        );
      }
      if (contextType === "SUBJECT" && !subjectName) {
        return NextResponse.json(
          { error: "Nama mata pelajaran wajib diisi untuk Guru Bidang." },
          { status: 400 }
        );
      }

      const result = await assignOrMergeTeacherClass(supabase, {
        teacherId,
        className: rawClassName,
        gradeLevel,
        subjectName,
        contextType,
      });

      if (result.error || !result.teacherClass) {
        return NextResponse.json(
          { error: result.error ?? "Gagal menugaskan kelas." },
          { status: result.status }
        );
      }

      return NextResponse.json(
        { teacherClass: result.teacherClass },
        { status: result.status }
      );
    }

    if (body.action === "remove_assignment") {
      const assignmentId = body.assignmentId?.trim() ?? "";
      if (!assignmentId) {
        return NextResponse.json(
          { error: "ID penugasan wajib diisi." },
          { status: 400 }
        );
      }

      const { error } = await supabase
        .from("teacher_classes")
        .delete()
        .eq("id", assignmentId);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json(
      { error: "Aksi tidak dikenal." },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { error: "Gagal memproses manajemen master sekolah." },
      { status: 500 }
    );
  }
}
