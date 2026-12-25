package id.sch.sdn1.absensi.data.repository

import id.sch.sdn1.absensi.data.local.TokenStorage
import id.sch.sdn1.absensi.data.model.ChangePasswordRequest
import id.sch.sdn1.absensi.data.model.CreateClassRequest
import id.sch.sdn1.absensi.data.model.CreateLeaveRequestBody
import id.sch.sdn1.absensi.data.model.CreateLeaveRequestResponse
import id.sch.sdn1.absensi.data.model.CreateStudentRequest
import id.sch.sdn1.absensi.data.model.HistoryResponse
import id.sch.sdn1.absensi.data.model.LeaveRequestRecord
import id.sch.sdn1.absensi.data.model.LoginRequest
import id.sch.sdn1.absensi.data.model.LoginResponse
import id.sch.sdn1.absensi.data.model.ManualAttendanceRequest
import id.sch.sdn1.absensi.data.model.ManualAttendanceResponse
import id.sch.sdn1.absensi.data.model.MeResponse
import id.sch.sdn1.absensi.data.model.ParentDashboardResponse
import id.sch.sdn1.absensi.data.model.ParentHistoryResponse
import id.sch.sdn1.absensi.data.model.ParentInfoResponse
import id.sch.sdn1.absensi.data.model.RegisterParentRequest
import id.sch.sdn1.absensi.data.model.RegisterRequest
import id.sch.sdn1.absensi.data.model.ReviewLeaveRequestBody
import id.sch.sdn1.absensi.data.model.ScanRequest
import id.sch.sdn1.absensi.data.model.ScanResponse
import id.sch.sdn1.absensi.data.model.StudentRecord
import id.sch.sdn1.absensi.data.model.TeacherClass
import id.sch.sdn1.absensi.data.model.TeacherProfile
import id.sch.sdn1.absensi.data.model.TodayAttendanceResponse
import id.sch.sdn1.absensi.data.model.UpdateSettingsRequest
import id.sch.sdn1.absensi.data.remote.JejakHadirApi
import id.sch.sdn1.absensi.data.remote.parseErrorMessage
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.ConcurrentHashMap

sealed class RepoResult<out T> {
    data class Success<T>(val data: T) : RepoResult<T>()
    data class Error(val message: String, val code: Int? = null) : RepoResult<Nothing>()
}

