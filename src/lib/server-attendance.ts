import type { SupabaseClient } from "@supabase/supabase-js";
import {
  formatCanonicalClassName,
  normalizeClassKey,
} from "@/lib/attendance-rules";
import { toHistoricalStudents } from "@/lib/student-admin";
import type {
  AttendanceLog,
  AttendanceSession,
  HistoricalStudentRecord,
  SchoolClass,
  SessionContext,
  StudentRecord,
  TeacherClass,
  TeacherPrivateSettings,
  TeacherProfile,
} from "@/lib/types";

export async function getTeacherProfileAndClasses(
  supabase: SupabaseClient,
  teacherId: string,
  options?: { includePrivateSettings?: boolean }
): Promise<{
  teacher: TeacherProfile | null;
  classes: TeacherClass[];
  privateSettings: TeacherPrivateSettings | null;
}> {
  const includePrivate = options?.includePrivateSettings ?? true;
  const [{ data: teacher }, { data: classes }, privateSettingsRes] =
    await Promise.all([
      supabase.from("teachers").select("*").eq("id", teacherId).maybeSingle(),
      supabase
        .from("teacher_classes")
        .select("*")
        .eq("teacher_id", teacherId)
        .order("context_type", { ascending: true })
        .order("grade_level", { ascending: true })
        .order("class_name", { ascending: true }),
      includePrivate
        ? supabase
            .from("teacher_private_settings")
            .select("*")
            .eq("teacher_id", teacherId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  return {
    teacher: (teacher as TeacherProfile | null) ?? null,
    classes: (classes as TeacherClass[] | null) ?? [],
    privateSettings:
      (privateSettingsRes.data as TeacherPrivateSettings | null) ?? null,
  };
}

export async function getOwnedClass(
  supabase: SupabaseClient,
  teacherId: string,
  classId: string
): Promise<TeacherClass | null> {
  const { data } = await supabase
    .from("teacher_classes")
    .select("*")
    .eq("id", classId)
    .eq("teacher_id", teacherId)
    .maybeSingle();

  return (data as TeacherClass | null) ?? null;
}

export async function resolveTeacherClassScope(
  supabase: SupabaseClient,
  teacherId: string,
  classIdParam: string
): Promise<
  | {
      ok: true;
      teacher: TeacherProfile;
      teacherClass: TeacherClass;
      scopedClasses: TeacherClass[];
    }
  | { ok: false; status: number; error: string }
> {
  const { teacher, classes } = await getTeacherProfileAndClasses(
    supabase,
    teacherId,
    { includePrivateSettings: false }
  );

  if (!teacher) {
    return { ok: false, status: 404, error: "Profil guru tidak ditemukan." };
  }

  if (classIdParam === "ALL") {
    return {
      ok: false,
      status: 400,
      error:
        "Data Wali Kelas dan Kelas Bidang dipisahkan. Pilih satu kelas atau bidang tertentu.",
    };
  }

  const owned = classes.find((c) => c.id === classIdParam);
  if (!owned) {
    return {
      ok: false,
      status: 404,
      error: "Kelas tidak ditemukan atau bukan milik akun Anda.",
    };
  }

  return {
    ok: true,
    teacher,
    teacherClass: owned,
    scopedClasses: [owned],
  };
}

export async function assignTeacherClass(
  supabase: SupabaseClient,
  params: {
    teacherId: string;
    className: string;
    gradeLevel: number;
    subjectName: string | null;
    contextType: SessionContext;
  }
): Promise<{ teacherClass: TeacherClass | null; error: string | null; status: number }> {
  const canonicalClass = formatCanonicalClassName(params.className);
  const targetKey = normalizeClassKey(canonicalClass);
  const normalizedSubject =
    params.contextType === "SUBJECT" ? params.subjectName?.trim() || null : null;

  const { data: existingClasses } = await supabase
    .from("teacher_classes")
    .select("*")
    .eq("teacher_id", params.teacherId);

  const currentList = (existingClasses as TeacherClass[] | null) ?? [];
  const exactDuplicate = currentList.find(
    (c) =>
      c.context_type === params.contextType &&
      normalizeClassKey(c.class_name) === targetKey &&
      (c.subject_name?.trim().toLowerCase() ?? "") ===
        (normalizedSubject?.toLowerCase() ?? "")
  );

  if (exactDuplicate) {
    return {
      teacherClass: exactDuplicate,
      error: null,
      status: 200,
    };
  }

  const { data: inserted, error } = await supabase
    .from("teacher_classes")
    .insert({
      teacher_id: params.teacherId,
      grade_level: params.gradeLevel,
      class_name: canonicalClass,
      subject_name: normalizedSubject,
      context_type: params.contextType,
    })
    .select("*")
    .single();

  if (error) {
    return { teacherClass: null, error: error.message, status: 400 };
  }

  return {
    teacherClass: inserted as TeacherClass,
    error: null,
    status: 201,
  };
}

export async function ensureSchoolClass(
  supabase: SupabaseClient,
  className: string,
  gradeLevel: number
): Promise<{ schoolClass: SchoolClass | null; error: string | null }> {
  const classKey = normalizeClassKey(className);
  const canonicalName = formatCanonicalClassName(className);
  if (!classKey) {
    return { schoolClass: null, error: "Nama kelas tidak valid." };
  }

  const { data: existing } = await supabase
    .from("school_classes")
    .select("*")
    .eq("class_key", classKey)
    .maybeSingle();

  if (existing) {
    return { schoolClass: existing as SchoolClass, error: null };
  }

  const { data: inserted, error } = await supabase
    .from("school_classes")
    .insert({
      class_key: classKey,
      class_name: canonicalName,
      grade_level: gradeLevel,
    })
    .select("*")
    .single();

  if (error) {
    const { data: retry } = await supabase
      .from("school_classes")
      .select("*")
      .eq("class_key", classKey)
      .maybeSingle();
    if (retry) {
      return { schoolClass: retry as SchoolClass, error: null };
    }
    return { schoolClass: null, error: error.message };
  }

  return { schoolClass: inserted as SchoolClass, error: null };
}

export async function fetchAllStudentsForSchoolClass(
  supabase: SupabaseClient,
  schoolClassId: string,
  searchQuery = ""
): Promise<{ students: StudentRecord[]; error: string | null }> {
  return fetchStudentsForSchoolClasses(supabase, [schoolClassId], searchQuery);
}

export async function fetchStudentsForSchoolClasses(
  supabase: SupabaseClient,
  schoolClassIds: string[],
  searchQuery = ""
): Promise<{ students: StudentRecord[]; error: string | null }> {
  const uniqueIds = [...new Set(schoolClassIds.filter(Boolean))];
  if (uniqueIds.length === 0) {
    return { students: [], error: null };
  }

  let query = supabase
    .from("students")
    .select("*")
    .in("school_class_id", uniqueIds)
    .eq("is_active", true)
    .order("grade_level", { ascending: true })
    .order("full_name", { ascending: true });

  if (searchQuery.trim()) {
    const safeQ = searchQuery.trim().replace(/[%_,()]/g, "");
    if (safeQ) {
      query = query.or(`full_name.ilike.%${safeQ}%,nis.ilike.%${safeQ}%`);
    }
  }

  const { data, error } = await query;
  if (error) {
    return { students: [], error: error.message };
  }
  return { students: (data as StudentRecord[] | null) ?? [], error: null };
}

export async function fetchAllAttendanceLogsForSessions(
  supabase: SupabaseClient,
  teacherId: string,
  sessionIds: string[]
): Promise<AttendanceLog[]> {
  if (sessionIds.length === 0) return [];

  const pageSize = 1000;
  const allLogs: AttendanceLog[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from("attendance_logs")
      .select("*")
      .eq("teacher_id", teacherId)
      .in("session_id", sessionIds)
      .order("recorded_at", { ascending: false })
      .range(from, from + pageSize - 1);

    if (error || !data || data.length === 0) {
      break;
    }

    allLogs.push(...(data as AttendanceLog[]));
    if (data.length < pageSize) {
      break;
    }
    from += pageSize;
  }

  return allLogs;
}

export async function ensureAttendanceSession(
  supabase: SupabaseClient,
  params: {
    teacherId: string;
    classId: string;
    sessionDate: string;
    contextType: TeacherClass["context_type"];
  }
): Promise<{ session: AttendanceSession | null; error: string | null }> {
  const { data: existing } = await supabase
    .from("attendance_sessions")
    .select("*")
    .eq("teacher_id", params.teacherId)
    .eq("class_id", params.classId)
    .eq("session_date", params.sessionDate)
    .eq("context_type", params.contextType)
    .maybeSingle();

  if (existing) {
    return { session: existing as AttendanceSession, error: null };
  }

  const { data: inserted, error } = await supabase
    .from("attendance_sessions")
    .insert({
      teacher_id: params.teacherId,
      class_id: params.classId,
      session_date: params.sessionDate,
      context_type: params.contextType,
    })
    .select("*")
    .single();

  if (error) {
    const { data: retry } = await supabase
      .from("attendance_sessions")
      .select("*")
      .eq("teacher_id", params.teacherId)
      .eq("class_id", params.classId)
      .eq("session_date", params.sessionDate)
      .eq("context_type", params.contextType)
      .maybeSingle();

    if (retry) {
      return { session: retry as AttendanceSession, error: null };
    }
    return { session: null, error: error.message };
  }

  return { session: inserted as AttendanceSession, error: null };
}

export function isSafeGatewayUrl(rawUrl: string): boolean {
  if (!rawUrl.trim()) return true;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function fetchHistoricalStudentsForLogs(
  supabase: SupabaseClient,
  activeStudents: StudentRecord[],
  logs: Array<{ student_id: string }>,
  currentSchoolClassIds: string[]
): Promise<HistoricalStudentRecord[]> {
  const activeIds = new Set(activeStudents.map((s) => s.id));
  const missingIds = [
    ...new Set(
      logs.map((l) => l.student_id).filter((id) => !activeIds.has(id))
    ),
  ];
  if (missingIds.length === 0) return [];

  const { data } = await supabase
    .from("students")
    .select("*")
    .in("id", missingIds);

  return toHistoricalStudents(
    (data as StudentRecord[] | null) ?? [],
    currentSchoolClassIds
  );
}

export async function fetchTeacherMonthlyExportData(
  supabase: SupabaseClient,
  teacherId: string,
  classId: string,
  month: number,
  year: number
): Promise<
  | { ok: false; status: number; error: string }
  | {
      ok: true;
      teacher: TeacherProfile;
      teacherClass: TeacherClass;
      students: StudentRecord[];
      logs: Array<AttendanceLog & { session_date: string }>;
      filenameBase: string;
    }
> {
  if (!classId || !Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2020 || year > 2100) {
    return {
      ok: false,
      status: 400,
      error: "Parameter classId, month, dan year wajib valid.",
    };
  }

  const scope = await resolveTeacherClassScope(supabase, teacherId, classId);
  if (!scope.ok) {
    return scope;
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

  const historicalStudents = await fetchHistoricalStudentsForLogs(
    supabase,
    studentResult.students,
    logs,
    schoolClassIds
  );
  const exportStudents: StudentRecord[] = [
    ...studentResult.students,
    ...historicalStudents.map((hs) => ({
      ...hs,
      full_name: `${hs.full_name} (${hs.mutation_tag})`,
    })),
  ];

  const representativeClass = scope.teacherClass;
  const roleTag =
    representativeClass.context_type === "HOMEROOM" ? "wali" : "bidang";
  const safeClass = `${representativeClass.class_name}-${roleTag}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  const filenameBase = `jejak-absen-${safeClass}-${year}-${String(month).padStart(2, "0")}`;

  return {
    ok: true,
    teacher: scope.teacher,
    teacherClass: representativeClass,
    students: exportStudents,
    logs,
    filenameBase,
  };
}
