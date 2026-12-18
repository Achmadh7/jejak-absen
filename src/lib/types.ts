export type TeacherRole = "HOMEROOM" | "SUBJECT" | "BOTH";
export type SessionContext = "HOMEROOM" | "SUBJECT";
export type AttendanceStatus = "H" | "T" | "S" | "I" | "A";
export type InputMethod = "BARCODE_SCAN" | "MANUAL";
export type BarcodeFormat = "QR_CODE" | "CODE_128";
export type WaMode = "OFF" | "WA_LINK" | "GATEWAY";
export type WaNotifyStatus = "SKIPPED" | "PENDING" | "SENT" | "FAILED";
export type AccountType = "TEACHER" | "ADMIN";

export interface SchoolClass {
  id: string;
  class_key: string;
  class_name: string;
  grade_level: number;
  created_at: string;
}

export interface AdminProfile {
  user_id: string;
  username: string;
  email: string;
  full_name: string;
  school_name: string;
  created_at: string;
}

export interface TeacherRosterItem {
  id: string;
  name: string;
  email_prefix: string;
  email: string;
  role_type: TeacherRole;
  homeroom_class_name: string | null;
  homeroom_grade: number | null;
  school_name: string;
}

export interface TeacherProfile extends TeacherRosterItem {
  late_cutoff_time: string;
  wa_mode: WaMode;
  is_default_password: boolean;
  created_at: string;
}

export interface TeacherPrivateSettings {
  teacher_id: string;
  wa_gateway_url: string;
  wa_gateway_token: string;
  updated_at: string;
}

export interface TeacherClass {
  id: string;
  teacher_id: string;
  school_class_id: string;
  grade_level: number;
  class_name: string;
  subject_name: string | null;
  context_type: SessionContext;
  created_at: string;
}

export interface StudentRecord {
  id: string;
  teacher_id: string | null;
  class_id: string | null;
  school_class_id: string;
  grade_level: number;
  nis: string;
  full_name: string;
  barcode_value: string;
  barcode_format: BarcodeFormat;
  parent_name: string | null;
  parent_wa_number: string | null;
  is_active: boolean;
  created_at: string;
}

export type StudentMutationTag = "Keluar" | "Pindah Kelas";

export interface HistoricalStudentRecord extends StudentRecord {
  mutation_tag: StudentMutationTag;
}

export interface AttendanceSession {
  id: string;
  teacher_id: string;
  class_id: string;
  session_date: string;
  context_type: SessionContext;
  topic_note: string | null;
  created_at: string;
}

export interface AttendanceLog {
  id: string;
  teacher_id: string;
  session_id: string;
  student_id: string;
  status: AttendanceStatus;
  recorded_at: string;
  input_method: InputMethod;
  note: string | null;
  wa_status: WaNotifyStatus;
}

export interface AttendanceLogWithStudent extends AttendanceLog {
  student?: Pick<
    StudentRecord,
    "id" | "nis" | "full_name" | "grade_level" | "barcode_value" | "parent_name" | "parent_wa_number"
  >;
}

export interface ClassAttendanceSummary {
  totalStudents: number;
  recordedCount: number;
  unrecordedCount: number;
  hadirCount: number;
  terlambatCount: number;
  sakitCount: number;
  izinCount: number;
  alpaCount: number;
  presentPercentage: number;
}

export interface TrafficPoint {
  date: string;
  label: string;
  hadir: number;
  terlambat: number;
  sakit: number;
  izin: number;
  alpa: number;
  totalLogs: number;
  presentRate: number;
}

export interface SchoolClassOverviewItem {
  schoolClass: SchoolClass;
  assignedTeachers: Array<{
    teacherId: string;
    teacherName: string;
    emailPrefix: string;
    contextType: SessionContext;
    subjectName: string | null;
  }>;
  students: StudentRecord[];
  inactiveStudents?: StudentRecord[];
  todaySummary: ClassAttendanceSummary;
}
