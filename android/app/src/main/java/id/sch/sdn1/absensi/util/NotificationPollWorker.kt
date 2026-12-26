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
        val container = AppContainer(applicationContext)
        val repository = container.repository
        if (!repository.loadSavedSession()) return Result.success()
        pollOnce(applicationContext, repository, repository.getSavedAccountType())
        return Result.success()
    }

    companion object {
        private const val PERIODIC_WORK_NAME = "jejak_notif_periodic_poll"

        suspend fun pollOnce(
            context: Context,
            repository: AttendanceRepository,
            accountType: String?
        ) {
            if (accountType == "PARENT") {
                pollParent(context, repository)
            } else if (accountType == "TEACHER") {
                pollTeacher(context, repository)
            }
        }

        private suspend fun pollParent(
            context: Context,
            repository: AttendanceRepository
        ) {
            val events = mutableListOf<SystemNotificationEvent>()
            val today = TimeUtils.todayDateStr()

            val dash = repository.fetchParentDashboard(today)
            if (dash is RepoResult.Success) {
                val studentName = dash.data.student?.fullName?.takeIf { it.isNotBlank() } ?: "Ananda"
                dash.data.attendance.forEach { item ->
                    val statusLabel = AttendanceLabels.labelOf(item.status)
                    val source = if (item.contextType == "SUBJECT" && !item.subjectName.isNullOrBlank()) {
                        item.subjectName
                    } else {
                        "Wali Kelas"
                    }
                    events.add(
                        SystemNotificationEvent(
                            key = "att:${item.id}:${item.status}",
                            title = "Presensi $studentName: $statusLabel",
                            body = "$source · ${item.sessionDate} pukul ${TimeUtils.formatWibTime(item.recordedAt)} WIB",
                            channelId = SystemNotifier.CHANNEL_ATTENDANCE
                        )
                    )
                }
                dash.data.announcements.forEach { ann ->
                    events.add(
                        SystemNotificationEvent(
                            key = "ann:${ann.id}",
                            title = "Pengumuman: ${ann.title}",
                            body = ann.body.take(140),
                            channelId = SystemNotifier.CHANNEL_SCHOOL
                        )
                    )
                }
            }

            val leaves = repository.fetchParentLeaveRequests()
            if (leaves is RepoResult.Success) {
                leaves.data
                    .filter { it.reviewStatus == "APPROVED" || it.reviewStatus == "REJECTED" }
                    .forEach { lr ->
                        val statusText = if (lr.reviewStatus == "APPROVED") "Disetujui" else "Ditolak"
                        val note = lr.reviewNote.trim().takeIf { it.isNotEmpty() }?.let { " · $it" }.orEmpty()
                        events.add(
                            SystemNotificationEvent(
                                key = "lr:${lr.id}:${lr.reviewStatus}",
                                title = "Pengajuan Izin $statusText",
                                body = "Tanggal ${lr.requestDate}$note",
                                channelId = SystemNotifier.CHANNEL_ATTENDANCE
                            )
                        )
                    }
            }

            if (events.isNotEmpty()) {
                SystemNotifier.notifyNewEvents(context, "PARENT", events)
            }
        }

        private suspend fun pollTeacher(
            context: Context,
            repository: AttendanceRepository
        ) {
            val me = repository.fetchMe()
            if (me !is RepoResult.Success) return
            val teacherId = me.data.teacher?.id.orEmpty()
            val events = mutableListOf<SystemNotificationEvent>()

            me.data.classes.forEach { tc ->
                val reqs = repository.fetchTeacherLeaveRequests(tc.id, "PENDING")
                if (reqs is RepoResult.Success) {
                    reqs.data.forEach { lr ->
                        val student = lr.studentName?.takeIf { it.isNotBlank() } ?: "Siswa"
                        val kind = if (lr.status == "S") "Sakit" else "Izin"
                        events.add(
                            SystemNotificationEvent(
                                key = "tlr:${lr.id}",
                                title = "Pengajuan $kind Baru (${tc.className})",
                                body = "$student · ${lr.requestDate}",
                                channelId = SystemNotifier.CHANNEL_ATTENDANCE
                            )
                        )
                    }
                }
            }

            if (events.isNotEmpty()) {
                SystemNotifier.notifyNewEvents(context, "TEACHER_$teacherId", events)
            }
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
