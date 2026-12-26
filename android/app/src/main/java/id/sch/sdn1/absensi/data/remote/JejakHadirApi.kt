package id.sch.sdn1.absensi.data.remote

import id.sch.sdn1.absensi.data.model.AnnouncementsResponse
import id.sch.sdn1.absensi.data.model.AppVersionResponse
import id.sch.sdn1.absensi.data.model.ChangePasswordRequest
import id.sch.sdn1.absensi.data.model.ClassesResponse
import id.sch.sdn1.absensi.data.model.CreateAnnouncementRequest
import id.sch.sdn1.absensi.data.model.CreateClassRequest
import id.sch.sdn1.absensi.data.model.CreateClassResponse
import id.sch.sdn1.absensi.data.model.CreateLeaveRequestBody
import id.sch.sdn1.absensi.data.model.CreateLeaveRequestResponse
import id.sch.sdn1.absensi.data.model.CreateStudentRequest
import id.sch.sdn1.absensi.data.model.DeviceTokenRequest
import id.sch.sdn1.absensi.data.model.HistoryResponse
import id.sch.sdn1.absensi.data.model.LeaveRequestsResponse
import id.sch.sdn1.absensi.data.model.LoginRequest
import id.sch.sdn1.absensi.data.model.LoginResponse
import id.sch.sdn1.absensi.data.model.ManualAttendanceRequest
import id.sch.sdn1.absensi.data.model.ManualAttendanceResponse
import id.sch.sdn1.absensi.data.model.MeResponse
import id.sch.sdn1.absensi.data.model.ParentDashboardResponse
import id.sch.sdn1.absensi.data.model.ParentHistoryResponse
import id.sch.sdn1.absensi.data.model.ParentInfoResponse
import id.sch.sdn1.absensi.data.model.RefreshRequest
import id.sch.sdn1.absensi.data.model.RefreshResponse
import id.sch.sdn1.absensi.data.model.RegisterParentRequest
import id.sch.sdn1.absensi.data.model.RegisterRequest
import id.sch.sdn1.absensi.data.model.ReviewLeaveRequestBody
import id.sch.sdn1.absensi.data.model.ScanRequest
import id.sch.sdn1.absensi.data.model.ScanResponse
import id.sch.sdn1.absensi.data.model.SimpleOkResponse
import id.sch.sdn1.absensi.data.model.SingleAnnouncementResponse
import id.sch.sdn1.absensi.data.model.SingleStudentResponse
import id.sch.sdn1.absensi.data.model.StudentsResponse
import id.sch.sdn1.absensi.data.model.TodayAttendanceResponse
import id.sch.sdn1.absensi.data.model.UpdateSettingsRequest
import id.sch.sdn1.absensi.data.model.UpdateSettingsResponse
import okhttp3.ResponseBody
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query
import retrofit2.http.Streaming

interface JejakHadirApi {

    @POST("api/auth/login")
    suspend fun login(@Body request: LoginRequest): Response<LoginResponse>

    @POST("api/auth/register")
    suspend fun register(@Body request: RegisterRequest): Response<LoginResponse>

    @POST("api/auth/register-parent")
    suspend fun registerParent(@Body request: RegisterParentRequest): Response<LoginResponse>

    @POST("api/auth/refresh")
    suspend fun refresh(@Body request: RefreshRequest): Response<RefreshResponse>

    @POST("api/auth/logout")
    suspend fun logout(): Response<SimpleOkResponse>

    @POST("api/auth/change-password")
    suspend fun changePassword(@Body request: ChangePasswordRequest): Response<SimpleOkResponse>

    @GET("api/me")
    suspend fun getMe(): Response<MeResponse>

    @GET("api/app/version")
    suspend fun getLatestAppVersion(): Response<AppVersionResponse>

    @POST("api/devices/token")
    suspend fun registerDeviceToken(@Body request: DeviceTokenRequest): Response<SimpleOkResponse>

