package id.sch.sdn1.absensi.data.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class ApiErrorResponse(
    val error: String? = null,
    val message: String? = null
)

@Serializable
data class AuthSessionTokens(
    val accessToken: String,
    val refreshToken: String,
    val expiresAt: Long? = null
)

@Serializable
data class TeacherProfile(
    val id: String,
    val name: String,
    @SerialName("email_prefix") val emailPrefix: String = "",
    val email: String = "",
    @SerialName("role_type") val roleType: String = "HOMEROOM",
    @SerialName("homeroom_class_name") val homeroomClassName: String? = null,
    @SerialName("homeroom_grade") val homeroomGrade: Int? = null,
    @SerialName("school_name") val schoolName: String = "",
    @SerialName("late_cutoff_time") val lateCutoffTime: String = "07:15",
    @SerialName("wa_mode") val waMode: String = "WA_LINK",
    @SerialName("is_default_password") val isDefaultPassword: Boolean = false,
    @SerialName("created_at") val createdAt: String = ""
)

@Serializable
data class PrivateSettingsSummary(
    @SerialName("wa_gateway_url") val waGatewayUrl: String = "",
    @SerialName("has_gateway_token") val hasGatewayToken: Boolean = false
)

@Serializable
data class TeacherClass(
    val id: String,
    @SerialName("teacher_id") val teacherId: String = "",
    @SerialName("school_class_id") val schoolClassId: String = "",
    @SerialName("grade_level") val gradeLevel: Int = 1,
    @SerialName("class_name") val className: String = "",
    @SerialName("subject_name") val subjectName: String? = null,
    @SerialName("context_type") val contextType: String = "HOMEROOM",
    @SerialName("created_at") val createdAt: String = ""
) {
    fun displayLabel(): String = when {
        contextType == "SUBJECT" && !subjectName.isNullOrBlank() -> "$className · $subjectName"
        contextType == "HOMEROOM" -> "$className (Wali Kelas)"
        else -> className
    }
}

@Serializable
data class StudentRecord(
    val id: String,
    @SerialName("teacher_id") val teacherId: String? = null,
    @SerialName("class_id") val classId: String? = null,
    @SerialName("school_class_id") val schoolClassId: String = "",
    @SerialName("grade_level") val gradeLevel: Int = 1,
    val nis: String = "",
    @SerialName("full_name") val fullName: String = "",
    @SerialName("barcode_value") val barcodeValue: String = "",
    @SerialName("barcode_format") val barcodeFormat: String = "QR_CODE",
    @SerialName("parent_name") val parentName: String? = null,
    @SerialName("parent_wa_number") val parentWaNumber: String? = null,
    @SerialName("is_active") val isActive: Boolean = true,
    @SerialName("created_at") val createdAt: String = "",
    @SerialName("mutation_tag") val mutationTag: String? = null
)

@Serializable
data class AttendanceSession(
    val id: String,
    @SerialName("teacher_id") val teacherId: String = "",
    @SerialName("class_id") val classId: String = "",
    @SerialName("session_date") val sessionDate: String = "",
    @SerialName("context_type") val contextType: String = "HOMEROOM",
    @SerialName("topic_note") val topicNote: String? = null
)

@Serializable
data class AttendanceLog(
    val id: String,
    @SerialName("teacher_id") val teacherId: String = "",
    @SerialName("session_id") val sessionId: String = "",
    @SerialName("student_id") val studentId: String = "",
    val status: String = "H",
    @SerialName("recorded_at") val recordedAt: String = "",
    @SerialName("input_method") val inputMethod: String = "BARCODE_SCAN",
    val note: String? = null,
    @SerialName("wa_status") val waStatus: String = "SKIPPED",
    @SerialName("session_date") val sessionDate: String? = null
)

@Serializable
data class ClassAttendanceSummary(
    val totalStudents: Int = 0,
    val recordedCount: Int = 0,
    val unrecordedCount: Int = 0,
    val hadirCount: Int = 0,
    val terlambatCount: Int = 0,
    val sakitCount: Int = 0,
    val izinCount: Int = 0,
    val alpaCount: Int = 0,
    val presentPercentage: Int = 0
)

@Serializable
data class LoginRequest(
    val username: String,
    val password: String
)

@Serializable
data class RegisterClassInput(
    val className: String,
    val gradeLevel: Int? = null,
    val subjectName: String? = null
)

