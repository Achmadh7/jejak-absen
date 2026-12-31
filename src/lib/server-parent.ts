import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  LeaveRequestRecord,
  ParentAttendanceItem,
  ParentLinkedStudent,
  ParentMonthlySummary,
  ParentProfile,
  ParentTeacherContact,
  SchoolAnnouncement,
  SessionContext,
  TeacherRole,
} from "@/lib/types";

interface ClassAssignmentRow {
  id: string;
  teacher_id: string;
  school_class_id: string;
  class_name: string;
  subject_name: string | null;
  context_type: SessionContext;
  teachers?:
    | {
        id: string;
        name: string;
        role_type: TeacherRole;
        school_name: string;
        phone_number?: string | null;
      }
    | Array<{
        id: string;
        name: string;
        role_type: TeacherRole;
        school_name: string;
        phone_number?: string | null;
      }>
    | null;
}

function unwrapTeacher(row: ClassAssignmentRow) {
  if (!row.teachers) return null;
  return Array.isArray(row.teachers) ? (row.teachers[0] ?? null) : row.teachers;
}

export async function getParentAndStudentContext(
  adminClient: SupabaseClient,
  parentUserId: string,
  options?: { existingParent?: ParentProfile | null }
): Promise<{
  parent: ParentProfile | null;
  student: ParentLinkedStudent | null;
  teachers: ParentTeacherContact[];
}> {
  let parent = options?.existingParent ?? null;
  if (!parent) {
    const { data: parentRow } = await adminClient
      .from("parent_users")
      .select("*")
      .eq("user_id", parentUserId)
      .maybeSingle();

    if (!parentRow) {
      return { parent: null, student: null, teachers: [] };
    }
    parent = parentRow as ParentProfile;
  }

  const { data: studentRow } = await adminClient
    .from("students")
    .select(
      "id, nis, full_name, grade_level, school_class_id, parent_name, parent_wa_number, is_active"
    )
    .eq("id", parent.student_id)
    .maybeSingle();

  if (!studentRow) {
    return { parent, student: null, teachers: [] };
  }

  const [{ data: schoolClassRow }, { data: assignmentsData }] =
    await Promise.all([
      adminClient
        .from("school_classes")
        .select("id, class_name")
        .eq("id", studentRow.school_class_id)
        .maybeSingle(),
      adminClient
        .from("teacher_classes")
        .select(
          "id, teacher_id, school_class_id, class_name, subject_name, context_type, teachers(id, name, role_type, school_name, phone_number)"
        )
        .eq("school_class_id", studentRow.school_class_id)
        .order("context_type", { ascending: true }),
    ]);

  const assignmentRows = (assignmentsData as ClassAssignmentRow[] | null) ?? [];
  const teachers: ParentTeacherContact[] = [];
  let schoolName = "SDS KUSUMA BANGSA II";

  for (const row of assignmentRows) {
    const t = unwrapTeacher(row);
    if (!t) continue;
    if (t.school_name) schoolName = t.school_name;
    teachers.push({
      teacher_id: t.id,
      name: t.name,
      role_type: t.role_type,
      context_type: row.context_type,
      subject_name: row.subject_name ?? null,
      phone_number: t.phone_number ?? "",
    });
  }

  const student: ParentLinkedStudent = {
    id: studentRow.id,
    nis: studentRow.nis,
    full_name: studentRow.full_name,
    grade_level: studentRow.grade_level,
    school_class_id: studentRow.school_class_id,
    class_name: schoolClassRow?.class_name ?? `Kelas ${studentRow.grade_level}`,
    school_name: schoolName,
    parent_name: studentRow.parent_name ?? null,
    parent_wa_number: studentRow.parent_wa_number ?? null,
    is_active: Boolean(studentRow.is_active),
  };

  return { parent, student, teachers };
}

