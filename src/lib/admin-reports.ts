import type { SupabaseClient } from "@supabase/supabase-js";
import {
  calculateClassSummary,
  formatTeacherClassLabel,
  STATUS_LABELS,
} from "@/lib/attendance-rules";
import type { BuildFullTeacherRecapInput } from "@/lib/excel-export";
import { isValidIsoDate } from "@/lib/parent-registration";
import type {
  AdminProfile,
  AttendanceLog,
  AttendanceSession,
  SchoolClass,
  SchoolClassOverviewItem,
  StudentRecord,
  TeacherClass,
  TeacherProfile,
  TeacherRole,
  TrafficPoint,
} from "@/lib/types";

const ROLE_LABEL: Record<TeacherRole, string> = {
  HOMEROOM: "Wali Kelas",
  SUBJECT: "Guru Bidang",
  BOTH: "Wali Kelas & Bidang",
};

export function buildTrailingDateKeys(endDateStr: string, days: number): string[] {
  const safeDays = [7, 14, 30].includes(days) ? days : 14;
  const base = new Date(`${endDateStr}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) return [endDateStr];

  const keys: string[] = [];
  for (let i = safeDays - 1; i >= 0; i--) {
    const d = new Date(base);
    d.setUTCDate(base.getUTCDate() - i);
    keys.push(d.toISOString().slice(0, 10));
  }
  return keys;
}

export function formatShortIdDate(dateKey: string): string {
  const parts = dateKey.split("-");
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}/${parts[1]}`;
}

export async function fetchPaginatedLogsBySessions(
  supabase: SupabaseClient,
  sessionIds: string[]
): Promise<AttendanceLog[]> {
  if (sessionIds.length === 0) return [];
  const logs: AttendanceLog[] = [];
  const idChunkSize = 200;
  const pageSize = 1000;

  for (let i = 0; i < sessionIds.length; i += idChunkSize) {
    const chunk = sessionIds.slice(i, i + idChunkSize);
    let from = 0;

    while (true) {
      const { data } = await supabase
        .from("attendance_logs")
        .select("*")
        .in("session_id", chunk)
        .range(from, from + pageSize - 1);
      if (!data || data.length === 0) break;
      logs.push(...(data as AttendanceLog[]));
      if (data.length < pageSize) break;
      from += pageSize;
    }
  }

  return logs;
}

export function validateDateRange(
  startDate: string,
  endDate: string,
  maxDays = 366
):
  | { ok: true; startDate: string; endDate: string; dayCount: number }
  | { ok: false; error: string } {
  const start = startDate.trim();
  const end = endDate.trim();
  if (!isValidIsoDate(start) || !isValidIsoDate(end)) {
    return {
      ok: false,
      error: "Format tanggal mulai dan selesai harus YYYY-MM-DD yang valid.",
    };
  }
  const startMs = Date.parse(`${start}T00:00:00Z`);
  const endMs = Date.parse(`${end}T00:00:00Z`);
  if (startMs > endMs) {
    return {
      ok: false,
      error: "Tanggal mulai tidak boleh lebih besar dari tanggal selesai.",
    };
  }
  const dayCount = Math.floor((endMs - startMs) / 86_400_000) + 1;
  if (dayCount > maxDays) {
    return {
      ok: false,
      error: `Rentang tanggal maksimal ${maxDays} hari.`,
    };
  }
  return { ok: true, startDate: start, endDate: end, dayCount };
}

async function fetchPaginatedSessionsInRange(
  supabase: SupabaseClient,
  startDate: string,
  endDate: string,
  teacherId?: string
): Promise<{ sessions: AttendanceSession[]; error: string | null }> {
  const sessions: AttendanceSession[] = [];
  const pageSize = 1000;
  let from = 0;

  while (true) {
    let query = supabase
      .from("attendance_sessions")
      .select("*")
      .gte("session_date", startDate)
      .lte("session_date", endDate)
      .order("session_date", { ascending: false })
      .range(from, from + pageSize - 1);

    if (teacherId) {
      query = query.eq("teacher_id", teacherId);
    }

    const { data, error } = await query;
    if (error) {
      return { sessions: [], error: error.message };
    }
    if (!data || data.length === 0) break;
    sessions.push(...(data as AttendanceSession[]));
    if (data.length < pageSize) break;
    from += pageSize;
  }

  return { sessions, error: null };
}

export async function buildFullTeacherRecapSnapshot(
  supabase: SupabaseClient,
  admin: AdminProfile,
  params: {
    startDate: string;
    endDate: string;
    dayCount: number;
    teacherId?: string;
  }
): Promise<
  | { ok: false; status: number; error: string }
  | { ok: true; data: BuildFullTeacherRecapInput; targetTeacher?: TeacherProfile }
> {
  const teacherQuery = params.teacherId
    ? supabase.from("teachers").select("*").eq("id", params.teacherId)
    : supabase.from("teachers").select("*").order("name", { ascending: true });

  const classesQuery = params.teacherId
    ? supabase
        .from("teacher_classes")
        .select("*")
        .eq("teacher_id", params.teacherId)
        .order("context_type", { ascending: true })
        .order("grade_level", { ascending: true })
        .order("class_name", { ascending: true })
    : supabase
        .from("teacher_classes")
        .select("*")
        .order("context_type", { ascending: true })
        .order("grade_level", { ascending: true })
        .order("class_name", { ascending: true });

  const [
    { data: teachersData, error: tErr },
    { data: classesData, error: cErr },
    { data: studentsData, error: sErr },
    sessionsRes,
  ] = await Promise.all([
    teacherQuery,
    classesQuery,
    supabase
      .from("students")
      .select("*")
      .order("grade_level", { ascending: true })
      .order("full_name", { ascending: true }),
    fetchPaginatedSessionsInRange(
      supabase,
      params.startDate,
      params.endDate,
      params.teacherId
    ),
  ]);

  if (tErr || cErr || sErr || sessionsRes.error) {
    return {
      ok: false,
      status: 500,
      error:
        tErr?.message ??
        cErr?.message ??
        sErr?.message ??
        sessionsRes.error ??
        "Gagal memuat data full rekap guru.",
    };
  }

  const teachers = (teachersData as TeacherProfile[] | null) ?? [];
  if (params.teacherId && teachers.length === 0) {
    return {
      ok: false,
      status: 404,
      error: "Akun guru yang dipilih tidak ditemukan.",
    };
  }

  const allClasses = (classesData as TeacherClass[] | null) ?? [];
  const allStudentsRaw = (studentsData as StudentRecord[] | null) ?? [];
  const sessions = sessionsRes.sessions;

  const logs = await fetchPaginatedLogsBySessions(
    supabase,
    sessions.map((s) => s.id)
  );

  const teacherById = new Map(teachers.map((t) => [t.id, t]));
  const teacherClassById = new Map(allClasses.map((tc) => [tc.id, tc]));
  const studentById = new Map(allStudentsRaw.map((s) => [s.id, s]));
  const sessionById = new Map(sessions.map((s) => [s.id, s]));

  const classesByTeacher = new Map<string, TeacherClass[]>();
  for (const tc of allClasses) {
    const arr = classesByTeacher.get(tc.teacher_id) ?? [];
    arr.push(tc);
    classesByTeacher.set(tc.teacher_id, arr);
  }

  const activeStudentsBySchoolClass = new Map<string, StudentRecord[]>();
  for (const stu of allStudentsRaw) {
    if (!stu.is_active) continue;
    const arr = activeStudentsBySchoolClass.get(stu.school_class_id) ?? [];
    arr.push(stu);
    activeStudentsBySchoolClass.set(stu.school_class_id, arr);
  }

  const logsByTeacherClass = new Map<
    string,
    Array<AttendanceLog & { session_date: string }>
  >();
  for (const log of logs) {
    const ses = sessionById.get(log.session_id);
    if (!ses) continue;
    const key = `${ses.teacher_id}:${ses.class_id}`;
    const arr = logsByTeacherClass.get(key) ?? [];
    arr.push({ ...log, session_date: ses.session_date });
    logsByTeacherClass.set(key, arr);
  }

  const teacherSummaries: BuildFullTeacherRecapInput["teacherSummaries"] = [];
  const classRows: BuildFullTeacherRecapInput["classRows"] = [];
  const studentRows: BuildFullTeacherRecapInput["studentRows"] = [];

  for (const teacher of teachers) {
    const roleLabel = ROLE_LABEL[teacher.role_type] ?? teacher.role_type;
    const assigned = classesByTeacher.get(teacher.id) ?? [];
    const teacherActiveDates = new Set<string>();

    let tTotalLogs = 0;
    let tHadir = 0;
    let tSakit = 0;
    let tIzin = 0;
    let tAlpa = 0;
    let tScan = 0;
    let tManual = 0;

    for (const tc of assigned) {
      const classLabel = formatTeacherClassLabel(tc);
      const contextLabel =
        tc.context_type === "HOMEROOM" ? "Wali Kelas" : "Guru Bidang";
      const tcLogs = logsByTeacherClass.get(`${teacher.id}:${tc.id}`) ?? [];
      const activeStudents =
        activeStudentsBySchoolClass.get(tc.school_class_id) ?? [];
      const activeStudentIds = new Set(activeStudents.map((s) => s.id));

      const classActiveDates = new Set<string>();
      const countsByStudent = new Map<
        string,
        { h: number; s: number; i: number; a: number }
      >();

      let cHadir = 0;
      let cSakit = 0;
      let cIzin = 0;
      let cAlpa = 0;
      let cScan = 0;
      let cManual = 0;

      for (const l of tcLogs) {
        classActiveDates.add(l.session_date);
        teacherActiveDates.add(l.session_date);

        if (l.input_method === "BARCODE_SCAN") cScan++;
        else cManual++;

        const cur = countsByStudent.get(l.student_id) ?? {
          h: 0,
          s: 0,
          i: 0,
          a: 0,
        };
        if (l.status === "H" || l.status === "T") {
          cHadir++;
          cur.h++;
        } else if (l.status === "S") {
          cSakit++;
          cur.s++;
        } else if (l.status === "I") {
          cIzin++;
          cur.i++;
        } else if (l.status === "A") {
          cAlpa++;
          cur.a++;
        }
        countsByStudent.set(l.student_id, cur);
      }

      const cTotal = tcLogs.length;
      classRows.push({
        teacherName: teacher.name,
        roleLabel,
        contextLabel,
        classLabel,
        activeStudentCount: activeStudents.length,
        activeDays: classActiveDates.size,
        totalLogs: cTotal,
        hadir: cHadir,
        sakit: cSakit,
        izin: cIzin,
        alpa: cAlpa,
        scanCount: cScan,
        manualCount: cManual,
        presentRate: cTotal > 0 ? Math.round((cHadir / cTotal) * 100) : 0,
      });

      const classStudentList: StudentRecord[] = [...activeStudents];
      for (const loggedStudentId of countsByStudent.keys()) {
        if (!activeStudentIds.has(loggedStudentId)) {
          const hist = studentById.get(loggedStudentId);
          if (hist) classStudentList.push(hist);
        }
      }
      classStudentList.sort((a, b) =>
        a.full_name.localeCompare(b.full_name, "id")
      );

      for (const stu of classStudentList) {
        const sc = countsByStudent.get(stu.id) ?? { h: 0, s: 0, i: 0, a: 0 };
        const stTotal = sc.h + sc.s + sc.i + sc.a;
        const displayName = stu.is_active
          ? stu.full_name
          : `${stu.full_name} (Keluar)`;
        studentRows.push({
          teacherName: teacher.name,
          contextLabel,
          classLabel,
          nis: stu.nis,
          studentName: displayName,
          hadir: sc.h,
          sakit: sc.s,
          izin: sc.i,
          alpa: sc.a,
          totalLogs: stTotal,
          presentRate: stTotal > 0 ? Math.round((sc.h / stTotal) * 100) : 0,
        });
      }

      tTotalLogs += cTotal;
      tHadir += cHadir;
      tSakit += cSakit;
      tIzin += cIzin;
      tAlpa += cAlpa;
      tScan += cScan;
      tManual += cManual;
    }

    teacherSummaries.push({
      name: teacher.name,
      username: teacher.email_prefix,
      roleLabel,
      classCount: assigned.length,
      classesLabel:
        assigned.map((c) => formatTeacherClassLabel(c)).join(" | ") || "-",
      activeDays: teacherActiveDates.size,
      totalLogs: tTotalLogs,
      hadir: tHadir,
      sakit: tSakit,
      izin: tIzin,
      alpa: tAlpa,
      scanCount: tScan,
      manualCount: tManual,
      presentRate: tTotalLogs > 0 ? Math.round((tHadir / tTotalLogs) * 100) : 0,
    });
  }

  const detailLogs: BuildFullTeacherRecapInput["detailLogs"] = [...logs]
    .sort((a, b) => {
      const dateA = sessionById.get(a.session_id)?.session_date ?? "";
      const dateB = sessionById.get(b.session_id)?.session_date ?? "";
      if (dateA !== dateB) return dateB.localeCompare(dateA);
      return b.recorded_at.localeCompare(a.recorded_at);
    })
    .map((log) => {
      const ses = sessionById.get(log.session_id);
      const t = teacherById.get(log.teacher_id);
      const tc = ses ? teacherClassById.get(ses.class_id) : undefined;
      const stu = studentById.get(log.student_id);
      const timeWib = new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date(log.recorded_at));

      return {
        date: ses?.session_date ?? "-",
        timeWib: `${timeWib} WIB`,
        teacherName: t?.name ?? "Guru",
        roleLabel: t ? (ROLE_LABEL[t.role_type] ?? t.role_type) : "-",
        classLabel: tc ? formatTeacherClassLabel(tc) : "-",
        nis: stu?.nis ?? "-",
        studentName: stu
          ? stu.is_active
            ? stu.full_name
            : `${stu.full_name} (Keluar)`
          : "Siswa",
        statusLabel: STATUS_LABELS[log.status],
        methodLabel:
          log.input_method === "BARCODE_SCAN" ? "Scan Barcode" : "Input Manual",
        note: log.note || "-",
      };
    });

  const targetTeacher = params.teacherId ? teachers[0] : undefined;

  return {
    ok: true,
    targetTeacher,
    data: {
      mode: params.teacherId ? "TEACHER_FULL" : "ALL_TEACHERS",
      schoolName: admin.school_name,
      adminName: admin.full_name,
      startDate: params.startDate,
      endDate: params.endDate,
      dayCount: params.dayCount,
      focusTeacherName: targetTeacher?.name,
      focusTeacherUsername: targetTeacher?.email_prefix,
      focusTeacherRole: targetTeacher
        ? (ROLE_LABEL[targetTeacher.role_type] ?? targetTeacher.role_type)
        : undefined,
      teacherSummaries,
      classRows,
      studentRows,
      detailLogs,
    },
  };
}