class AttendanceRepository(
    private val api: JejakHadirApi,
    private val tokenStorage: TokenStorage
) {

    private val todayCache = ConcurrentHashMap<String, TodayAttendanceResponse>()
    private val studentsCache = ConcurrentHashMap<String, List<StudentRecord>>()
    private val historyCache = ConcurrentHashMap<String, HistoryResponse>()
    private val parentDashboardCache = ConcurrentHashMap<String, ParentDashboardResponse>()
    private val parentHistoryCache = ConcurrentHashMap<String, ParentHistoryResponse>()
    private var parentInfoCache: ParentInfoResponse? = null

    fun getCachedToday(classId: String, dateStr: String): TodayAttendanceResponse? =
        todayCache["$classId:$dateStr"]

    fun getCachedStudents(classId: String): List<StudentRecord>? =
        studentsCache[classId]

    fun getCachedHistory(classId: String, month: Int, year: Int): HistoryResponse? =
        historyCache["$classId:$month:$year"]

    fun getCachedParentDashboard(dateStr: String): ParentDashboardResponse? =
        parentDashboardCache[dateStr]

    fun getCachedParentHistory(month: Int, year: Int): ParentHistoryResponse? =
        parentHistoryCache["$month:$year"]

    fun getCachedParentInfo(): ParentInfoResponse? = parentInfoCache

    private fun invalidateAttendanceCaches(classId: String) {
        val prefix = "$classId:"
        todayCache.keys.removeAll { it.startsWith(prefix) }
        historyCache.keys.removeAll { it.startsWith(prefix) }
    }

    private fun clearAllCaches() {
        todayCache.clear()
        studentsCache.clear()
        historyCache.clear()
        parentDashboardCache.clear()
        parentHistoryCache.clear()
        parentInfoCache = null
    }

    fun hasSavedToken(): Boolean = !tokenStorage.getAccessTokenSync().isNullOrBlank()

    suspend fun getSavedClassId(): String? = tokenStorage.getSelectedClassId()

    suspend fun saveSelectedClassId(classId: String) {
        tokenStorage.setSelectedClassId(classId)
    }

    suspend fun login(
        username: String,
        password: String,
        expectedRole: String? = null,
        keepLoggedIn: Boolean = true
    ): RepoResult<LoginResponse> {
        return safeCall("Username atau kata sandi salah.") {
            val res = api.login(
                LoginRequest(
                    username = username.trim(),
                    password = password,
                    expectedRole = expectedRole
                )
            )
            val body = res.body()
            if (!res.isSuccessful || body == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Login gagal.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            val session = body.session
            if (session == null || session.accessToken.isBlank()) {
                return@safeCall RepoResult.Error("Token sesi tidak diterima dari server.")
            }
            tokenStorage.saveTokens(session, persist = keepLoggedIn)
            if (keepLoggedIn) {
                tokenStorage.setAccountType(body.accountType)
            }
            RepoResult.Success(body)
        }
    }

    suspend fun registerTeacher(request: RegisterRequest): RepoResult<LoginResponse> {
        return safeCall("Gagal mendaftarkan akun guru.") {
            val res = api.register(request)
            val body = res.body()
            if (!res.isSuccessful || body == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Pendaftaran akun gagal.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            val session = body.session
            if (session == null || session.accessToken.isBlank()) {
                return@safeCall RepoResult.Error("Akun dibuat tetapi token sesi belum diterima.")
            }
            tokenStorage.saveTokens(session)
            tokenStorage.setAccountType("TEACHER")
            RepoResult.Success(body)
        }
    }

    suspend fun registerParent(request: RegisterParentRequest): RepoResult<LoginResponse> {
        return safeCall("Gagal mengaktivasi akun Wali Murid.") {
            val res = api.registerParent(request)
            val body = res.body()
            if (!res.isSuccessful || body == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Aktivasi akun Wali Murid gagal.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            val session = body.session
            if (session == null || session.accessToken.isBlank()) {
                return@safeCall RepoResult.Error("Akun dibuat tetapi token sesi belum diterima.")
            }
            tokenStorage.saveTokens(session)
            tokenStorage.setAccountType("PARENT")
            RepoResult.Success(body)
        }
    }

    suspend fun fetchMe(): RepoResult<MeResponse> =
        safeCall("Gagal memuat profil guru.") {
            val res = api.getMe()
            val body = res.body()
            if (!res.isSuccessful || body == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Sesi guru tidak valid.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            RepoResult.Success(body)
        }

    suspend fun logout() {
        runCatching { api.logout() }
        clearAllCaches()
        tokenStorage.clearTokens()
    }

    suspend fun changePassword(currentPassword: String, newPassword: String): RepoResult<String> =
        safeCall("Gagal mengubah kata sandi.") {
            val res = api.changePassword(ChangePasswordRequest(currentPassword, newPassword))
            val body = res.body()
            if (!res.isSuccessful || body == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Gagal memperbarui kata sandi.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            RepoResult.Success(body.message ?: "Kata sandi berhasil diperbarui.")
        }

    suspend fun fetchToday(classId: String, dateStr: String): RepoResult<TodayAttendanceResponse> =
        safeCall("Koneksi terputus saat mengambil absensi.") {
            val res = api.getTodayAttendance(classId = classId, date = dateStr)
            val body = res.body()
            if (!res.isSuccessful || body == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Gagal memuat data hari ini.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            todayCache["$classId:$dateStr"] = body
            RepoResult.Success(body)
        }

    suspend fun scanBarcode(classId: String, rawBarcode: String): RepoResult<ScanResponse> =
        safeCall("Gagal mengirim hasil scan barcode ke server.") {
            val res = api.scanBarcode(ScanRequest(classId = classId, rawBarcode = rawBarcode))
            val body = res.body()
            if (!res.isSuccessful || body == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Barcode tidak dikenali di kelas ini.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            invalidateAttendanceCaches(classId)
            RepoResult.Success(body)
        }

    suspend fun saveManual(
        classId: String,
        studentId: String,
        status: String,
        note: String,
        sessionDate: String
    ): RepoResult<ManualAttendanceResponse> =
        safeCall("Gagal menyimpan status manual.") {
            val res = api.saveManualAttendance(
                ManualAttendanceRequest(
                    classId = classId,
                    studentId = studentId,
                    status = status,
                    note = note,
                    sessionDate = sessionDate
                )
            )
            val body = res.body()
            if (!res.isSuccessful || body == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Gagal menyimpan catatan absensi.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            invalidateAttendanceCaches(classId)
            RepoResult.Success(body)
        }

    suspend fun fetchStudents(classId: String, query: String?): RepoResult<List<StudentRecord>> =
        safeCall("Koneksi gagal saat memuat siswa.") {
            val q = query?.trim()?.takeIf { it.isNotEmpty() }
            val res = api.getStudents(classId = classId, query = q)
            val body = res.body()
            if (!res.isSuccessful || body == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Gagal memuat daftar siswa.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            if (q == null) {
                studentsCache[classId] = body.students
            }
            RepoResult.Success(body.students)
        }

    suspend fun createStudent(request: CreateStudentRequest): RepoResult<StudentRecord> =
        safeCall("Terjadi kesalahan jaringan saat menambah siswa.") {
            val res = api.createStudent(request)
            val body = res.body()
            if (!res.isSuccessful || body?.student == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Gagal menambah siswa baru.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            studentsCache.remove(request.classId)
            invalidateAttendanceCaches(request.classId)
            RepoResult.Success(body.student)
        }

    suspend fun deactivateStudent(studentId: String): RepoResult<Unit> =
        safeCall("Gagal menonaktifkan siswa.") {
            val res = api.deactivateStudent(studentId)
            if (!res.isSuccessful) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Hanya Wali Kelas yang dapat menonaktifkan siswa.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            clearAllCaches()
            RepoResult.Success(Unit)
        }

    suspend fun createClass(
        className: String,
        gradeLevel: Int,
        subjectName: String?,
        contextType: String
    ): RepoResult<TeacherClass> =
        safeCall("Koneksi bermasalah saat menambah kelas.") {
            val res = api.createClass(
                CreateClassRequest(
                    className = className,
                    gradeLevel = gradeLevel,
                    subjectName = subjectName,
                    contextType = contextType
                )
            )
            val body = res.body()
            if (!res.isSuccessful || body?.teacherClass == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Gagal menambah kelas baru.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            RepoResult.Success(body.teacherClass)
        }

    suspend fun fetchHistory(classId: String, month: Int, year: Int): RepoResult<HistoryResponse> =
        safeCall("Koneksi gagal saat mengambil riwayat bulanan.") {
            val res = api.getHistory(classId = classId, month = month, year = year)
            val body = res.body()
            if (!res.isSuccessful || body == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Gagal memuat riwayat bulanan.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            historyCache["$classId:$month:$year"] = body
            RepoResult.Success(body)
        }

    suspend fun updateSettings(request: UpdateSettingsRequest): RepoResult<TeacherProfile> =
        safeCall("Gagal menghubungi server saat menyimpan pengaturan.") {
            val res = api.updateSettings(request)
            val body = res.body()
            if (!res.isSuccessful || body?.teacher == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Gagal menyimpan pengaturan guru.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            RepoResult.Success(body.teacher)
        }

    suspend fun downloadExportFile(
        type: ExportType,
        classId: String,
        month: Int,
        year: Int,
        outputDir: File
    ): RepoResult<File> = withContext(Dispatchers.IO) {
        try {
            val res = when (type) {
                ExportType.EXCEL -> api.downloadExcel(classId, month, year)
                ExportType.PDF -> api.downloadPdf(classId, month, year)
            }
            if (!res.isSuccessful) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Gagal mengunduh laporan.")
                return@withContext RepoResult.Error(msg, res.code())
            }
            val body = res.body() ?: return@withContext RepoResult.Error("File laporan kosong.")
            val disposition = res.headers()["Content-Disposition"].orEmpty()
            val ext = if (type == ExportType.EXCEL) "xlsx" else "pdf"
            val parsedName = Regex("filename=\"?([^\";]+)\"?")
                .find(disposition)
                ?.groupValues
                ?.getOrNull(1)
                ?.replace(Regex("[^A-Za-z0-9._-]"), "_")
                ?: "jejak-absen-$year-${month.toString().padStart(2, '0')}.$ext"

            if (!outputDir.exists()) outputDir.mkdirs()
            val outFile = File(outputDir, parsedName)
            body.byteStream().use { input ->
                FileOutputStream(outFile).use { output ->
                    input.copyTo(output)
                }
            }
            RepoResult.Success(outFile)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            RepoResult.Error(e.localizedMessage ?: "Gagal mengunduh file laporan.")
        }
    }

    suspend fun fetchTeacherLeaveRequests(
        classId: String,
        status: String = "ALL"
    ): RepoResult<List<LeaveRequestRecord>> =
        safeCall("Gagal memuat pengajuan izin siswa.") {
            val res = api.getTeacherLeaveRequests(classId = classId, status = status)
            val body = res.body()
            if (!res.isSuccessful || body == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Gagal memuat pengajuan izin.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            RepoResult.Success(body.requests)
        }

    suspend fun reviewLeaveRequest(
        id: String,
        action: String,
        reviewNote: String,
        classId: String
    ): RepoResult<String> =
        safeCall("Gagal memproses pengajuan izin.") {
            val res = api.reviewLeaveRequest(
                id = id,
                request = ReviewLeaveRequestBody(action = action, reviewNote = reviewNote)
            )
            val body = res.body()
            if (!res.isSuccessful || body == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Gagal menyimpan keputusan izin.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            invalidateAttendanceCaches(classId)
            RepoResult.Success(body.message ?: "Keputusan berhasil disimpan.")
        }

    suspend fun fetchParentDashboard(dateStr: String): RepoResult<ParentDashboardResponse> =
        safeCall("Koneksi gagal saat memuat beranda anak.") {
            val res = api.getParentDashboard(dateStr)
            val body = res.body()
            if (!res.isSuccessful || body == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Gagal memuat kehadiran hari ini.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            parentDashboardCache[dateStr] = body
            RepoResult.Success(body)
        }

    suspend fun fetchParentHistory(month: Int, year: Int): RepoResult<ParentHistoryResponse> =
        safeCall("Koneksi gagal saat memuat rekap bulanan.") {
            val res = api.getParentHistory(month, year)
            val body = res.body()
            if (!res.isSuccessful || body == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Gagal memuat rekap bulanan anak.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            parentHistoryCache["$month:$year"] = body
            RepoResult.Success(body)
        }

    suspend fun fetchParentLeaveRequests(): RepoResult<List<LeaveRequestRecord>> =
        safeCall("Gagal memuat riwayat pengajuan izin.") {
            val res = api.getParentLeaveRequests()
            val body = res.body()
            if (!res.isSuccessful || body == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Gagal memuat daftar izin.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            RepoResult.Success(body.requests)
        }

    suspend fun submitParentLeaveRequest(
        requestDate: String,
        status: String,
        reason: String
    ): RepoResult<CreateLeaveRequestResponse> =
        safeCall("Gagal mengirim pengajuan izin.") {
            val res = api.createParentLeaveRequest(
                CreateLeaveRequestBody(
                    requestDate = requestDate,
                    status = status,
                    reason = reason
                )
            )
            val body = res.body()
            if (!res.isSuccessful || body == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Pengajuan izin gagal dikirim.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            parentDashboardCache.remove(requestDate)
            RepoResult.Success(body)
        }

    suspend fun fetchParentInfo(): RepoResult<ParentInfoResponse> =
        safeCall("Gagal memuat info sekolah & kontak guru.") {
            val res = api.getParentInfo()
            val body = res.body()
            if (!res.isSuccessful || body == null) {
                val msg = parseErrorMessage(res.errorBody()?.string(), "Gagal memuat info sekolah.")
                return@safeCall RepoResult.Error(msg, res.code())
            }
            parentInfoCache = body
            RepoResult.Success(body)
        }

    private suspend inline fun <T> safeCall(
        networkFallback: String,
        crossinline block: suspend () -> RepoResult<T>
    ): RepoResult<T> {
        return try {
            block()
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            RepoResult.Error(networkFallback)
        }
    }
}

enum class ExportType {
    EXCEL,
    PDF
}