export async function getParentDailyAttendance(
  adminClient: SupabaseClient,
  studentId: string,
  dateStr: string
): Promise<{
  items: ParentAttendanceItem[];
  leaveRequest: LeaveRequestRecord | null;
}> {
  const [{ data: logsData }, { data: leaveData }] = await Promise.all([
    adminClient
      .from("attendance_logs")
      .select(
        "id, status, recorded_at, input_method, note, session_id, teacher_id, attendance_sessions!inner(id, session_date, context_type, class_id)"
      )
      .eq("student_id", studentId)
      .eq("attendance_sessions.session_date", dateStr)
      .order("recorded_at", { ascending: false }),
    adminClient
      .from("leave_requests")
      .select("*")
      .eq("student_id", studentId)
      .eq("request_date", dateStr)
      .maybeSingle(),
  ]);

  const rawLogs = (logsData ?? []) as Array<{
    id: string;
    status: ParentAttendanceItem["status"];
    recorded_at: string;
    input_method: ParentAttendanceItem["input_method"];
    note: string | null;
    teacher_id: string;
    attendance_sessions:
      | {
          id: string;
          session_date: string;
          context_type: SessionContext;
          class_id: string;
        }
      | Array<{
          id: string;
          session_date: string;
          context_type: SessionContext;
          class_id: string;
        }>;
  }>;

  if (rawLogs.length === 0) {
    return {
      items: [],
      leaveRequest: (leaveData as LeaveRequestRecord | null) ?? null,
    };
  }

  const classIds = [
    ...new Set(
      rawLogs.map((l) => {
        const s = Array.isArray(l.attendance_sessions)
          ? l.attendance_sessions[0]
          : l.attendance_sessions;
        return s.class_id;
      })
    ),
  ];
  const teacherIds = [...new Set(rawLogs.map((l) => l.teacher_id))];

  const [{ data: classesData }, { data: teachersData }] = await Promise.all([
    adminClient
      .from("teacher_classes")
      .select("id, subject_name")
      .in("id", classIds),
    adminClient
      .from("teachers")
      .select("id, name")
      .in("id", teacherIds),
  ]);

  const subjectMap = new Map(
    (classesData ?? []).map((c) => [c.id as string, (c.subject_name as string | null) ?? null])
  );
  const teacherMap = new Map(
    (teachersData ?? []).map((t) => [t.id as string, t.name as string])
  );

  const items: ParentAttendanceItem[] = rawLogs.map((l) => {
    const s = Array.isArray(l.attendance_sessions)
      ? l.attendance_sessions[0]
      : l.attendance_sessions;
    return {
      id: l.id,
      session_date: s.session_date,
      context_type: s.context_type,
      subject_name: subjectMap.get(s.class_id) ?? null,
      teacher_name: teacherMap.get(l.teacher_id) ?? "Guru",
      status: l.status,
      recorded_at: l.recorded_at,
      input_method: l.input_method,
      note: l.note ?? null,
    };
  });

  // Sort HOMEROOM first, then SUBJECT
  items.sort((a, b) => {
    if (a.context_type !== b.context_type) {
      return a.context_type === "HOMEROOM" ? -1 : 1;
    }
    return b.recorded_at.localeCompare(a.recorded_at);
  });

  return {
    items,
    leaveRequest: (leaveData as LeaveRequestRecord | null) ?? null,
  };
}

