package id.sch.sdn1.absensi.di

import android.content.Context
import id.sch.sdn1.absensi.BuildConfig
import id.sch.sdn1.absensi.data.local.SessionPreferences
import id.sch.sdn1.absensi.data.remote.ApiClientFactory
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.asSharedFlow

class AppContainer(context: Context) {
    private val appContext = context.applicationContext

    private val _sessionExpiredEvents = MutableSharedFlow<Unit>(extraBufferCapacity = 1)
    val sessionExpiredEvents = _sessionExpiredEvents.asSharedFlow()

    val sessionPreferences = SessionPreferences(appContext)

    private val api = ApiClientFactory.create(
        baseUrl = BuildConfig.API_BASE_URL,
        userAgent = BuildConfig.APP_USER_AGENT,
        tokenStorage = sessionPreferences,
        onSessionExpired = {
            _sessionExpiredEvents.tryEmit(Unit)
        }
    )

    val repository = AttendanceRepository(
        api = api,
        tokenStorage = sessionPreferences
    )
}
