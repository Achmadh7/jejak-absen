package id.sch.sdn1.absensi.util

import android.content.Context
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.di.AppContainer
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume

class JejakMessagingService : FirebaseMessagingService() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onNewToken(token: String) {
        saveToken(applicationContext, token)
        serviceScope.launch {
            val repository = AppContainer(applicationContext).repository
            if (repository.loadSavedSession()) {
                repository.registerDeviceToken(token)
            }
        }
    }

    override fun onMessageReceived(message: RemoteMessage) {
        val data = message.data
        val title = data["title"]?.takeIf { it.isNotBlank() }
            ?: message.notification?.title?.takeIf { it.isNotBlank() }
            ?: return
        val body = data["body"]
            ?: message.notification?.body
            .orEmpty()
        val channelId = if (data["channel"] == "SCHOOL") {
            SystemNotifier.CHANNEL_SCHOOL
        } else {
            SystemNotifier.CHANNEL_ATTENDANCE
        }
        val key = data["key"]?.takeIf { it.isNotBlank() }
            ?: message.messageId
            ?: "$title:$body".hashCode().toString()

        SystemNotifier.showIncomingEvent(
            context = applicationContext,
            event = SystemNotificationEvent(
                key = key,
                title = title,
                body = body,
                channelId = channelId
            )
        )
    }

    companion object {
        private const val PREFS_NAME = "jejak_fcm"
        private const val KEY_TOKEN = "fcm_token"

        fun isAvailable(context: Context): Boolean =
            runCatching { FirebaseApp.getApps(context).isNotEmpty() }.getOrDefault(false)

        private fun saveToken(context: Context, token: String) {
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_TOKEN, token)
                .apply()
        }

        private fun getStoredToken(context: Context): String? =
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getString(KEY_TOKEN, null)
                ?.takeIf { it.isNotBlank() }

        suspend fun syncToken(context: Context, repository: AttendanceRepository): Boolean {
            if (!isAvailable(context)) return false
            val token = runCatching { fetchFcmToken() }
                .getOrNull()
                ?.takeIf { it.isNotBlank() }
                ?: return false
            saveToken(context, token)
            repository.registerDeviceToken(token)
            return true
        }

        private suspend fun fetchFcmToken(): String? = suspendCancellableCoroutine { cont ->
            FirebaseMessaging.getInstance().token
                .addOnSuccessListener { if (cont.isActive) cont.resume(it) }
                .addOnFailureListener { if (cont.isActive) cont.resume(null) }
        }

        suspend fun unregisterAndClear(context: Context, repository: AttendanceRepository) {
            val token = getStoredToken(context)
            if (token != null) {
                repository.unregisterDeviceToken(token)
                context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .remove(KEY_TOKEN)
                    .apply()
            }
        }
    }
}
