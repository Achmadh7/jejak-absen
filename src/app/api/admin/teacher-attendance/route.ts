import { NextResponse } from "next/server";
import {
  calculateClassSummary,
  getDateStringInTimeZone,
} from "@/lib/attendance-rules";
import {
  fetchAllAttendanceLogsForSessions,
  fetchStudentsForSchoolClasses,
  resolveTeacherClassScope,
} from "@/lib/server-attendance";
import { requireAdminUser } from "@/lib/supabase/auth-guard";

export async function GET(request: Request) {
  const auth = await requireAdminUser(request);
  if (!auth.ok) return auth.response;

  const { supabase } = auth.ctx;
  const { searchParams } = new URL(request.url);
  const teacherId = searchParams.get("teacherId")?.trim() ?? "";
  const classId = searchParams.get("classId")?.trim() ?? "";
  const dateStr =
    searchParams.get("date")?.trim() || getDateStringInTimeZone(new Date());

  if (!teacherId || !classId) {
    return NextResponse.json(
      { error: "Parameter teacherId dan classId wajib disertakan." },
      { status: 400 }
    );
  }

  const scope = await resolveTeacherClassScope(supabase, teacherId, classId);
  if (!scope.ok) {
    return NextResponse.json({ error: scope.error }, { status: scope.status });
  }

  const classIds = scope.scopedClasses.map((c) => c.id);
  const schoolClassIds = scope.scopedClasses.map((c) => c.school_class_id);

  const [studentResult, { data: sessionsData }] = await Promise.all([
    fetchStudentsForSchoolClasses(supabase, schoolClassIds),
    supabase
      .from("attendance_sessions")
      .select("*")
      .eq("teacher_id", teacherId)
      .in("class_id", classIds)
      .eq("session_date", dateStr),
  ]);

  if (studentResult.error) {
    return NextResponse.json({ error: studentResult.error }, { status: 500 });
  }

  const sessionIds = (sessionsData ?? []).map((s) => s.id as string);
  const logs = await fetchAllAttendanceLogsForSessions(
    supabase,
    teacherId,
    sessionIds
  );

  const students = studentResult.students;
  const logByStudent = new Map(logs.map((l) => [l.student_id, l]));
  const summary = calculateClassSummary(students, logs);

  const entries = students.map((student) => ({
    student,
    log: logByStudent.get(student.id) ?? null,
  }));

  const representativeClass = scope.isCombinedAll
    ? {
        ...scope.scopedClasses[0],
        id: "ALL",
        class_name: "Semua Kelas (Wali + Bidang)",
        subject_name:
          scope.scopedClasses
            .map((c) => c.subject_name)
            .filter(Boolean)
            .join(", ") || null,
      }
    : scope.scopedClasses[0];

  return NextResponse.json({
    date: dateStr,
    teacher: scope.teacher,
    teacherClass: representativeClass,
    summary,
    entries,
  });
}