    @DELETE("api/devices/token")
    suspend fun unregisterDeviceToken(@Query("token") token: String): Response<SimpleOkResponse>

    @GET("api/classes")
    suspend fun getClasses(): Response<ClassesResponse>

    @POST("api/classes")
    suspend fun createClass(@Body request: CreateClassRequest): Response<CreateClassResponse>

    @GET("api/students")
    suspend fun getStudents(
        @Query("classId") classId: String,
        @Query("q") query: String? = null
    ): Response<StudentsResponse>

    @POST("api/students")
    suspend fun createStudent(@Body request: CreateStudentRequest): Response<SingleStudentResponse>

    @DELETE("api/students/{id}")
    suspend fun deactivateStudent(@Path("id") id: String): Response<SimpleOkResponse>

    @GET("api/attendance/today")
    suspend fun getTodayAttendance(
        @Query("classId") classId: String,
        @Query("date") date: String
    ): Response<TodayAttendanceResponse>

    @POST("api/attendance/scan")
    suspend fun scanBarcode(@Body request: ScanRequest): Response<ScanResponse>

    @POST("api/attendance/manual")
    suspend fun saveManualAttendance(@Body request: ManualAttendanceRequest): Response<ManualAttendanceResponse>

    @GET("api/attendance/history")
    suspend fun getHistory(
        @Query("classId") classId: String,
        @Query("month") month: Int,
        @Query("year") year: Int
    ): Response<HistoryResponse>

    @PATCH("api/settings")
    suspend fun updateSettings(@Body request: UpdateSettingsRequest): Response<UpdateSettingsResponse>

    @Streaming
    @GET("api/export/excel")
    suspend fun downloadExcel(
        @Query("classId") classId: String,
        @Query("month") month: Int,
        @Query("year") year: Int
    ): Response<ResponseBody>

    @Streaming
    @GET("api/export/pdf")
    suspend fun downloadPdf(
        @Query("classId") classId: String,
        @Query("month") month: Int,
        @Query("year") year: Int
    ): Response<ResponseBody>

    // Teacher leave-request review endpoints
    @GET("api/leave-requests")
    suspend fun getTeacherLeaveRequests(
        @Query("classId") classId: String,
        @Query("status") status: String = "ALL"
    ): Response<LeaveRequestsResponse>

    @PATCH("api/leave-requests/{id}")
    suspend fun reviewLeaveRequest(
        @Path("id") id: String,
        @Body request: ReviewLeaveRequestBody
    ): Response<SimpleOkResponse>

    // Teacher class announcements & tasks endpoints
    @GET("api/announcements")
    suspend fun getTeacherAnnouncements(
        @Query("classId") classId: String
    ): Response<AnnouncementsResponse>

    @POST("api/announcements")
    suspend fun createTeacherAnnouncement(
        @Body request: CreateAnnouncementRequest
    ): Response<SingleAnnouncementResponse>

    @DELETE("api/announcements/{id}")
    suspend fun deleteTeacherAnnouncement(
        @Path("id") id: String
    ): Response<SimpleOkResponse>

    // Parent Portal (Wali Murid) endpoints
    @GET("api/parent/dashboard")
    suspend fun getParentDashboard(
        @Query("date") date: String
    ): Response<ParentDashboardResponse>

    @GET("api/parent/history")
    suspend fun getParentHistory(
        @Query("month") month: Int,
        @Query("year") year: Int
    ): Response<ParentHistoryResponse>

    @GET("api/parent/leave-requests")
    suspend fun getParentLeaveRequests(): Response<LeaveRequestsResponse>

    @POST("api/parent/leave-requests")
    suspend fun createParentLeaveRequest(
        @Body request: CreateLeaveRequestBody
    ): Response<CreateLeaveRequestResponse>

    @GET("api/parent/info")
    suspend fun getParentInfo(): Response<ParentInfoResponse>
}
