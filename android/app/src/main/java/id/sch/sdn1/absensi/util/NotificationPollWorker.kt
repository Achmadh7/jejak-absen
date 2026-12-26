package id.sch.sdn1.absensi.util

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.di.AppContainer
import java.util.concurrent.TimeUnit

class NotificationPollWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val repository = AppContainer(applicationContext).repository
        if (!repository.loadSavedSession()) return Result.success()
        pollOnce(applicationContext, repository)
        return Result.success()
    }

    companion object {
        private const val PERIODIC_WORK_NAME = "jejak_notif_periodic_poll"

        suspend fun pollOnce(
            context: Context,
            repository: AttendanceRepository
        ) {
            val res = repository.fetchNotifPing()
            if (res !is RepoResult.Success) return
            val payload = res.data
            if (payload.accountKey.isBlank() || payload.events.isEmpty()) return

            val mapped = payload.events.map { e ->
                SystemNotificationEvent(
                    key = e.key,
                    title = e.title,
                    body = e.body,
                    channelId = if (e.channel == "SCHOOL") {
                        SystemNotifier.CHANNEL_SCHOOL
                    } else {
                        SystemNotifier.CHANNEL_ATTENDANCE
                    }
                )
            }
            SystemNotifier.notifyNewEvents(context, payload.accountKey, mapped)
        }

        private fun networkConstraints(): Constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build()

        fun schedule(context: Context) {
            val request = PeriodicWorkRequestBuilder<NotificationPollWorker>(
                15, TimeUnit.MINUTES
            )
                .setConstraints(networkConstraints())
                .build()
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                PERIODIC_WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                request
            )
        }

        fun cancel(context: Context) {
            WorkManager.getInstance(context).cancelUniqueWork(PERIODIC_WORK_NAME)
        }
    }
}
