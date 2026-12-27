package id.sch.sdn1.absensi.util

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import id.sch.sdn1.absensi.MainActivity
import id.sch.sdn1.absensi.R

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

data class SystemNotificationEvent(
    val key: String,
    val title: String,
    val body: String,
    val channelId: String = SystemNotifier.CHANNEL_ATTENDANCE
)

object SystemNotifier {
    const val CHANNEL_ATTENDANCE = "jejak_attendance"
    const val CHANNEL_SCHOOL = "jejak_school"
    private const val PREFS_NAME = "jejak_notif_seen"

    @Volatile
    var isAppForeground: Boolean = false

    private val _latestPopup = MutableStateFlow<SystemNotificationEvent?>(null)
    val latestPopup: StateFlow<SystemNotificationEvent?> = _latestPopup.asStateFlow()

    fun dismissPopup() {
        _latestPopup.value = null
    }

    /** Pure helper: returns events not yet seen (used by unit tests). */
    fun filterNewEvents(
        seenKeys: Set<String>,
        candidates: List<SystemNotificationEvent>
    ): List<SystemNotificationEvent> =
        candidates.distinctBy { it.key }.filter { it.key !in seenKeys }

    private fun buildNotificationAudioAttributes(): AudioAttributes =
        AudioAttributes.Builder()
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .build()

    fun ensureChannels(context: Context) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            ?: return
        val soundUri = Settings.System.DEFAULT_NOTIFICATION_URI
        val audioAttrs = buildNotificationAudioAttributes()
        val attendanceChannel = NotificationChannel(
            CHANNEL_ATTENDANCE,
            "Presensi & Izin",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Notifikasi kehadiran siswa dan status pengajuan izin."
            enableVibration(true)
            enableLights(true)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            setSound(soundUri, audioAttrs)
        }
        val schoolChannel = NotificationChannel(
            CHANNEL_SCHOOL,
            "Pengumuman Sekolah",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Informasi dan pengumuman terbaru dari sekolah."
            enableVibration(true)
            enableLights(true)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            setSound(soundUri, audioAttrs)
        }
        manager.createNotificationChannel(attendanceChannel)
        manager.createNotificationChannel(schoolChannel)
    }

    fun hasNotificationPermission(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true
        return ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.POST_NOTIFICATIONS
        ) == PackageManager.PERMISSION_GRANTED
    }

    fun showIncomingEvent(context: Context, event: SystemNotificationEvent) {
        ensureChannels(context)
        if (isAppForeground) {
            _latestPopup.value = event
            return
        }
        if (!hasNotificationPermission(context)) return
        val nm = NotificationManagerCompat.from(context)
        val launchIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            0,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val notification = NotificationCompat.Builder(context, event.channelId)
            .setSmallIcon(R.drawable.ic_stat_notification)
            .setContentTitle(event.title)
            .setContentText(event.body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(event.body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .build()
        runCatching { nm.notify(event.key.hashCode(), notification) }
    }

    fun clearSeen(context: Context) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .clear()
            .apply()
    }
}
