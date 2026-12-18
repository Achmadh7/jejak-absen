import { NextResponse } from "next/server";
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
  const now = new Date();
  const month = Number(searchParams.get("month") ?? now.getMonth() + 1);
  const year = Number(searchParams.get("year") ?? now.getFullYear());

  if (!classId || month < 1 || month > 12 || year < 2020 || year > 2100) {
    return NextResponse.json(
      { error: "Parameter classId, month (1-12), dan year wajib valid." },
      { status: 400 }
    );
  }

  const scope = await resolveTeacherClassScope(supabase, user.id, classId);
  if (!scope.ok) {
    return NextResponse.json({ error: scope.error }, { status: scope.status });
  }

  const classIds = scope.scopedClasses.map((c) => c.id);
  const schoolClassIds = scope.scopedClasses.map((c) => c.school_class_id);

  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

  const [{ data: sessions }, studentResult] = await Promise.all([
    supabase
      .from("attendance_sessions")
      .select("id, session_date, context_type")
      .eq("teacher_id", user.id)
      .in("class_id", classIds)
      .gte("session_date", startDate)
      .lte("session_date", endDate)
      .order("session_date", { ascending: false }),
    fetchStudentsForSchoolClasses(supabase, schoolClassIds),
  ]);

  const sessionMap = new Map(
    (sessions ?? []).map((s) => [s.id as string, s.session_date as string])
  );
  const sessionIds = [...sessionMap.keys()];
  const rawLogs = await fetchAllAttendanceLogsForSessions(
    supabase,
    user.id,
    sessionIds
  );

  const logs: Array<AttendanceLog & { session_date: string }> = rawLogs.map(
    (l) => ({
      ...l,
      session_date: sessionMap.get(l.session_id) ?? "",
    })
  );

  const historicalStudents = await fetchHistoricalStudentsForLogs(
    supabase,
    studentResult.students,
    logs,
    schoolClassIds
  );

  const representativeClass = scope.teacherClass;

  return NextResponse.json({
    teacherClass: representativeClass,
    month,
    year,
    students: studentResult.students,
    historicalStudents,
    logs,
  });
}
