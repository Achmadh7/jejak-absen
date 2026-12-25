package id.sch.sdn1.absensi.data.remote

import id.sch.sdn1.absensi.data.local.TokenStorage
import id.sch.sdn1.absensi.data.model.ApiErrorResponse
import id.sch.sdn1.absensi.data.model.RefreshRequest
import id.sch.sdn1.absensi.data.model.RefreshResponse
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.Json
import okhttp3.Authenticator
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.Route
import retrofit2.Retrofit
import retrofit2.converter.kotlinx.serialization.asConverterFactory
import java.util.concurrent.TimeUnit

val AppJson: Json = Json {
    ignoreUnknownKeys = true
    coerceInputValues = true
    encodeDefaults = true
}

fun parseErrorMessage(rawBody: String?, fallback: String): String {
    if (rawBody.isNullOrBlank()) return fallback
    return runCatching {
        val parsed = AppJson.decodeFromString(ApiErrorResponse.serializer(), rawBody)
        parsed.error?.takeIf { it.isNotBlank() }
            ?: parsed.message?.takeIf { it.isNotBlank() }
            ?: fallback
    }.getOrDefault(fallback)
}

class AuthHeaderInterceptor(
    private val tokenStorage: TokenStorage,
    private val userAgent: String
) : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val original = chain.request()
        val builder = original.newBuilder()
            .header("User-Agent", userAgent)

        val token = tokenStorage.getAccessTokenSync()
        val path = original.url.encodedPath
        val skipAuth = path.endsWith("/api/auth/login") ||
            path.endsWith("/api/auth/register") ||
            path.endsWith("/api/auth/refresh")

        if (!skipAuth && !token.isNullOrBlank() && original.header("Authorization") == null) {
            builder.header("Authorization", "Bearer $token")
        }

        return chain.proceed(builder.build())
    }
}

class TokenRefreshAuthenticator(
    private val baseUrl: String,
    private val userAgent: String,
    private val tokenStorage: TokenStorage,
    private val onSessionExpired: () -> Unit
) : Authenticator {

    private val lock = Any()
    private val refreshClient: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(20, TimeUnit.SECONDS)
            .build()
    }

    override fun authenticate(route: Route?, response: Response): Request? {
        val path = response.request.url.encodedPath
        if (path.endsWith("/api/auth/login") ||
            path.endsWith("/api/auth/register") ||
            path.endsWith("/api/auth/refresh")
        ) {
            return null
        }

        if (responseCount(response) >= 2) {
            return null
        }

        synchronized(lock) {
            val requestToken = response.request.header("Authorization")
                ?.removePrefix("Bearer ")
                ?.trim()
            val latestToken = tokenStorage.getAccessTokenSync()

            if (!latestToken.isNullOrBlank() && latestToken != requestToken) {
                return response.request.newBuilder()
                    .header("Authorization", "Bearer $latestToken")
                    .build()
            }

            val refreshToken = tokenStorage.getRefreshTokenSync()
            if (refreshToken.isNullOrBlank()) {
                runBlocking { tokenStorage.clearTokens() }
                onSessionExpired()
                return null
            }

            val normalizedBase = if (baseUrl.endsWith("/")) baseUrl else "$baseUrl/"
            val jsonBody = AppJson.encodeToString(
                RefreshRequest.serializer(),
                RefreshRequest(refreshToken)
            )
            val refreshReq = Request.Builder()
                .url("${normalizedBase}api/auth/refresh")
                .header("User-Agent", userAgent)
                .post(jsonBody.toRequestBody("application/json; charset=utf-8".toMediaType()))
                .build()

            val refreshResult = runCatching {
                refreshClient.newCall(refreshReq).execute().use { res ->
                    res.code to (if (res.isSuccessful) res.body?.string() else null)
                }
            }.getOrNull()

            if (refreshResult == null) {
                // Network or timeout error: keep saved tokens so "Tetap login" survives offline blips.
                return null
            }

            val (statusCode, respBody) = refreshResult
            val parsed = respBody?.let {
                runCatching { AppJson.decodeFromString(RefreshResponse.serializer(), it) }.getOrNull()
            }
            val newSession = parsed?.session
            if (newSession == null || newSession.accessToken.isBlank()) {
                if (statusCode == 400 || statusCode == 401 || statusCode == 403) {
                    runBlocking { tokenStorage.clearTokens() }
                    onSessionExpired()
                }
                return null
            }

            runBlocking {
                tokenStorage.saveTokens(newSession, persist = tokenStorage.isPersistentSession())
            }
            return response.request.newBuilder()
                .header("Authorization", "Bearer ${newSession.accessToken}")
                .build()
        }
    }

    private fun responseCount(response: Response): Int {
        var count = 1
        var prior = response.priorResponse
        while (prior != null) {
            count++
            prior = prior.priorResponse
        }
        return count
    }
}

object ApiClientFactory {
    fun create(
        baseUrl: String,
        userAgent: String,
        tokenStorage: TokenStorage,
        onSessionExpired: () -> Unit
    ): JejakHadirApi {
        val normalizedBase = if (baseUrl.endsWith("/")) baseUrl else "$baseUrl/"
        val client = OkHttpClient.Builder()
            .connectTimeout(20, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .writeTimeout(30, TimeUnit.SECONDS)
            .addInterceptor(AuthHeaderInterceptor(tokenStorage, userAgent))
            .authenticator(
                TokenRefreshAuthenticator(
                    baseUrl = normalizedBase,
                    userAgent = userAgent,
                    tokenStorage = tokenStorage,
                    onSessionExpired = onSessionExpired
                )
            )
            .build()

        return Retrofit.Builder()
            .baseUrl(normalizedBase)
            .client(client)
            .addConverterFactory(
                AppJson.asConverterFactory("application/json; charset=utf-8".toMediaType())
            )
            .build()
            .create(JejakHadirApi::class.java)
    }
}
