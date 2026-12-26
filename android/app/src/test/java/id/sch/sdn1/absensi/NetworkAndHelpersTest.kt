package id.sch.sdn1.absensi

import id.sch.sdn1.absensi.data.local.TokenStorage
import id.sch.sdn1.absensi.data.model.AuthSessionTokens
import id.sch.sdn1.absensi.data.model.LoginResponse
import id.sch.sdn1.absensi.data.model.RegisterClassInput
import id.sch.sdn1.absensi.data.model.RegisterRequest
import id.sch.sdn1.absensi.data.remote.ApiClientFactory
import id.sch.sdn1.absensi.data.remote.AppJson
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.util.AttendanceLabels
import id.sch.sdn1.absensi.ui.components.shouldPromptUpdate
import id.sch.sdn1.absensi.util.SystemNotificationEvent
import id.sch.sdn1.absensi.util.SystemNotifier
import id.sch.sdn1.absensi.util.WhatsAppHelper
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

private class InMemoryTokenStorage(
    initialAccess: String? = null,
    initialRefresh: String? = null
) : TokenStorage {
    private var access: String? = initialAccess
    private var refresh: String? = initialRefresh
    private var persist: Boolean = true
    private var classId: String? = null
    private var accountType: String? = null
    private val hasTokenFlow = MutableStateFlow(!initialAccess.isNullOrBlank())

    override fun getAccessTokenSync(): String? = access
    override fun getRefreshTokenSync(): String? = refresh
    override fun isPersistentSession(): Boolean = persist
    override suspend fun saveTokens(tokens: AuthSessionTokens, persist: Boolean) {
        access = tokens.accessToken
        refresh = tokens.refreshToken
        this.persist = persist
        hasTokenFlow.value = persist
    }

    override suspend fun clearTokens() {
        access = null
        refresh = null
        hasTokenFlow.value = false
    }

    override fun observeHasToken(): Flow<Boolean> = hasTokenFlow
    override suspend fun getSelectedClassId(): String? = classId
    override suspend fun setSelectedClassId(classId: String) {
        this.classId = classId
    }

    override suspend fun getAccountType(): String? = accountType
    override suspend fun setAccountType(accountType: String) {
        this.accountType = accountType
    }
}

class NetworkAndHelpersTest {

    @Test
    fun filtersOnlyUnseenNotificationEvents() {
        val e1 = SystemNotificationEvent("att:1:H", "Presensi", "Hadir")
        val e2 = SystemNotificationEvent("ann:9", "Pengumuman", "Libur")
        val e3 = SystemNotificationEvent("ann:9", "Pengumuman", "Duplikat")
        val fresh = SystemNotifier.filterNewEvents(setOf("att:1:H"), listOf(e1, e2, e3))
        assertEquals(listOf(e2), fresh)
    }

    @Test
    fun evaluatesInAppUpdatePromptRules() {
        assertEquals(false, shouldPromptUpdate(currentVersionCode = 5, remoteVersionCode = 5, minSupportedVersionCode = 1, dismissedCode = 0))
        assertEquals(true, shouldPromptUpdate(currentVersionCode = 5, remoteVersionCode = 6, minSupportedVersionCode = 1, dismissedCode = 0))
        assertEquals(false, shouldPromptUpdate(currentVersionCode = 5, remoteVersionCode = 6, minSupportedVersionCode = 1, dismissedCode = 6))
        assertEquals(true, shouldPromptUpdate(currentVersionCode = 5, remoteVersionCode = 7, minSupportedVersionCode = 6, dismissedCode = 7))
    }

    @Test
    fun normalizesIndonesianPhone() {
        assertEquals("6281234567890", WhatsAppHelper.normalizeIndonesianPhone("0812-3456-7890"))
        assertEquals("6281311112222", WhatsAppHelper.normalizeIndonesianPhone("+62 813 1111 2222"))
        assertEquals("", WhatsAppHelper.normalizeIndonesianPhone("123"))
    }

