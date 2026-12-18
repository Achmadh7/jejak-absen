import { NextResponse } from "next/server";
import {
  calculateClassSummary,
  getDateStringInTimeZone,
} from "@/lib/attendance-rules";
import {
  fetchAllAttendanceLogsForSessions,
  fetchHistoricalStudentsForLogs,
  fetchStudentsForSchoolClasses,
  resolveTeacherClassScope,
} from "@/lib/server-attendance";
import { requireAuthenticatedTeacher } from "@/lib/supabase/auth-guard";
import type { AttendanceLog } from "@/lib/types";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedTeacher(request);
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth.ctx;
  const { searchParams } = new URL(request.url);
  const classId = searchParams.get("classId")?.trim() ?? "";
  const dateStr =
    searchParams.get("date")?.trim() || getDateStringInTimeZone(new Date());

  if (!classId) {
    return NextResponse.json(
      { error: "Parameter classId wajib disertakan." },
      { status: 400 }
    );
  }

  const scope = await resolveTeacherClassScope(supabase, user.id, classId);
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
      .eq("teacher_id", user.id)
      .in("class_id", classIds)
      .eq("session_date", dateStr),
  ]);

  if (studentResult.error) {
    return NextResponse.json({ error: studentResult.error }, { status: 500 });
  }

  const sessionIds = (sessionsData ?? []).map((s) => s.id as string);
  const logs: AttendanceLog[] = await fetchAllAttendanceLogsForSessions(
    supabase,
    user.id,
    sessionIds
  );

  const students = studentResult.students;
  const historicalStudents = await fetchHistoricalStudentsForLogs(
    supabase,
    students,
    logs,
    schoolClassIds
  );
  const summary = calculateClassSummary(students, logs);

  const representativeClass = scope.teacherClass;

  return NextResponse.json({
    date: dateStr,
    teacherClass: representativeClass,
    session: sessionsData?.[0] ?? null,
    students,
    historicalStudents,
    logs,
    summary,
  });
}