export async function buildSchoolReportSnapshot(
  supabase: SupabaseClient,
  admin: AdminProfile,
  dateStr: string,
  rangeDays = 14
) {
  const dateKeys = buildTrailingDateKeys(dateStr, rangeDays);
  const startDate = dateKeys[0];

  const [
    { data: teachersData, error: tErr },
    { data: classesData, error: cErr },
    { data: schoolClassesData, error: scErr },
    { data: studentsData, error: sErr },
    { data: sessionsData, error: sesErr },
  ] = await Promise.all([
    supabase.from("teachers").select("*").order("name", { ascending: true }),
    supabase
      .from("teacher_classes")
      .select("*")
      .order("context_type", { ascending: true })
      .order("grade_level", { ascending: true })
      .order("class_name", { ascending: true }),
    supabase
      .from("school_classes")
      .select("*")
      .order("grade_level", { ascending: true })
      .order("class_name", { ascending: true }),
    supabase
      .from("students")
      .select("*")
      .order("grade_level", { ascending: true })
      .order("full_name", { ascending: true }),
    supabase
      .from("attendance_sessions")
      .select("*")
      .gte("session_date", startDate)
      .lte("session_date", dateStr),
  ]);

  if (tErr || cErr || scErr || sErr || sesErr) {
    throw new Error(
      tErr?.message ??
        cErr?.message ??
        scErr?.message ??
        sErr?.message ??
        sesErr?.message ??
        "Gagal memuat ringkasan sekolah."
    );
  }

  const teachers = (teachersData as TeacherProfile[] | null) ?? [];
  const allClasses = (classesData as TeacherClass[] | null) ?? [];
  const schoolClasses = (schoolClassesData as SchoolClass[] | null) ?? [];
  const allStudentsRaw = (studentsData as StudentRecord[] | null) ?? [];
  const allStudents = allStudentsRaw.filter((s) => s.is_active);
  const allInactiveStudents = allStudentsRaw.filter((s) => !s.is_active);
  const allRangeSessions = (sessionsData as AttendanceSession[] | null) ?? [];

  const allRangeLogs = await fetchPaginatedLogsBySessions(
    supabase,
    allRangeSessions.map((s) => s.id)
  );

  // Build maps for fast aggregation
  const sessionDateById = new Map(
    allRangeSessions.map((s) => [s.id, s.session_date])
  );
  const todaySessions = allRangeSessions.filter(
    (s) => s.session_date === dateStr
  );
  const todaySessionIds = new Set(todaySessions.map((s) => s.id));
  const todayLogs = allRangeLogs.filter((l) =>
    todaySessionIds.has(l.session_id)
  );

  const studentsBySchoolClass = new Map<string, StudentRecord[]>();
  for (const stu of allStudents) {
    const arr = studentsBySchoolClass.get(stu.school_class_id) ?? [];
    arr.push(stu);
    studentsBySchoolClass.set(stu.school_class_id, arr);
  }

  const inactiveBySchoolClass = new Map<string, StudentRecord[]>();
  for (const stu of allInactiveStudents) {
    const arr = inactiveBySchoolClass.get(stu.school_class_id) ?? [];
    arr.push(stu);
    inactiveBySchoolClass.set(stu.school_class_id, arr);
  }

  const teacherById = new Map(teachers.map((t) => [t.id, t]));
  const teacherClassById = new Map(allClasses.map((tc) => [tc.id, tc]));
  const studentById = new Map(allStudentsRaw.map((s) => [s.id, s]));

  const sessionsByTeacherClassToday = new Map<string, string[]>();
  for (const ses of todaySessions) {
    const key = `${ses.teacher_id}:${ses.class_id}`;
    const arr = sessionsByTeacherClassToday.get(key) ?? [];
    arr.push(ses.id);
    sessionsByTeacherClassToday.set(key, arr);
  }

  const todayLogsBySession = new Map<string, AttendanceLog[]>();
  for (const log of todayLogs) {
    const arr = todayLogsBySession.get(log.session_id) ?? [];
    arr.push(log);
    todayLogsBySession.set(log.session_id, arr);
  }

  const classesByTeacher = new Map<string, TeacherClass[]>();
  for (const tc of allClasses) {
    const arr = classesByTeacher.get(tc.teacher_id) ?? [];
    arr.push(tc);
    classesByTeacher.set(tc.teacher_id, arr);
  }

  // Daily Traffic Series for 7 / 14 / 30 days
  const trafficBucket = new Map<
    string,
    { h: number; t: number; s: number; i: number; a: number }
  >();
  for (const dk of dateKeys) {
    trafficBucket.set(dk, { h: 0, t: 0, s: 0, i: 0, a: 0 });
  }
  for (const log of allRangeLogs) {
    const dKey = sessionDateById.get(log.session_id);
    if (!dKey) continue;
    const b = trafficBucket.get(dKey);
    if (!b) continue;
    if (log.status === "H" || log.status === "T") b.h++;
    else if (log.status === "S") b.s++;
    else if (log.status === "I") b.i++;
    else if (log.status === "A") b.a++;
  }

  const trafficSeries: TrafficPoint[] = dateKeys.map((dk) => {
    const b = trafficBucket.get(dk) ?? { h: 0, t: 0, s: 0, i: 0, a: 0 };
    const total = b.h + b.t + b.s + b.i + b.a;
    const presentRate =
      total > 0 ? Math.round(((b.h + b.t) / total) * 100) : 0;
    return {
      date: dk,
      label: formatShortIdDate(dk),
      hadir: b.h,
      terlambat: b.t,
      sakit: b.s,
      izin: b.i,
      alpa: b.a,
      totalLogs: total,
      presentRate,
    };
  });

  // Teacher overviews for selected date
  const teacherOverviews = teachers.map((teacher) => {
    const assignedClasses = classesByTeacher.get(teacher.id) ?? [];
    const classSummaries = assignedClasses.map((tc) => {
      const classStudents = studentsBySchoolClass.get(tc.school_class_id) ?? [];
      const matchingSessionIds =
        sessionsByTeacherClassToday.get(`${teacher.id}:${tc.id}`) ?? [];
      const classLogs = matchingSessionIds.flatMap(
        (sid) => todayLogsBySession.get(sid) ?? []
      );
      const summary = calculateClassSummary(classStudents, classLogs);
      return {
        teacherClass: tc,
        summary,
      };
    });

    const totals = classSummaries.reduce(
      (acc, item) => ({
        totalStudents: acc.totalStudents + item.summary.totalStudents,
        recordedCount: acc.recordedCount + item.summary.recordedCount,
        hadirCount: acc.hadirCount + item.summary.hadirCount,
        terlambatCount: acc.terlambatCount + item.summary.terlambatCount,
        sakitCount: acc.sakitCount + item.summary.sakitCount,
        izinCount: acc.izinCount + item.summary.izinCount,
        alpaCount: acc.alpaCount + item.summary.alpaCount,
        unrecordedCount: acc.unrecordedCount + item.summary.unrecordedCount,
      }),
      {
        totalStudents: 0,
        recordedCount: 0,
        hadirCount: 0,
        terlambatCount: 0,
        sakitCount: 0,
        izinCount: 0,
        alpaCount: 0,
        unrecordedCount: 0,
      }
    );

    return {
      teacher,
      classes: classSummaries,
      totals,
    };
  });

  // School classes with full student roster & assigned teachers
  const schoolClassesOverview: SchoolClassOverviewItem[] = schoolClasses.map(
    (sc) => {
      const classStudents = studentsBySchoolClass.get(sc.id) ?? [];
      const matchingTeacherClasses = allClasses.filter(
        (tc) => tc.school_class_id === sc.id
      );

      const assignedTeachers = matchingTeacherClasses.map((tc) => {
        const t = teacherById.get(tc.teacher_id);
        return {
          teacherId: tc.teacher_id,
          teacherName: t?.name ?? "Guru",
          emailPrefix: t?.email_prefix ?? "-",
          contextType: tc.context_type,
          subjectName: tc.subject_name,
        };
      });

      // Prefer HOMEROOM session for the class's daily summary if present, otherwise first available
      const primaryTc =
        matchingTeacherClasses.find((tc) => tc.context_type === "HOMEROOM") ??
        matchingTeacherClasses[0];
      const primarySessionIds = primaryTc
        ? sessionsByTeacherClassToday.get(
            `${primaryTc.teacher_id}:${primaryTc.id}`
          ) ?? []
        : [];
      const primaryLogs = primarySessionIds.flatMap(
        (sid) => todayLogsBySession.get(sid) ?? []
      );
      const todaySummary = calculateClassSummary(classStudents, primaryLogs);

      return {
        schoolClass: sc,
        assignedTeachers,
        students: classStudents,
        inactiveStudents: inactiveBySchoolClass.get(sc.id) ?? [],
        todaySummary,
      };
    }
  );

  let totalScansToday = 0;
  let totalManualToday = 0;
  for (const l of todayLogs) {
    if (l.input_method === "BARCODE_SCAN") totalScansToday++;
    else totalManualToday++;
  }

  // Export-friendly flat structures for school-wide PDF and Excel
  const exportTeacherRows = teacherOverviews.map((item) => ({
    name: item.teacher.name,
    username: item.teacher.email_prefix,
    roleLabel: ROLE_LABEL[item.teacher.role_type],
    classesLabel: item.classes
      .map((c) => formatTeacherClassLabel(c.teacherClass))
      .join(" | "),
    totalStudents: item.totals.totalStudents,
    hadir: item.totals.hadirCount,
    sakit: item.totals.sakitCount,
    izin: item.totals.izinCount,
    alpa: item.totals.alpaCount,
    unrecorded: item.totals.unrecordedCount,
  }));

  const exportClassRows = schoolClassesOverview.map((scItem) => ({
    className: scItem.schoolClass.class_name,
    gradeLevel: scItem.schoolClass.grade_level,
    teachersLabel: scItem.assignedTeachers
      .map(
        (t) =>
          `${t.teacherName} (${
            t.contextType === "HOMEROOM"
              ? t.subjectName
                ? `Wali + ${t.subjectName}`
                : "Wali Kelas"
              : t.subjectName ?? "Bidang"
          })`
      )
      .join(", "),
    studentCount: scItem.students.length,
  }));

  const exportClassStudents = schoolClassesOverview.flatMap((scItem) => {
    const teachersLabel = scItem.assignedTeachers
      .map((t) => t.teacherName)
      .join(", ");
    return scItem.students.map((stu) => ({
      className: scItem.schoolClass.class_name,
      gradeLevel: scItem.schoolClass.grade_level,
      teachersLabel: teachersLabel || "-",
      nis: stu.nis,
      studentName: stu.full_name,
      barcodeValue: stu.barcode_value,
      parentName: stu.parent_name ?? "-",
      parentWa: stu.parent_wa_number ?? "-",
    }));
  });

  const sessionObjById = new Map(todaySessions.map((s) => [s.id, s]));
  const exportDetailLogs = [...todayLogs]
    .sort((a, b) => b.recorded_at.localeCompare(a.recorded_at))
    .map((log) => {
      const ses = sessionObjById.get(log.session_id);
      const t = teacherById.get(log.teacher_id);
      const tc = ses ? teacherClassById.get(ses.class_id) : undefined;
      const stu = studentById.get(log.student_id);
      const timeWib = new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date(log.recorded_at));

      return {
        date: ses?.session_date ?? dateStr,
        timeWib: `${timeWib} WIB`,
        teacherName: t?.name ?? "Guru",
        className: tc?.class_name ?? "-",
        nis: stu?.nis ?? "-",
        studentName: stu?.full_name ?? "Siswa",
        statusLabel: STATUS_LABELS[log.status],
        methodLabel:
          log.input_method === "BARCODE_SCAN" ? "Scan Barcode" : "Input Manual",
        note: log.note || "-",
      };
    });

  return {
    admin,
    date: dateStr,
    schoolTotals: {
      totalTeachers: teachers.length,
      totalClasses: schoolClasses.length,
      totalAssignments: allClasses.length,
      totalUniqueStudents: allStudents.length,
      totalLogsToday: todayLogs.length,
      totalScansToday,
      totalManualToday,
    },
    teachers: teacherOverviews,
    schoolClassesOverview,
    trafficSeries,
    exportBundle: {
      schoolName: admin.school_name,
      adminName: admin.full_name,
      dateStr,
      teacherRows: exportTeacherRows,
      classRows: exportClassRows,
      classStudents: exportClassStudents,
      detailLogs: exportDetailLogs,
    },
  };
}