export async function getParentMonthlyHistory(
  adminClient: SupabaseClient,
  studentId: string,
  month: number,
  year: number
): Promise<{
  summary: ParentMonthlySummary;
  items: ParentAttendanceItem[];
}> {
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const endDate = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

  const { data: logsData } = await adminClient
    .from("attendance_logs")
    .select(
      "id, status, recorded_at, input_method, note, session_id, teacher_id, attendance_sessions!inner(id, session_date, context_type, class_id)"
    )
    .eq("student_id", studentId)
    .gte("attendance_sessions.session_date", startDate)
    .lte("attendance_sessions.session_date", endDate)
    .order("recorded_at", { ascending: false });

  const rawLogs = (logsData ?? []) as Array<{
    id: string;
    status: ParentAttendanceItem["status"];
    recorded_at: string;
    input_method: ParentAttendanceItem["input_method"];
    note: string | null;
    teacher_id: string;
    attendance_sessions:
      | {
          id: string;
          session_date: string;
          context_type: SessionContext;
          class_id: string;
        }
      | Array<{
          id: string;
          session_date: string;
          context_type: SessionContext;
          class_id: string;
        }>;
  }>;

  const classIds = [
    ...new Set(
      rawLogs.map((l) => {
        const s = Array.isArray(l.attendance_sessions)
          ? l.attendance_sessions[0]
          : l.attendance_sessions;
        return s.class_id;
      })
    ),
  ];
  const teacherIds = [...new Set(rawLogs.map((l) => l.teacher_id))];

  const [{ data: classesData }, { data: teachersData }] =
    rawLogs.length > 0
      ? await Promise.all([
          adminClient
            .from("teacher_classes")
            .select("id, subject_name")
            .in("id", classIds),
          adminClient
            .from("teachers")
            .select("id, name")
            .in("id", teacherIds),
        ])
      : [{ data: [] }, { data: [] }];

  const subjectMap = new Map(
    (classesData ?? []).map((c) => [c.id as string, (c.subject_name as string | null) ?? null])
  );
  const teacherMap = new Map(
    (teachersData ?? []).map((t) => [t.id as string, t.name as string])
  );

  let hadirCount = 0;
  let sakitCount = 0;
  let izinCount = 0;
  let alpaCount = 0;

  const items: ParentAttendanceItem[] = rawLogs.map((l) => {
    const s = Array.isArray(l.attendance_sessions)
      ? l.attendance_sessions[0]
      : l.attendance_sessions;
    if (l.status === "H" || l.status === "T") hadirCount++;
    else if (l.status === "S") sakitCount++;
    else if (l.status === "I") izinCount++;
    else if (l.status === "A") alpaCount++;

    return {
      id: l.id,
      session_date: s.session_date,
      context_type: s.context_type,
      subject_name: subjectMap.get(s.class_id) ?? null,
      teacher_name: teacherMap.get(l.teacher_id) ?? "Guru",
      status: l.status,
      recorded_at: l.recorded_at,
      input_method: l.input_method,
      note: l.note ?? null,
    };
  });

  items.sort((a, b) => {
    if (a.session_date !== b.session_date) {
      return b.session_date.localeCompare(a.session_date);
    }
    if (a.context_type !== b.context_type) {
      return a.context_type === "HOMEROOM" ? -1 : 1;
    }
    return b.recorded_at.localeCompare(a.recorded_at);
  });

  const totalRecorded = items.length;
  const presentPercentage =
    totalRecorded > 0 ? Math.round((hadirCount / totalRecorded) * 100) : 0;

  return {
    summary: {
      totalRecorded,
      hadirCount,
      sakitCount,
      izinCount,
      alpaCount,
      presentPercentage,
    },
    items,
  };
}

export async function getAnnouncementsForSchoolClass(
  adminClient: SupabaseClient,
  schoolClassId: string | null,
  limit = 20
): Promise<SchoolAnnouncement[]> {
  let query = adminClient
    .from("school_announcements")
    .select(
      "id, title, body, category, target_school_class_id, due_date, created_by_teacher_id, is_pinned, published_at, created_at"
    )
    .order("is_pinned", { ascending: false })
    .order("published_at", { ascending: false })
    .limit(limit);

  if (schoolClassId) {
    query = query.or(
      `target_school_class_id.is.null,target_school_class_id.eq.${schoolClassId}`
    );
  }

  const { data } = await query;
  const rows = (data as SchoolAnnouncement[] | null) ?? [];
  if (rows.length === 0) return [];

  const targetIds = [
    ...new Set(
      rows
        .map((r) => r.target_school_class_id)
        .filter((id): id is string => Boolean(id))
    ),
  ];
  const teacherIds = [
    ...new Set(
      rows
        .map((r) => r.created_by_teacher_id)
        .filter((id): id is string => Boolean(id))
    ),
  ];

  const [{ data: classesData }, { data: teachersData }] = await Promise.all([
    targetIds.length > 0
      ? adminClient
          .from("school_classes")
          .select("id, class_name")
          .in("id", targetIds)
      : Promise.resolve({ data: [] }),
    teacherIds.length > 0
      ? adminClient.from("teachers").select("id, name").in("id", teacherIds)
      : Promise.resolve({ data: [] }),
  ]);

  const classMap = new Map(
    (classesData ?? []).map((c) => [c.id as string, c.class_name as string])
  );
  const teacherMap = new Map(
    (teachersData ?? []).map((t) => [t.id as string, t.name as string])
  );

  return rows.map((r) => ({
    ...r,
    target_class_name: r.target_school_class_id
      ? (classMap.get(r.target_school_class_id) ?? null)
      : null,
    author_name: r.created_by_teacher_id
      ? (teacherMap.get(r.created_by_teacher_id) ?? "Guru")
      : "Admin Sekolah",
  }));
}