    @Test
    fun normalizesLegacyLateStatusToHadir() {
        assertEquals("Hadir", AttendanceLabels.labelOf("H"))
        assertEquals("Hadir", AttendanceLabels.labelOf("T"))
        assertEquals("H", AttendanceLabels.normalizeStatusKey("T"))
        assertEquals("Sakit", AttendanceLabels.labelOf("S"))
    }

    @Test
    fun parsesLoginResponseJsonWithSessionTokens() {
        val raw = """
            {
              "accountType": "TEACHER",
              "teacher": {
                "id": "t-1",
                "name": "Budi Guru",
                "email_prefix": "guru1",
                "email": "guru1@sdn1.sch.id",
                "role_type": "BOTH",
                "school_name": "SDN 01 Harapan Bangsa"
              },
              "classes": [
                {
                  "id": "c-1",
                  "teacher_id": "t-1",
                  "school_class_id": "sc-1",
                  "grade_level": 4,
                  "class_name": "4A",
                  "context_type": "HOMEROOM"
                }
              ],
              "session": {
                "accessToken": "acc-123",
                "refreshToken": "ref-456",
                "expiresAt": 1800000000
              }
            }
        """.trimIndent()

        val parsed = AppJson.decodeFromString(LoginResponse.serializer(), raw)
        assertEquals("TEACHER", parsed.accountType)
        assertEquals("Budi Guru", parsed.teacher?.name)
        assertEquals("4A (Wali Kelas)", parsed.classes.first().displayLabel())
        assertEquals("acc-123", parsed.session?.accessToken)
        assertEquals("ref-456", parsed.session?.refreshToken)
    }

    @Test
    fun serializesRegisterRequestAndCallsRegisterEndpoint() = runBlocking {
        val server = MockWebServer()
        server.start()
        try {
            server.enqueue(
                MockResponse().setResponseCode(201).setBody(
                    """
                    {
                      "accountType": "TEACHER",
                      "teacher": {"id": "t-9", "name": "Rina", "email_prefix": "rina"},
                      "classes": [{"id": "c-9", "class_name": "Kelas 4A", "context_type": "SUBJECT", "subject_name": "PJOK"}],
                      "session": {"accessToken": "tok-9", "refreshToken": "ref-9", "expiresAt": 999999}
                    }
                    """.trimIndent()
                )
            )
            val storage = InMemoryTokenStorage()
            val api = ApiClientFactory.create(
                baseUrl = server.url("/").toString(),
                userAgent = "JejakHadirApp/2.0 (Test)",
                tokenStorage = storage,
                onSessionExpired = {}
            )

            val req = RegisterRequest(
                name = "Rina",
                email = "rina@sekolah.sch.id",
                username = "Ibu Rina PJOK",
                password = "Password123",
                roleCategory = "SUBJECT",
                registrationCode = "SDN1",
                subjectClasses = listOf(RegisterClassInput(className = "4A", gradeLevel = 4, subjectName = "PJOK"))
            )
            val res = api.register(req)
            assertTrue(res.isSuccessful)
            assertEquals("Rina", res.body()?.teacher?.name)
            assertEquals("Kelas 4A · PJOK", res.body()?.classes?.first()?.displayLabel())

            val sent = server.takeRequest()
            assertEquals("/api/auth/register", sent.path)
            assertNull(sent.getHeader("Authorization"))
            assertTrue(sent.body.readUtf8().contains("\"roleCategory\":\"SUBJECT\""))
        } finally {
            server.shutdown()
        }
    }

