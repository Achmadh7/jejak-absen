package id.sch.sdn1.absensi.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.EditNote
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import id.sch.sdn1.absensi.data.model.AttendanceLog
import id.sch.sdn1.absensi.data.model.ClassAttendanceSummary
import id.sch.sdn1.absensi.data.model.LeaveRequestRecord
import id.sch.sdn1.absensi.data.model.StudentRecord
import id.sch.sdn1.absensi.data.model.TeacherClass
import id.sch.sdn1.absensi.data.model.TeacherProfile
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.ui.components.CouiDatePickerDialog
import id.sch.sdn1.absensi.ui.components.DashboardSkeleton
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.ui.theme.LocalCouiBottomBarInset
import id.sch.sdn1.absensi.util.AttendanceLabels
import id.sch.sdn1.absensi.util.TimeUtils
import io.github.suqi8.coui.kmp.basic.TopTips
import io.github.suqi8.coui.kmp.basic.TopTipsDefaults
import io.github.suqi8.coui.kmp.overlay.OverlayBottomSheet
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

private val DASH_MONTH_SHORT = listOf(
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
)

private fun formatShortIsoDate(iso: String): String {
    return runCatching {
        val date = java.time.LocalDate.parse(iso)
        "${date.dayOfMonth} ${DASH_MONTH_SHORT[date.monthValue - 1]} ${date.year}"
    }.getOrDefault(iso)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DashboardScreen(
    repository: AttendanceRepository,
    teacher: TeacherProfile,
    selectedClass: TeacherClass?,
    externalRefreshTick: Int = 0
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var dateStr by remember { mutableStateOf(TimeUtils.todayDateStr()) }
    var loading by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var toastMsg by remember { mutableStateOf<String?>(null) }

    var students by remember { mutableStateOf<List<StudentRecord>>(emptyList()) }
    var historicalStudents by remember { mutableStateOf<List<StudentRecord>>(emptyList()) }
    var logs by remember { mutableStateOf<List<AttendanceLog>>(emptyList()) }
    var summary by remember { mutableStateOf(ClassAttendanceSummary()) }
    var pendingLeaves by remember { mutableStateOf<List<LeaveRequestRecord>>(emptyList()) }

    var showDatePicker by remember { mutableStateOf(false) }
    var leaveSheetOpen by remember { mutableStateOf(false) }
    var reviewingLeaveId by remember { mutableStateOf<String?>(null) }
    var classInfoSheetOpen by remember { mutableStateOf(false) }
    var manualSheetOpen by remember { mutableStateOf(false) }
    var manualSubmitting by remember { mutableStateOf(false) }
    var manualSubmitError by remember { mutableStateOf<String?>(null) }
    var manualInitialStudent by remember { mutableStateOf<StudentRecord?>(null) }
    var refreshTick by remember { mutableIntStateOf(0) }

    val lifecycleOwner = LocalLifecycleOwner.current
    val classId = selectedClass?.id.orEmpty()
    val isHomeroomClass = selectedClass?.contextType == "HOMEROOM"

    LaunchedEffect(classId, dateStr, refreshTick, externalRefreshTick) {
        if (classId.isEmpty()) return@LaunchedEffect
        val cached = repository.getCachedToday(classId, dateStr)
        if (cached != null) {
            students = cached.students
            historicalStudents = cached.historicalStudents
            logs = cached.logs
            summary = cached.summary
            loading = false
        } else {
            loading = true
        }
        coroutineScope {
            val todayDeferred = async { repository.fetchToday(classId, dateStr) }
            val leaveDeferred = if (isHomeroomClass) {
                async { repository.fetchTeacherLeaveRequests(classId, "PENDING") }
            } else {
                null
            }
            when (val res = todayDeferred.await()) {
                is RepoResult.Success -> {
                    errorMsg = null
                    students = res.data.students
                    historicalStudents = res.data.historicalStudents
                    logs = res.data.logs
                    summary = res.data.summary
                }
                is RepoResult.Error -> {
                    if (cached == null) errorMsg = res.message
                }
            }
            if (leaveDeferred != null) {
                when (val leaveRes = leaveDeferred.await()) {
                    is RepoResult.Success -> pendingLeaves = leaveRes.data
                    is RepoResult.Error -> {}
                }
            } else {
                pendingLeaves = emptyList()
            }
        }
        loading = false
    }

    // Sync on resume and gently every 60s; urgent leave alerts arrive via FCM.
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
        if (classId.isNotEmpty() && !manualSheetOpen) {
            refreshTick++
        }
    }

    LaunchedEffect(classId, dateStr, manualSheetOpen, showDatePicker, lifecycleOwner) {
        if (classId.isEmpty() || manualSheetOpen || showDatePicker || dateStr != TimeUtils.todayDateStr()) {
            return@LaunchedEffect
        }
        lifecycleOwner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while (true) {
                delay(60_000L)
                refreshTick++
            }
        }
    }

    val logByStudentId = remember(logs) { logs.associateBy { it.studentId } }
    val unrecordedStudents = remember(students, logByStudentId) {
        students.filter { !logByStudentId.containsKey(it.id) }
    }
    val recordedEntries = remember(logs, students, historicalStudents) {
        val map = LinkedHashMap<String, StudentRecord>()
        students.forEach { map[it.id] = it }
        historicalStudents.forEach { if (!map.containsKey(it.id)) map[it.id] = it }
        logs.mapNotNull { log -> map[log.studentId]?.let { stu -> log to stu } }
    }

    val bottomInset = LocalCouiBottomBarInset.current
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 16.dp + bottomInset),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        if (!toastMsg.isNullOrBlank()) {
            item {
                TopTips(
                    text = toastMsg.orEmpty(),
                    visible = true,
                    onClose = { toastMsg = null },
                    colors = TopTipsDefaults.topTipsColors(
                        containerColor = JejakColors.PrimaryContainer,
                        titleColor = JejakColors.OnPrimaryContainer,
                        contentColor = JejakColors.OnPrimaryContainer,
                        closeIconColor = JejakColors.OnPrimaryContainer
                    )
                )
            }
        }

        if (!errorMsg.isNullOrBlank()) {
            item {
                TopTips(
                    text = errorMsg.orEmpty(),
                    visible = true,
                    onClose = { errorMsg = null },
                    colors = TopTipsDefaults.topTipsColors(
                        containerColor = JejakColors.ErrorContainer,
                        titleColor = JejakColors.OnErrorContainer,
                        contentColor = JejakColors.OnErrorContainer,
                        closeIconColor = JejakColors.OnErrorContainer
                    )
                )
            }
        }

        if (loading && students.isEmpty() && logs.isEmpty()) {
            item {
                DashboardSkeleton()
            }
        } else {
        item {
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Surface(
                    onClick = { showDatePicker = true },
                    shape = RoundedCornerShape(12.dp),
                    color = JejakColors.SurfaceContainer,
                    border = BorderStroke(1.dp, JejakColors.OutlineVariant),
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 44.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "Tanggal Presensi",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium,
                            color = JejakColors.OnSurfaceVariant
                        )
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.CalendarMonth,
                                contentDescription = null,
                                tint = JejakColors.OnSurfaceVariant,
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                text = formatShortIsoDate(dateStr),
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = JejakColors.OnSurface,
                                style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                                maxLines = 1
                            )
                            Icon(
                                imageVector = Icons.Rounded.ExpandMore,
                                contentDescription = "Pilih tanggal",
                                tint = JejakColors.OnSurfaceVariant,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    }
                }

                Button(
                    onClick = {
                        manualInitialStudent = null
                        manualSheetOpen = true
                    },
                    enabled = selectedClass != null && students.isNotEmpty(),
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = JejakColors.Primary,
                        contentColor = JejakColors.OnPrimary,
                        disabledContainerColor = JejakColors.DisabledBg,
                        disabledContentColor = JejakColors.DisabledFg
                    ),
                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 0.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 48.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.EditNote,
                        contentDescription = null,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "Catat Manual Kehadiran",
                        fontSize = 13.5.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 2
                    )
                }
            }
        }

        item {
            val hasPending = isHomeroomClass && pendingLeaves.isNotEmpty()
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(IntrinsicSize.Min),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Surface(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight(),
                    shape = RoundedCornerShape(24.dp),
                    color = JejakColors.PrimaryContainer
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column {
                            Text(
                                text = "Kehadiran",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = JejakColors.OnPrimaryContainer
                            )
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = "${summary.presentPercentage}%",
                                fontSize = 36.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = JejakColors.OnPrimaryContainer,
                                lineHeight = 38.sp,
                                style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum")
                            )
                            Text(
                                text = "${summary.recordedCount} / ${summary.totalStudents} siswa",
                                fontSize = 12.sp,
                                style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                                color = JejakColors.OnPrimaryContainer
                            )
                        }
                        Spacer(modifier = Modifier.height(10.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            listOf(
                                Triple("H", summary.hadirCount, JejakColors.Ok),
                                Triple("S", summary.sakitCount, JejakColors.Sick),
                                Triple("I", summary.izinCount, JejakColors.Permit),
                                Triple("A", summary.alpaCount, JejakColors.Absent)
                            ).forEach { (code, count, fg) ->
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(6.dp))
                                        .background(JejakColors.SurfaceContainer)
                                        .padding(vertical = 3.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = "$code$count",
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (count > 0) fg else JejakColors.OnSurfaceVariant,
                                        style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                                        maxLines = 1
                                    )
                                }
                            }
                        }
                    }
                }

                Column(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight(),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f),
                        shape = RoundedCornerShape(24.dp),
                        color = JejakColors.SurfaceContainer
                    ) {
                        Column(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalArrangement = Arrangement.Center
                        ) {
                            Text(
                                text = "Belum Tercatat",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                color = JejakColors.OnSurfaceVariant
                            )
                            Row(
                                verticalAlignment = Alignment.Bottom,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Text(
                                    text = "${summary.unrecordedCount}",
                                    fontSize = 22.sp,
                                    fontWeight = FontWeight.Bold,
                                    style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                                    color = JejakColors.OnSurface
                                )
                                Text(
                                    text = "siswa",
                                    fontSize = 12.sp,
                                    color = JejakColors.OnSurfaceVariant,
                                    modifier = Modifier.padding(bottom = 2.dp)
                                )
                            }
                        }
                    }

                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                            .clip(RoundedCornerShape(24.dp))
                            .clickable(enabled = isHomeroomClass) { leaveSheetOpen = true },
                        shape = RoundedCornerShape(24.dp),
                        color = if (hasPending) JejakColors.WarningBg else JejakColors.SurfaceContainer
                    ) {
                        Column(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalArrangement = Arrangement.Center
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "Izin Pending",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Medium,
                                    color = if (hasPending) JejakColors.WarningText else JejakColors.OnSurfaceVariant
                                )
                                if (isHomeroomClass) {
                                    Icon(
                                        imageVector = Icons.Rounded.ChevronRight,
                                        contentDescription = null,
                                        tint = if (hasPending) JejakColors.WarningText else JejakColors.OnSurfaceVariant,
                                        modifier = Modifier.size(16.dp)
                                    )
                                }
                            }
                            if (isHomeroomClass) {
                                Row(
                                    verticalAlignment = Alignment.Bottom,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Text(
                                        text = "${pendingLeaves.size}",
                                        fontSize = 22.sp,
                                        fontWeight = FontWeight.Bold,
                                        style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                                        color = if (hasPending) JejakColors.WarningText else JejakColors.OnSurface
                                    )
                                    Text(
                                        text = if (hasPending) "tinjau" else "pengajuan",
                                        fontSize = 12.sp,
                                        fontWeight = if (hasPending) FontWeight.SemiBold else FontWeight.Normal,
                                        color = if (hasPending) JejakColors.WarningText else JejakColors.OnSurfaceVariant,
                                        modifier = Modifier.padding(bottom = 2.dp)
                                    )
                                }
                            } else {
                                Text(
                                    text = "Khusus wali kelas",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Medium,
                                    color = JejakColors.OnSurfaceVariant
                                )
                            }
                        }
                    }
                }
            }
        }

        if (selectedClass != null) {
            item {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { classInfoSheetOpen = true },
                    shape = RoundedCornerShape(24.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(CircleShape)
                                .background(JejakColors.PrimaryContainer),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Campaign,
                                contentDescription = null,
                                tint = JejakColors.OnPrimaryContainer,
                                modifier = Modifier.size(19.dp)
                            )
                        }
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(1.dp)
                        ) {
                            Text(
                                text = "Info & Tugas Kelas ${selectedClass.className}",
                                fontSize = 13.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = JejakColors.OnSurface
                            )
                            Text(
                                text = "Kirim tugas atau pengumuman ke wali murid",
                                fontSize = 11.5.sp,
                                color = JejakColors.OnSurfaceVariant
                            )
                        }
                        Icon(
                            imageVector = Icons.Rounded.ChevronRight,
                            contentDescription = null,
                            tint = JejakColors.OnSurfaceVariant,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }
        }

        item {
            Column(
                modifier = Modifier.padding(top = 4.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = "Ketuk Cepat · Belum Scan",
                        fontSize = 14.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = JejakColors.OnSurface
                    )
                    StatusPillBadge(
                        "${unrecordedStudents.size}",
                        if (unrecordedStudents.isEmpty()) JejakColors.OkContainer else JejakColors.AbsentContainer,
                        if (unrecordedStudents.isEmpty()) JejakColors.Ok else JejakColors.Absent
                    )
                }

                if (unrecordedStudents.isEmpty()) {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(24.dp),
                        color = JejakColors.SurfaceContainer
                    ) {
                        Text(
                            text = if (students.isEmpty()) {
                                "Belum ada siswa aktif pada kelas ini."
                            } else {
                                "Semua siswa pada tanggal ${formatShortIsoDate(dateStr)} sudah tercatat."
                            },
                            fontSize = 12.5.sp,
                            color = JejakColors.OnSurfaceVariant,
                            modifier = Modifier.padding(14.dp)
                        )
                    }
                } else {
                    LazyRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(unrecordedStudents, key = { "quick_${it.id}" }) { stu ->
                            Surface(
                                modifier = Modifier
                                    .width(84.dp)
                                    .clickable {
                                        manualInitialStudent = stu
                                        manualSheetOpen = true
                                    },
                                shape = RoundedCornerShape(20.dp),
                                color = JejakColors.SurfaceContainer
                            ) {
                                Column(
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 10.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.spacedBy(2.dp)
                                ) {
                                    InitialsAvatar(stu.fullName)
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        text = stu.fullName.trim().substringBefore(" "),
                                        fontSize = 12.sp,
                                        lineHeight = 16.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = JejakColors.OnSurface,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = stu.nis,
                                        fontSize = 11.sp,
                                        lineHeight = 14.sp,
                                        style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                                        color = JejakColors.OnSurfaceVariant,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        item {
            Row(
                modifier = Modifier.padding(top = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = "Feed Hari Ini",
                    fontSize = 14.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = JejakColors.OnSurface
                )
                StatusPillBadge("${recordedEntries.size}", JejakColors.OkContainer, JejakColors.OnOkContainer)
            }
        }

        if (recordedEntries.isEmpty()) {
            item {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(24.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Text(
                        text = "Belum ada catatan absensi untuk tanggal ${formatShortIsoDate(dateStr)}.",
                        fontSize = 13.sp,
                        color = JejakColors.OnSurfaceVariant,
                        modifier = Modifier.padding(16.dp)
                    )
                }
            }
        } else {
            items(recordedEntries, key = { it.first.id }) { (log, stu) ->
                val timeText = TimeUtils.formatWibTime(log.recordedAt)
                val methodLabel = if (log.inputMethod == "BARCODE_SCAN") "Scan Barcode" else "Input Manual"

                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(24.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            InitialsAvatar(stu.fullName)
                            Column(
                                modifier = Modifier.weight(1f),
                                verticalArrangement = Arrangement.spacedBy(2.dp)
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Text(
                                        text = stu.fullName,
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = JejakColors.OnSurface,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f, fill = false)
                                    )
                                    if (!stu.mutationTag.isNullOrBlank()) {
                                        StatusPillBadge(
                                            stu.mutationTag,
                                            JejakColors.WarningBg,
                                            JejakColors.WarningText
                                        )
                                    }
                                }
                                Text(
                                    text = "$timeText WIB",
                                    fontSize = 12.sp,
                                    color = JejakColors.OnSurfaceVariant,
                                    style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum")
                                )
                            }
                            AttendanceStatusBadge(log.status)
                        }

                        if (!log.note.isNullOrBlank()) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(JejakColors.Surface)
                                    .padding(horizontal = 10.dp, vertical = 8.dp)
                            ) {
                                Text(
                                    text = log.note,
                                    fontSize = 12.sp,
                                    color = JejakColors.OnSurface,
                                    lineHeight = 17.sp
                                )
                            }
                        }

                        HorizontalDivider(color = JejakColors.OutlineVariant)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = methodLabel,
                                fontSize = 12.sp,
                                color = JejakColors.OnSurfaceVariant
                            )
                            if (stu.mutationTag.isNullOrBlank()) {
                                OutlinedButton(
                                    onClick = {
                                        manualInitialStudent = stu
                                        manualSheetOpen = true
                                    },
                                    shape = RoundedCornerShape(10.dp),
                                    border = BorderStroke(1.dp, JejakColors.OutlineStrong),
                                    colors = ButtonDefaults.outlinedButtonColors(
                                        containerColor = JejakColors.Surface,
                                        contentColor = JejakColors.OnSurface
                                    ),
                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                                    modifier = Modifier.height(44.dp)
                                ) {
                                    Text(
                                        text = "Ubah Status",
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
        }
    }

    OverlayBottomSheet(
        show = leaveSheetOpen,
        title = "Pengajuan Izin (${pendingLeaves.size})",
        showDragHandle = true,
        onDismissRequest = {
            if (reviewingLeaveId == null) leaveSheetOpen = false
        }
    ) {
        LeaveReviewSheetContent(
            requests = pendingLeaves,
            reviewingId = reviewingLeaveId,
            onDecision = { reqId, action, note ->
                if (reviewingLeaveId != null) return@LeaveReviewSheetContent
                reviewingLeaveId = reqId
                scope.launch {
                    when (val res = repository.reviewLeaveRequest(reqId, action, note, classId)) {
                        is RepoResult.Success -> {
                            toastMsg = res.data
                            pendingLeaves = pendingLeaves.filterNot { it.id == reqId }
                            if (pendingLeaves.isEmpty()) leaveSheetOpen = false
                            refreshTick++
                        }
                        is RepoResult.Error -> {
                            errorMsg = res.message
                        }
                    }
                    reviewingLeaveId = null
                }
            }
        )
    }

    OverlayBottomSheet(
        show = classInfoSheetOpen && selectedClass != null,
        title = selectedClass?.let { "Info & Tugas · ${it.className}" } ?: "Info & Tugas",
        showDragHandle = true,
        onDismissRequest = { classInfoSheetOpen = false }
    ) {
        selectedClass?.let { cls ->
            ClassInfoSheetContent(
                repository = repository,
                teacherId = teacher.id,
                targetClass = cls,
                onSentSuccess = { msg ->
                    toastMsg = msg
                }
            )
        }
    }

    CouiDatePickerDialog(
        show = showDatePicker,
        initialDateIso = dateStr,
        onDismiss = { showDatePicker = false },
        onConfirm = { picked ->
            dateStr = picked
            showDatePicker = false
        }
    )

    ManualAttendanceBottomSheet(
        show = manualSheetOpen && selectedClass != null,
        students = students,
        initialStudent = manualInitialStudent,
        submitting = manualSubmitting,
        submitError = manualSubmitError,
        onClearSubmitError = { manualSubmitError = null },
        onDismiss = {
            if (!manualSubmitting) {
                manualSheetOpen = false
                manualSubmitError = null
            }
        },
        onSubmit = { studentId, status, note ->
            val targetClass = selectedClass ?: return@ManualAttendanceBottomSheet
            if (manualSubmitting) return@ManualAttendanceBottomSheet
            manualSubmitting = true
            manualSubmitError = null
            scope.launch {
                when (val res = repository.saveManual(targetClass.id, studentId, status, note, dateStr)) {
                    is RepoResult.Success -> {
                        manualSheetOpen = false
                        manualSubmitError = null
                        toastMsg = res.data.message
                        refreshTick++
                    }
                    is RepoResult.Error -> {
                        manualSubmitError = res.message
                    }
                }
                manualSubmitting = false
            }
        }
    )
}

@Composable
fun InitialsAvatar(
    name: String,
    size: Dp = 34.dp,
    fontSize: TextUnit = 11.5.sp
) {
    val parts = name.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
    val initials = "${parts.getOrNull(0)?.firstOrNull() ?: 'S'}${parts.getOrNull(1)?.firstOrNull() ?: ""}".uppercase()
    Box(
        modifier = Modifier
            .size(size)
            .clip(CircleShape)
            .background(JejakColors.PrimaryContainer),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = initials,
            fontSize = fontSize,
            fontWeight = FontWeight.Bold,
            color = JejakColors.OnPrimaryContainer
        )
    }
}

