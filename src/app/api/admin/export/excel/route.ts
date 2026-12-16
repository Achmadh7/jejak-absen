import { NextResponse } from "next/server";
import { buildSchoolReportSnapshot } from "@/lib/admin-reports";
import { getDateStringInTimeZone } from "@/lib/attendance-rules";
import {
  buildAttendanceWorkbookBuffer,
  buildSchoolWorkbookBuffer,
} from "@/lib/excel-export";
import {
  fetchAllAttendanceLogsForSessions,
  fetchStudentsForSchoolClasses,
  resolveTeacherClassScope,
} from "@/lib/server-attendance";
import { requireAdminUser } from "@/lib/supabase/auth-guard";
import type { AttendanceLog } from "@/lib/types";

export async function GET(request: Request) {
  const auth = await requireAdminUser(request);
  if (!auth.ok) return auth.response;

  const { supabase, admin } = auth.ctx;
  const { searchParams } = new URL(request.url);
  const scopeMode = (searchParams.get("scope") ?? "TEACHER").toUpperCase();

  if (scopeMode === "SCHOOL") {
    const dateStr =
      searchParams.get("date")?.trim() || getDateStringInTimeZone(new Date());
    const snapshot = await buildSchoolReportSnapshot(
      supabase,
      admin,
      dateStr,
      14
    );
    const buffer = await buildSchoolWorkbookBuffer(snapshot.exportBundle);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="jejak-hadir-rekap-sekolah-${dateStr}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const teacherId = searchParams.get("teacherId")?.trim() ?? "";
  const classId = searchParams.get("classId")?.trim() ?? "";
  const now = new Date();
  const month = Number(searchParams.get("month") ?? now.getMonth() + 1);
  const year = Number(searchParams.get("year") ?? now.getFullYear());

  if (
    !teacherId ||
    !classId ||
    month < 1 ||
    month > 12 ||
    year < 2020 ||
    year > 2100
  ) {
    return NextResponse.json(
      { error: "Parameter teacherId, classId, month, dan year wajib valid." },
      { status: 400 }
    );
  }

  const scope = await resolveTeacherClassScope(supabase, teacherId, classId);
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
      .select("id, session_date")
      .eq("teacher_id", teacherId)
      .in("class_id", classIds)
      .gte("session_date", startDate)
      .lte("session_date", endDate),
    fetchStudentsForSchoolClasses(supabase, schoolClassIds),
  ]);

  const sessionMap = new Map(
    (sessions ?? []).map((s) => [s.id as string, s.session_date as string])
  );
  const sessionIds = [...sessionMap.keys()];
  const rawLogs = await fetchAllAttendanceLogsForSessions(
    supabase,
    teacherId,
    sessionIds
  );

  const logs: Array<AttendanceLog & { session_date: string }> = rawLogs.map(
    (l) => ({
      ...l,
      session_date: sessionMap.get(l.session_id) ?? "",
    })
  );

  const representativeClass = scope.isCombinedAll
    ? {
        class_name: scope.scopedClasses.map((c) => c.class_name).join(", "),
        grade_level: scope.scopedClasses[0].grade_level,
        subject_name: "Wali + Bidang Gabungan",
        context_type: "HOMEROOM" as const,
      }
    : scope.scopedClasses[0];

  const buffer = await buildAttendanceWorkbookBuffer({
    teacher: scope.teacher,
    teacherClass: representativeClass,
    month,
    year,
    students: studentResult.students,
    logs,
  });

  const safeTeacher = scope.teacher.email_prefix.replace(/[^a-z0-9]+/g, "-");
  const safeClass = (
    scope.isCombinedAll
      ? "semua-kelas-gabungan"
      : representativeClass.class_name
  )
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  const filename = `jejak-hadir-${safeTeacher}-${safeClass}-${year}-${String(month).padStart(2, "0")}.xlsx`;

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