    @Test
    fun autoRefreshesExpiredBearerTokenOn401() = runBlocking {
        val server = MockWebServer()
        server.start()
        try {
            // 1st call -> /api/me returns 401
            server.enqueue(MockResponse().setResponseCode(401).setBody("""{"error":"expired"}"""))
            // 2nd call -> /api/auth/refresh returns new tokens
            server.enqueue(
                MockResponse().setResponseCode(200).setBody(
                    """{"session":{"accessToken":"new-acc","refreshToken":"new-ref","expiresAt":999999}}"""
                )
            )
            // 3rd call -> retried /api/me returns 200
            server.enqueue(
                MockResponse().setResponseCode(200).setBody(
                    """{"accountType":"TEACHER","teacher":{"id":"t-1","name":"Guru Satu"},"classes":[]}"""
                )
            )

            val storage = InMemoryTokenStorage("old-acc", "old-ref")
            var expiredCalled = false
            val api = ApiClientFactory.create(
                baseUrl = server.url("/").toString(),
                userAgent = "JejakHadirApp/2.0 (Test)",
                tokenStorage = storage,
                onSessionExpired = { expiredCalled = true }
            )

            val response = api.getMe()
            assertTrue(response.isSuccessful)
            assertEquals("Guru Satu", response.body()?.teacher?.name)
            assertEquals("new-acc", storage.getAccessTokenSync())
            assertEquals("new-ref", storage.getRefreshTokenSync())
            assertEquals(false, expiredCalled)

            val firstReq = server.takeRequest()
            assertEquals("JejakHadirApp/2.0 (Test)", firstReq.getHeader("User-Agent"))
            assertEquals("Bearer old-acc", firstReq.getHeader("Authorization"))

            val refreshReq = server.takeRequest()
            assertEquals("/api/auth/refresh", refreshReq.path)

            val retryReq = server.takeRequest()
            assertEquals("Bearer new-acc", retryReq.getHeader("Authorization"))
        } finally {
            server.shutdown()
        }
    }

    @Test
    fun cachesTodayAndStudentsAndInvalidatesOnWriteAndLogout() = runBlocking {
        val server = MockWebServer()
        server.start()
        try {
            server.enqueue(
                MockResponse().setResponseCode(200).setBody(
                    """{"date":"2026-12-19","students":[{"id":"s-1","nis":"101","full_name":"Ani"}],"logs":[],"summary":{"totalStudents":1,"recordedCount":0,"unrecordedCount":1,"hadirCount":0,"terlambatCount":0,"sakitCount":0,"izinCount":0,"alpaCount":0}}"""
                )
            )
            server.enqueue(
                MockResponse().setResponseCode(200).setBody(
                    """{"students":[{"id":"s-1","nis":"101","full_name":"Ani"}]}"""
                )
            )
            server.enqueue(
                MockResponse().setResponseCode(200).setBody(
                    """{"message":"ok"}"""
                )
            )
            server.enqueue(
                MockResponse().setResponseCode(200).setBody(
                    """{"ok":true}"""
                )
            )

            val storage = InMemoryTokenStorage("tok-1", "ref-1")
            val api = ApiClientFactory.create(
                baseUrl = server.url("/").toString(),
                userAgent = "JejakHadirApp/2.0 (Test)",
                tokenStorage = storage,
                onSessionExpired = {}
            )
            val repo = AttendanceRepository(api, storage)

            val todayRes = repo.fetchToday("c-1", "2026-12-19")
            assertTrue(todayRes is RepoResult.Success)
            assertEquals("Ani", repo.getCachedToday("c-1", "2026-12-19")?.students?.first()?.fullName)

            val stuRes = repo.fetchStudents("c-1", "")
            assertTrue(stuRes is RepoResult.Success)
            assertEquals(1, repo.getCachedStudents("c-1")?.size)

            // Scan invalidates today/history caches for c-1 but keeps students cache
            repo.scanBarcode("c-1", "STD:101")
            assertNull(repo.getCachedToday("c-1", "2026-12-19"))
            assertEquals(1, repo.getCachedStudents("c-1")?.size)

            // Logout clears all caches
            repo.logout()
            assertNull(repo.getCachedStudents("c-1"))
        } finally {
            server.shutdown()
        }
    }
}