@Composable
fun StatusPillBadge(text: String, bg: Color, fg: Color) {
    Box(
        modifier = Modifier
            .clip(CircleShape)
            .background(bg)
            .padding(horizontal = 9.dp, vertical = 3.dp)
    ) {
        Text(
            text = text,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            color = fg
        )
    }
}

@Composable
fun AttendanceStatusBadge(status: String) {
    val (bg, fg) = when (AttendanceLabels.normalizeStatusKey(status)) {
        "H" -> JejakColors.OkContainer to JejakColors.OnOkContainer
        "S" -> JejakColors.SickContainer to JejakColors.OnSickContainer
        "I" -> JejakColors.PermitContainer to JejakColors.OnPermitContainer
        "A" -> JejakColors.AbsentContainer to JejakColors.OnAbsentContainer
        else -> JejakColors.Surface to JejakColors.OnSurfaceVariant
    }
    StatusPillBadge(AttendanceLabels.labelOf(status), bg, fg)
}

@Composable
private fun ManualAttendanceBottomSheet(
    show: Boolean,
    students: List<StudentRecord>,
    initialStudent: StudentRecord?,
    submitting: Boolean,
    submitError: String?,
    onClearSubmitError: () -> Unit,
    onDismiss: () -> Unit,
    onSubmit: (studentId: String, status: String, note: String) -> Unit
) {
    var selectedStudent by remember(show, initialStudent, students) {
        mutableStateOf(initialStudent ?: students.firstOrNull())
    }
    var selectedStatus by remember(show) { mutableStateOf("S") }
    var note by remember(show) { mutableStateOf("") }
    var validationError by remember(show) { mutableStateOf<String?>(null) }
    var expandedList by remember(show) { mutableStateOf(false) }
    var studentQuery by remember(show) { mutableStateOf("") }

    val screenHeightDp = LocalConfiguration.current.screenHeightDp
    val maxSheetBodyHeight = (screenHeightDp * 0.68f).dp.coerceAtLeast(320.dp)
    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedContainerColor = JejakColors.Surface,
        unfocusedContainerColor = JejakColors.Surface,
        focusedBorderColor = JejakColors.Primary,
        unfocusedBorderColor = JejakColors.OutlineStrong
    )
    val filteredStudents = remember(students, studentQuery) {
        val q = studentQuery.trim().lowercase()
        if (q.isEmpty()) students
        else students.filter {
            it.fullName.lowercase().contains(q) || it.nis.lowercase().contains(q)
        }
    }
    val statusOptions = listOf(
        Triple("H", "Hadir", JejakColors.OkContainer to JejakColors.Ok),
        Triple("S", "Sakit", JejakColors.SickContainer to JejakColors.Sick),
        Triple("I", "Izin", JejakColors.PermitContainer to JejakColors.Permit),
        Triple("A", "Alpa", JejakColors.AbsentContainer to JejakColors.Absent)
    )
    val activeError = validationError ?: submitError

    OverlayBottomSheet(
        show = show,
        title = "Catat Kehadiran Manual",
        showDragHandle = true,
        onDismissRequest = onDismiss
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = maxSheetBodyHeight)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f, fill = false)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp)
                    .padding(top = 4.dp, bottom = 12.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Siswa",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = JejakColors.OnSurfaceVariantStrong
                        )
                        if (initialStudent == null && students.size > 6) {
                            Text(
                                text = "${students.size} siswa terdaftar",
                                fontSize = 12.sp,
                                color = JejakColors.OnSurfaceVariant,
                                style = androidx.compose.material3.LocalTextStyle.current.copy(
                                    fontFeatureSettings = "tnum"
                                )
                            )
                        }
                    }
                    if (initialStudent == null && students.isNotEmpty()) {
                        Surface(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(14.dp),
                            color = JejakColors.Surface,
                            border = BorderStroke(
                                width = if (expandedList) 1.5.dp else 1.dp,
                                color = if (expandedList) JejakColors.Primary else JejakColors.OutlineStrong
                            )
                        ) {
                            Column(modifier = Modifier.fillMaxWidth()) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(min = 48.dp)
                                        .clickable(enabled = !submitting) { expandedList = !expandedList }
                                        .padding(horizontal = 12.dp, vertical = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Row(
                                        modifier = Modifier.weight(1f),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                                    ) {
                                        selectedStudent?.let { stu ->
                                            InitialsAvatar(name = stu.fullName, size = 32.dp, fontSize = 12.sp)
                                        }
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(
                                                text = selectedStudent?.fullName ?: "Pilih siswa",
                                                fontSize = 13.5.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = JejakColors.OnSurface,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                            selectedStudent?.let { stu ->
                                                Text(
                                                    text = "NIS ${stu.nis}",
                                                    fontSize = 12.sp,
                                                    color = JejakColors.OnSurfaceVariant,
                                                    style = androidx.compose.material3.LocalTextStyle.current.copy(
                                                        fontFeatureSettings = "tnum"
                                                    )
                                                )
                                            }
                                        }
                                    }
                                    Icon(
                                        imageVector = if (expandedList) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                                        contentDescription = if (expandedList) "Tutup daftar siswa" else "Buka daftar siswa",
                                        tint = JejakColors.OnSurfaceVariantStrong,
                                        modifier = Modifier.size(20.dp)
                                    )
                                }

                                if (expandedList) {
                                    HorizontalDivider(color = JejakColors.OutlineVariant)
                                    Column(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .background(JejakColors.SurfaceContainer)
                                    ) {
                                        if (students.size > 6) {
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .height(44.dp)
                                                    .padding(horizontal = 12.dp),
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                                            ) {
                                                Icon(
                                                    imageVector = Icons.Rounded.Search,
                                                    contentDescription = null,
                                                    tint = JejakColors.OnSurfaceVariant,
                                                    modifier = Modifier.size(18.dp)
                                                )
                                                Box(modifier = Modifier.weight(1f)) {
                                                    if (studentQuery.isEmpty()) {
                                                        Text(
                                                            text = "Cari nama atau NIS...",
                                                            fontSize = 12.5.sp,
                                                            color = JejakColors.OnSurfaceVariant
                                                        )
                                                    }
                                                    BasicTextField(
                                                        value = studentQuery,
                                                        onValueChange = { studentQuery = it },
                                                        singleLine = true,
                                                        textStyle = TextStyle(
                                                            fontSize = 13.sp,
                                                            color = JejakColors.OnSurface
                                                        ),
                                                        cursorBrush = SolidColor(JejakColors.Primary),
                                                        modifier = Modifier.fillMaxWidth()
                                                    )
                                                }
                                                Text(
                                                    text = "${filteredStudents.size}/${students.size}",
                                                    fontSize = 12.sp,
                                                    fontWeight = FontWeight.SemiBold,
                                                    color = JejakColors.OnSurfaceVariant,
                                                    style = androidx.compose.material3.LocalTextStyle.current.copy(
                                                        fontFeatureSettings = "tnum"
                                                    )
                                                )
                                            }
                                            HorizontalDivider(color = JejakColors.OutlineVariant)
                                        }

                                        Column(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .heightIn(max = 220.dp)
                                                .verticalScroll(rememberScrollState())
                                        ) {
                                            if (filteredStudents.isEmpty()) {
                                                Text(
                                                    text = "Siswa tidak ditemukan.",
                                                    fontSize = 12.5.sp,
                                                    color = JejakColors.OnSurfaceVariant,
                                                    modifier = Modifier.padding(14.dp)
                                                )
                                            } else {
                                                filteredStudents.forEachIndexed { idx, candidate ->
                                                    val isSelected = selectedStudent?.id == candidate.id
                                                    Row(
                                                        modifier = Modifier
                                                            .fillMaxWidth()
                                                            .heightIn(min = 44.dp)
                                                            .background(
                                                                if (isSelected) JejakColors.PrimaryContainer
                                                                else JejakColors.SurfaceContainer
                                                            )
                                                            .clickable {
                                                                selectedStudent = candidate
                                                                expandedList = false
                                                                studentQuery = ""
                                                                validationError = null
                                                                onClearSubmitError()
                                                            }
                                                            .padding(horizontal = 12.dp, vertical = 10.dp),
                                                        verticalAlignment = Alignment.CenterVertically,
                                                        horizontalArrangement = Arrangement.SpaceBetween
                                                    ) {
                                                        Text(
                                                            text = "${candidate.fullName} · ${candidate.nis}",
                                                            fontSize = 13.sp,
                                                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                                            color = if (isSelected) JejakColors.OnPrimaryContainer else JejakColors.OnSurface,
                                                            maxLines = 1,
                                                            overflow = TextOverflow.Ellipsis,
                                                            modifier = Modifier
                                                                .weight(1f)
                                                                .padding(end = 8.dp)
                                                        )
                                                        if (isSelected) {
                                                            Icon(
                                                                imageVector = Icons.Rounded.Check,
                                                                contentDescription = "Terpilih",
                                                                tint = JejakColors.Primary,
                                                                modifier = Modifier.size(18.dp)
                                                            )
                                                        }
                                                    }
                                                    if (idx < filteredStudents.lastIndex) {
                                                        HorizontalDivider(color = JejakColors.OutlineVariant)
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    } else {
                        Surface(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(16.dp),
                            color = JejakColors.Surface
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 12.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                selectedStudent?.let { stu ->
                                    InitialsAvatar(name = stu.fullName, size = 36.dp, fontSize = 12.5.sp)
                                }
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = selectedStudent?.fullName.orEmpty(),
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = JejakColors.OnSurface,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "NIS ${selectedStudent?.nis.orEmpty()}",
                                        fontSize = 12.sp,
                                        color = JejakColors.OnSurfaceVariant,
                                        style = androidx.compose.material3.LocalTextStyle.current.copy(
                                            fontFeatureSettings = "tnum"
                                        )
                                    )
                                }
                            }
                        }
                    }
                }

                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = "Status Kehadiran",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = JejakColors.OnSurfaceVariantStrong
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        statusOptions.forEach { (code, label, colors) ->
                            val (activeBg, activeFg) = colors
                            val active = selectedStatus == code
                            Surface(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(44.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .clickable(enabled = !submitting) {
                                        selectedStatus = code
                                        validationError = null
                                        onClearSubmitError()
                                    },
                                shape = RoundedCornerShape(12.dp),
                                color = if (active) activeBg else JejakColors.Surface,
                                border = BorderStroke(
                                    1.dp,
                                    if (active) activeFg else JejakColors.OutlineVariant
                                )
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Text(
                                        text = label,
                                        fontSize = 12.5.sp,
                                        fontWeight = if (active) FontWeight.Bold else FontWeight.SemiBold,
                                        color = if (active) activeFg else JejakColors.OnSurfaceVariantStrong,
                                        maxLines = 1
                                    )
                                }
                            }
                        }
                    }
                }

                OutlinedTextField(
                    value = note,
                    onValueChange = {
                        note = it
                        validationError = null
                        onClearSubmitError()
                    },
                    enabled = !submitting,
                    modifier = Modifier.fillMaxWidth(),
                    label = {
                        Text(
                            if (selectedStatus == "H") "Catatan (opsional)"
                            else "Keterangan wajib diisi"
                        )
                    },
                    placeholder = { Text("Contoh: Demam, surat izin orang tua") },
                    maxLines = 3,
                    shape = RoundedCornerShape(14.dp),
                    colors = fieldColors
                )

                if (!activeError.isNullOrBlank()) {
                    Text(
                        text = activeError,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = JejakColors.Error
                    )
                }
            }

            HorizontalDivider(color = JejakColors.OutlineVariant)

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(JejakColors.SurfaceContainer)
                    .padding(horizontal = 20.dp)
                    .padding(top = 10.dp, bottom = 24.dp)
            ) {
                Button(
                    onClick = {
                        val stu = selectedStudent
                        if (stu == null) {
                            validationError = "Pilih siswa terlebih dahulu."
                            return@Button
                        }
                        if (selectedStatus != "H" && note.trim().isEmpty()) {
                            validationError = "Keterangan manual wajib diisi untuk Sakit, Izin, atau Alpa."
                            return@Button
                        }
                        onSubmit(stu.id, selectedStatus, note.trim())
                    },
                    enabled = !submitting,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                    shape = CircleShape,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = JejakColors.Primary,
                        contentColor = JejakColors.OnPrimary,
                        disabledContainerColor = JejakColors.DisabledBg,
                        disabledContentColor = JejakColors.DisabledFg
                    )
                ) {
                    if (submitting) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(16.dp),
                            strokeWidth = 2.dp,
                            color = JejakColors.DisabledFg
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Menyimpan...", fontSize = 13.5.sp, fontWeight = FontWeight.Bold)
                    } else {
                        Text("Simpan Kehadiran", fontSize = 13.5.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
private fun LeaveReviewSheetContent(
    requests: List<LeaveRequestRecord>,
    reviewingId: String?,
    onDecision: (id: String, action: String, reviewNote: String) -> Unit
) {
    val screenHeightDp = LocalConfiguration.current.screenHeightDp
    val maxSheetBodyHeight = (screenHeightDp * 0.66f).dp.coerceAtLeast(300.dp)
    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedContainerColor = JejakColors.SurfaceContainer,
        unfocusedContainerColor = JejakColors.SurfaceContainer,
        focusedBorderColor = JejakColors.Primary,
        unfocusedBorderColor = JejakColors.OutlineStrong
    )

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(max = maxSheetBodyHeight)
            .padding(horizontal = 20.dp)
            .padding(top = 4.dp, bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(
            text = "Tinjau surat dan alasan dari wali murid.",
            fontSize = 12.sp,
            color = JejakColors.OnSurfaceVariant
        )
        if (requests.isEmpty()) {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                color = JejakColors.Surface
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .background(JejakColors.OkContainer),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.CheckCircle,
                            contentDescription = null,
                            tint = JejakColors.Ok,
                            modifier = Modifier.size(22.dp)
                        )
                    }
                    Text(
                        text = "Semua pengajuan selesai",
                        fontSize = 13.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = JejakColors.OnSurface
                    )
                    Text(
                        text = "Tidak ada izin menunggu persetujuan saat ini.",
                        fontSize = 12.sp,
                        color = JejakColors.OnSurfaceVariant
                    )
                }
            }
        } else {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f, fill = false)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                requests.forEach { req ->
                    var note by remember(req.id) { mutableStateOf("") }
                    val isBusy = reviewingId == req.id
                    val anyBusy = reviewingId != null

                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(20.dp),
                        color = JejakColors.Surface
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.Top
                            ) {
                                Column(
                                    modifier = Modifier
                                        .weight(1f)
                                        .padding(end = 8.dp)
                                ) {
                                    Text(
                                        text = req.studentName ?: "Siswa",
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = JejakColors.OnSurface
                                    )
                                    Text(
                                        text = "${req.requestDate} · Wali: ${req.parentName ?: "-"}",
                                        fontSize = 12.sp,
                                        color = JejakColors.OnSurfaceVariant
                                    )
                                }
                                Box(
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(
                                            if (req.status == "S") JejakColors.SickContainer
                                            else JejakColors.PermitContainer
                                        )
                                        .padding(horizontal = 10.dp, vertical = 4.dp)
                                ) {
                                    Text(
                                        text = AttendanceLabels.labelOf(req.status),
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (req.status == "S") JejakColors.Sick else JejakColors.Permit
                                    )
                                }
                            }
                            Text(
                                text = req.reason,
                                fontSize = 13.sp,
                                color = JejakColors.OnSurface
                            )
                            OutlinedTextField(
                                value = note,
                                onValueChange = { note = it },
                                enabled = !anyBusy,
                                label = { Text("Catatan balasan (opsional)", fontSize = 12.sp) },
                                modifier = Modifier.fillMaxWidth(),
                                singleLine = true,
                                shape = RoundedCornerShape(14.dp),
                                colors = fieldColors
                            )
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                OutlinedButton(
                                    onClick = { onDecision(req.id, "REJECT", note.trim()) },
                                    enabled = !anyBusy,
                                    shape = CircleShape,
                                    border = BorderStroke(1.dp, JejakColors.ErrorContainer),
                                    colors = ButtonDefaults.outlinedButtonColors(
                                        containerColor = JejakColors.DangerSoftBg,
                                        contentColor = JejakColors.Error
                                    ),
                                    modifier = Modifier
                                        .weight(1f)
                                        .height(44.dp)
                                ) {
                                    Text("Tolak", fontSize = 13.sp, fontWeight = FontWeight.Bold)
                                }
                                Button(
                                    onClick = { onDecision(req.id, "APPROVE", note.trim()) },
                                    enabled = !anyBusy,
                                    shape = CircleShape,
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = JejakColors.Ok,
                                        contentColor = JejakColors.OnPrimary,
                                        disabledContainerColor = JejakColors.DisabledBg,
                                        disabledContentColor = JejakColors.DisabledFg
                                    ),
                                    modifier = Modifier
                                        .weight(1f)
                                        .height(44.dp)
                                ) {
                                    if (isBusy) {
                                        CircularProgressIndicator(
                                            modifier = Modifier.size(16.dp),
                                            strokeWidth = 2.dp,
                                            color = JejakColors.DisabledFg
                                        )
                                    } else {
                                        Text("Setujui", fontSize = 13.sp, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