@Serializable
data class RegisterRequest(
    val name: String,
    val email: String,
    val username: String,
    val password: String,
    val roleCategory: String,
    val registrationCode: String,
    val homeroomClass: RegisterClassInput? = null,
    val subjectClasses: List<RegisterClassInput> = emptyList()
)

@Serializable
data class LoginResponse(
    val accountType: String = "TEACHER",
    val teacher: TeacherProfile? = null,
    val classes: List<TeacherClass> = emptyList(),
    val session: AuthSessionTokens? = null,
    val error: String? = null
)

@Serializable
data class RefreshRequest(
    val refreshToken: String
)

@Serializable
data class RefreshResponse(
    val session: AuthSessionTokens? = null,
    val error: String? = null
)

@Serializable
data class MeResponse(
    val accountType: String = "TEACHER",
    val teacher: TeacherProfile? = null,
    val classes: List<TeacherClass> = emptyList(),
    val privateSettings: PrivateSettingsSummary = PrivateSettingsSummary(),
    val error: String? = null
)

@Serializable
data class ChangePasswordRequest(
    val currentPassword: String,
    val newPassword: String
)

@Serializable
data class SimpleOkResponse(
    val ok: Boolean = true,
    val message: String? = null,
    val error: String? = null
)

@Serializable
data class ClassesResponse(
    val classes: List<TeacherClass> = emptyList()
)

@Serializable
data class CreateClassRequest(
    @SerialName("class_name") val className: String,
    @SerialName("grade_level") val gradeLevel: Int,
    @SerialName("subject_name") val subjectName: String? = null,
    @SerialName("context_type") val contextType: String = "HOMEROOM"
)

@Serializable
data class CreateClassResponse(
    val teacherClass: TeacherClass? = null,
    val error: String? = null
)

@Serializable
data class StudentsResponse(
    val students: List<StudentRecord> = emptyList()
)

@Serializable
data class CreateStudentRequest(
    @SerialName("class_id") val classId: String,
    val nis: String,
    @SerialName("full_name") val fullName: String,
    @SerialName("grade_level") val gradeLevel: Int,
    @SerialName("barcode_format") val barcodeFormat: String = "QR_CODE",
    @SerialName("parent_name") val parentName: String = "",
    @SerialName("parent_wa_number") val parentWaNumber: String = ""
)

@Serializable
data class SingleStudentResponse(
    val student: StudentRecord? = null,
    val error: String? = null
)

@Serializable
data class TodayAttendanceResponse(
    val date: String = "",
    val teacherClass: TeacherClass? = null,
    val session: AttendanceSession? = null,
    val students: List<StudentRecord> = emptyList(),
    val historicalStudents: List<StudentRecord> = emptyList(),
    val logs: List<AttendanceLog> = emptyList(),
    val summary: ClassAttendanceSummary = ClassAttendanceSummary()
)

@Serializable
data class ScanRequest(
    val classId: String,
    val rawBarcode: String,
    val sessionDate: String? = null
)

@Serializable
data class ScanResponse(
    val duplicate: Boolean = false,
    val message: String = "",
    val student: StudentRecord? = null,
    val log: AttendanceLog? = null,
    val waLink: String? = null,
    val waMessage: String? = null,
    val error: String? = null
)

@Serializable
data class ManualAttendanceRequest(
    val classId: String,
    val studentId: String,
    val status: String,
    val note: String,
    val sessionDate: String? = null
)

@Serializable
data class ManualAttendanceResponse(
    val message: String = "",
    val log: AttendanceLog? = null,
    val waLink: String? = null,
    val waMessage: String? = null,
    val error: String? = null
)

@Serializable
data class HistoryResponse(
    val teacherClass: TeacherClass? = null,
    val month: Int = 1,
    val year: Int = 2026,
    val students: List<StudentRecord> = emptyList(),
    val historicalStudents: List<StudentRecord> = emptyList(),
    val logs: List<AttendanceLog> = emptyList()
)

@Serializable
data class UpdateSettingsRequest(
    val name: String,
    @SerialName("school_name") val schoolName: String,
    @SerialName("wa_mode") val waMode: String,
    @SerialName("wa_gateway_url") val waGatewayUrl: String,
    @SerialName("wa_gateway_token") val waGatewayToken: String
)

@Serializable
data class UpdateSettingsResponse(
    val teacher: TeacherProfile? = null,
    val error: String? = null
)
