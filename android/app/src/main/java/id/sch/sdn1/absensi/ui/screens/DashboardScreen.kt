package id.sch.sdn1.absensi.ui.screens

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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Chat
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.EditNote
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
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
import id.sch.sdn1.absensi.ui.components.DashboardSkeleton
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.util.AttendanceLabels
import id.sch.sdn1.absensi.util.TimeUtils
import id.sch.sdn1.absensi.util.WhatsAppHelper
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DashboardScreen(
    repository: AttendanceRepository,
    teacher: TeacherProfile,
    selectedClass: TeacherClass?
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
    var manualSheetOpen by remember { mutableStateOf(false) }
    var manualInitialStudent by remember { mutableStateOf<StudentRecord?>(null) }
    var refreshTick by remember { mutableIntStateOf(0) }

    val lifecycleOwner = LocalLifecycleOwner.current
    val classId = selectedClass?.id.orEmpty()
    val isHomeroomClass = selectedClass?.contextType == "HOMEROOM"

    LaunchedEffect(classId, dateStr, refreshTick) {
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
        when (val res = repository.fetchToday(classId, dateStr)) {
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
        if (isHomeroomClass) {
            when (val leaveRes = repository.fetchTeacherLeaveRequests(classId, "PENDING")) {
                is RepoResult.Success -> pendingLeaves = leaveRes.data
                is RepoResult.Error -> {}
            }
        } else {
            pendingLeaves = emptyList()
        }
        loading = false
    }

    // Auto-sync when returning to app + periodic 25s silent sync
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
                delay(25_000L)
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

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        if (!toastMsg.isNullOrBlank()) {
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(JejakColors.PrimaryContainer)
                        .border(1.dp, Color(0xFFD6E4FF), RoundedCornerShape(14.dp))
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = toastMsg!!,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = JejakColors.OnPrimaryContainer,
                        modifier = Modifier.weight(1f)
                    )
                    TextButton(onClick = { toastMsg = null }) {
                        Text("Tutup", fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        if (!errorMsg.isNullOrBlank()) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(JejakColors.ErrorContainer)
                        .padding(14.dp)
                ) {
                    Text(
                        text = errorMsg!!,
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = JejakColors.OnErrorContainer
                    )
                }
            }
        }

        // Konsep D5: Bento Kompak & Avatar Cepat
        if (loading && students.isEmpty() && logs.isEmpty()) {
            item {
                DashboardSkeleton()
            }
        } else {
        // Compact Top Controls (Date + Catat Manual + Refresh)
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                OutlinedButton(
                    onClick = { showDatePicker = true },
                    shape = RoundedCornerShape(14.dp),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                    modifier = Modifier.height(40.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.CalendarMonth,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(dateStr, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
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
                        contentColor = JejakColors.OnPrimary
                    ),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                    modifier = Modifier
                        .weight(1f)
                        .height(40.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.EditNote,
                        contentDescription = null,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(5.dp))
                    Text(
                        text = "Catat Manual",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                IconButton(
                    onClick = {
                        loading = true
                        refreshTick++
                    },
                    modifier = Modifier
                        .size(40.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(JejakColors.SurfaceContainer)
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(14.dp))
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Refresh,
                        contentDescription = "Segarkan",
                        tint = JejakColors.OnSurface,
                        modifier = Modifier.size(19.dp)
                    )
                }
            }
        }

        // 2-Column Bento Overview
        item {
            val hasPending = isHomeroomClass && pendingLeaves.isNotEmpty()
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(IntrinsicSize.Min),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                // Left Hero Tile: Kehadiran %
                Surface(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .border(1.dp, Color(0xFFD6E4FF), RoundedCornerShape(20.dp)),
                    shape = RoundedCornerShape(20.dp),
                    color = JejakColors.PrimaryContainer
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column {
                            Text(
                                text = "KEHADIRAN",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                letterSpacing = 0.8.sp,
                                color = JejakColors.OnPrimaryContainer
                            )
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = "${summary.presentPercentage}%",
                                fontSize = 34.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = JejakColors.OnPrimaryContainer,
                                lineHeight = 36.sp
                            )
                            Text(
                                text = "${summary.recordedCount} / ${summary.totalStudents} siswa",
                                fontSize = 11.5.sp,
                                color = JejakColors.OnPrimaryContainer.copy(alpha = 0.85f)
                            )
                        }
                        Spacer(modifier = Modifier.height(10.dp))
                        Text(
                            text = "H ${summary.hadirCount} · S ${summary.sakitCount} · I ${summary.izinCount} · A ${summary.alpaCount}",
                            fontSize = 10.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = JejakColors.OnPrimaryContainer
                        )
                    }
                }

                // Right Stacked Tiles: Belum Tercatat + Izin Pending
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight(),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                            .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp)),
                        shape = RoundedCornerShape(16.dp),
                        color = JejakColors.SurfaceContainer
                    ) {
                        Column(
                            modifier = Modifier.padding(horizontal = 13.dp, vertical = 10.dp),
                            verticalArrangement = Arrangement.Center
                        ) {
                            Text(
                                text = "Belum Tercatat",
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = JejakColors.OnSurfaceVariant
                            )
                            Row(
                                verticalAlignment = Alignment.Bottom,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Text(
                                    text = "${summary.unrecordedCount}",
                                    fontSize = 22.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = JejakColors.OnSurface
                                )
                                Text(
                                    text = "siswa",
                                    fontSize = 11.sp,
                                    color = JejakColors.OnSurfaceVariant,
                                    modifier = Modifier.padding(bottom = 3.dp)
                                )
                            }
                        }
                    }

                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                            .border(
                                1.dp,
                                if (hasPending) Color(0xFFFCD34D) else JejakColors.OutlineVariant,
                                RoundedCornerShape(16.dp)
                            )
                            .clickable(enabled = hasPending) { leaveSheetOpen = true },
                        shape = RoundedCornerShape(16.dp),
                        color = if (hasPending) JejakColors.WarningBg else JejakColors.SurfaceContainer
                    ) {
                        Column(
                            modifier = Modifier.padding(horizontal = 13.dp, vertical = 10.dp),
                            verticalArrangement = Arrangement.Center
                        ) {
                            Text(
                                text = "Izin Pending",
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (hasPending) JejakColors.WarningText else JejakColors.OnSurfaceVariant
                            )
                            if (isHomeroomClass) {
                                Row(
                                    verticalAlignment = Alignment.Bottom,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Text(
                                        text = "${pendingLeaves.size}",
                                        fontSize = 22.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = if (hasPending) JejakColors.WarningText else JejakColors.OnSurface
                                    )
                                    Text(
                                        text = if (hasPending) "tinjau" else "pengajuan",
                                        fontSize = 11.sp,
                                        fontWeight = if (hasPending) FontWeight.Bold else FontWeight.Normal,
                                        color = if (hasPending) JejakColors.WarningText else JejakColors.OnSurfaceVariant,
                                        modifier = Modifier.padding(bottom = 3.dp)
                                    )
                                }
                            } else {
                                Text(
                                    text = "Khusus wali kelas",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Medium,
                                    color = JejakColors.OnSurfaceVariant
                                )
                            }
                        }
                    }
                }
            }
        }

        // Quick-Tap Horizontal Avatar Strip: Belum Scan
        item {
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
        }

        if (unrecordedStudents.isEmpty()) {
            item {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp)),
                    shape = RoundedCornerShape(16.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Text(
                        text = if (students.isEmpty()) {
                            "Belum ada siswa aktif pada kelas ini."
                        } else {
                            "Semua siswa pada tanggal $dateStr sudah tercatat."
                        },
                        fontSize = 12.5.sp,
                        color = JejakColors.OnSurfaceVariant,
                        modifier = Modifier.padding(14.dp)
                    )
                }
            }
        } else {
            item {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    contentPadding = PaddingValues(vertical = 2.dp)
                ) {
                    items(unrecordedStudents, key = { "quick_${it.id}" }) { stu ->
                        Surface(
                            modifier = Modifier
                                .width(84.dp)
                                .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp))
                                .clickable {
                                    manualInitialStudent = stu
                                    manualSheetOpen = true
                                },
                            shape = RoundedCornerShape(16.dp),
                            color = JejakColors.SurfaceContainer
                        ) {
                            Column(
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 10.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(5.dp)
                            ) {
                                InitialsAvatar(stu.fullName)
                                Text(
                                    text = stu.fullName.trim().substringBefore(" "),
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = JejakColors.OnSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = stu.nis,
                                    fontSize = 10.sp,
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

        // Recorded Section Header: Feed Hari Ini
        item {
            Spacer(modifier = Modifier.height(2.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = "Feed Hari Ini",
                    fontSize = 14.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = JejakColors.OnSurface
                )
                StatusPillBadge("${recordedEntries.size}", JejakColors.OkContainer, JejakColors.Ok)
            }
        }

        if (recordedEntries.isEmpty()) {
            item {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp)),
                    shape = RoundedCornerShape(16.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Text(
                        text = "Belum ada catatan absensi untuk tanggal $dateStr.",
                        fontSize = 12.5.sp,
                        color = JejakColors.OnSurfaceVariant,
                        modifier = Modifier.padding(16.dp)
                    )
                }
            }
        } else {
            items(recordedEntries, key = { it.first.id }) { (log, stu) ->
                val timeText = TimeUtils.formatWibTime(log.recordedAt)
                val waLink = if (selectedClass != null && teacher.waMode != "OFF") {
                    val classLabel = if (!selectedClass.subjectName.isNullOrBlank()) {
                        "${selectedClass.className} (${selectedClass.subjectName})"
                    } else {
                        selectedClass.className
                    }
                    WhatsAppHelper.buildDeepLink(
                        stu.parentWaNumber,
                        WhatsAppHelper.buildParentAttendanceMessage(
                            schoolName = teacher.schoolName,
                            studentName = stu.fullName,
                            classLabel = classLabel,
                            status = log.status,
                            timeText = timeText,
                            dateText = dateStr,
                            teacherName = teacher.name,
                            note = log.note
                        )
                    )
                } else {
                    null
                }

                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp)),
                    shape = RoundedCornerShape(16.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            InitialsAvatar(stu.fullName)
                            Column(modifier = Modifier.weight(1f)) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Text(
                                        text = stu.fullName,
                                        fontSize = 13.5.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = JejakColors.OnSurface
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
                                    text = "$timeText WIB · ${
                                        if (log.inputMethod == "BARCODE_SCAN") "Scan Barcode" else "Input Manual"
                                    }${if (!log.note.isNullOrBlank()) " · Ket: ${log.note}" else ""}",
                                    fontSize = 11.5.sp,
                                    color = JejakColors.OnSurfaceVariant
                                )
                            }
                            AttendanceStatusBadge(log.status)
                        }

                        if (stu.mutationTag.isNullOrBlank()) {
                            Row(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                modifier = Modifier.align(Alignment.End)
                            ) {
                                if (!waLink.isNullOrBlank()) {
                                    Button(
                                        onClick = { WhatsAppHelper.openExternalUrl(context, waLink) },
                                        shape = CircleShape,
                                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                                        modifier = Modifier.height(32.dp),
                                        colors = ButtonDefaults.buttonColors(
                                            containerColor = JejakColors.Primary,
                                            contentColor = JejakColors.OnPrimary
                                        )
                                    ) {
                                        Icon(
                                            imageVector = Icons.AutoMirrored.Rounded.Chat,
                                            contentDescription = null,
                                            modifier = Modifier.size(14.dp)
                                        )
                                        Spacer(modifier = Modifier.width(5.dp))
                                        Text("WA Wali", fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold)
                                    }
                                }
                                OutlinedButton(
                                    onClick = {
                                        manualInitialStudent = stu
                                        manualSheetOpen = true
                                    },
                                    shape = CircleShape,
                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                                    modifier = Modifier.height(32.dp)
                                ) {
                                    Text("Ubah", fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold)
                                }
                            }
                        }
                    }
                }
            }
        }
        }
    }

    if (leaveSheetOpen) {
        ModalBottomSheet(
            onDismissRequest = { leaveSheetOpen = false },
            containerColor = JejakColors.SurfaceContainer
        ) {
            LeaveReviewSheetContent(
                requests = pendingLeaves,
                onDecision = { reqId, action, note ->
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
                    }
                }
            )
        }
    }

    if (showDatePicker) {
        val pickerState = rememberDatePickerState()
        DatePickerDialog(
            onDismissRequest = { showDatePicker = false },
            confirmButton = {
                TextButton(
                    onClick = {
                        pickerState.selectedDateMillis?.let { millis ->
                            val picked = Instant.ofEpochMilli(millis)
                                .atZone(ZoneId.of("Asia/Jakarta"))
                                .toLocalDate()
                                .format(DateTimeFormatter.ofPattern("yyyy-MM-dd"))
                            dateStr = picked
                        }
                        showDatePicker = false
                    }
                ) {
                    Text("Pilih")
                }
            },
            dismissButton = {
                TextButton(onClick = { showDatePicker = false }) {
                    Text("Batal")
                }
            }
        ) {
            DatePicker(state = pickerState)
        }
    }

    if (manualSheetOpen && selectedClass != null) {
        ManualAttendanceBottomSheet(
            students = students,
            initialStudent = manualInitialStudent,
            onDismiss = { manualSheetOpen = false },
            onSubmit = { studentId, status, note ->
                scope.launch {
                    when (val res = repository.saveManual(selectedClass.id, studentId, status, note, dateStr)) {
                        is RepoResult.Success -> {
                            manualSheetOpen = false
                            toastMsg = res.data.message
                            val link = res.data.waLink
                            if (!link.isNullOrBlank()) {
                                WhatsAppHelper.openExternalUrl(context, link)
                            }
                            refreshTick++
                        }
                        is RepoResult.Error -> {
                            errorMsg = res.message
                            manualSheetOpen = false
                        }
                    }
                }
            }
        )
    }
}

@Composable
fun InitialsAvatar(name: String) {
    val parts = name.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
    val initials = "${parts.getOrNull(0)?.firstOrNull() ?: 'S'}${parts.getOrNull(1)?.firstOrNull() ?: ""}".uppercase()
    Box(
        modifier = Modifier
            .size(34.dp)
            .clip(CircleShape)
            .background(JejakColors.PrimaryContainer),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = initials,
            fontSize = 11.5.sp,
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
            fontSize = 10.5.sp,
            fontWeight = FontWeight.Bold,
            color = fg
        )
    }
}

@Composable
fun AttendanceStatusBadge(status: String) {
    val (bg, fg) = when (AttendanceLabels.normalizeStatusKey(status)) {
        "H" -> JejakColors.OkContainer to JejakColors.Ok
        "S" -> JejakColors.SickContainer to JejakColors.Sick
        "I" -> JejakColors.PermitContainer to JejakColors.Permit
        "A" -> JejakColors.AbsentContainer to JejakColors.Absent
        else -> JejakColors.Surface to JejakColors.OnSurfaceVariant
    }
    StatusPillBadge(AttendanceLabels.labelOf(status), bg, fg)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ManualAttendanceBottomSheet(
    students: List<StudentRecord>,
    initialStudent: StudentRecord?,
    onDismiss: () -> Unit,
    onSubmit: (studentId: String, status: String, note: String) -> Unit
) {
    var selectedStudent by remember { mutableStateOf(initialStudent ?: students.firstOrNull()) }
    var selectedStatus by remember { mutableStateOf("S") }
    var note by remember { mutableStateOf("") }
    var validationError by remember { mutableStateOf<String?>(null) }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = JejakColors.SurfaceContainer
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = "Catat Kehadiran Manual",
                fontSize = 18.sp,
                fontWeight = FontWeight.ExtraBold,
                color = JejakColors.OnSurface
            )

            if (initialStudent == null && students.isNotEmpty()) {
                var expandedList by remember { mutableStateOf(false) }
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(14.dp))
                        .clickable { expandedList = !expandedList },
                    shape = RoundedCornerShape(14.dp),
                    color = JejakColors.Surface
                ) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Text(
                            text = selectedStudent?.let { "${it.fullName} (NIS ${it.nis})" }
                                ?: "Pilih siswa...",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        if (expandedList) {
                            Spacer(modifier = Modifier.height(8.dp))
                            students.take(15).forEach { candidate ->
                                Text(
                                    text = "${candidate.fullName} · ${candidate.nis}",
                                    fontSize = 12.5.sp,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable {
                                            selectedStudent = candidate
                                            expandedList = false
                                        }
                                        .padding(vertical = 6.dp)
                                )
                            }
                        }
                    }
                }
            } else {
                Text(
                    text = "Siswa: ${selectedStudent?.fullName.orEmpty()} (NIS ${selectedStudent?.nis.orEmpty()})",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = JejakColors.Primary
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                listOf("H" to "Hadir", "S" to "Sakit", "I" to "Izin", "A" to "Alpa").forEach { (code, label) ->
                    FilterChip(
                        selected = selectedStatus == code,
                        onClick = { selectedStatus = code },
                        label = { Text(label, fontSize = 12.sp, fontWeight = FontWeight.SemiBold) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = JejakColors.PrimaryContainer,
                            selectedLabelColor = JejakColors.OnPrimaryContainer
                        )
                    )
                }
            }

            OutlinedTextField(
                value = note,
                onValueChange = { note = it },
                modifier = Modifier.fillMaxWidth(),
                label = {
                    Text(
                        if (selectedStatus == "H") "Catatan (opsional)"
                        else "Keterangan wajib diisi"
                    )
                },
                placeholder = { Text("Contoh: Demam, surat izin orang tua") },
                maxLines = 3,
                shape = RoundedCornerShape(14.dp)
            )

            if (!validationError.isNullOrBlank()) {
                Text(
                    text = validationError!!,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = JejakColors.Error
                )
            }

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
                modifier = Modifier
                    .fillMaxWidth()
                    .height(46.dp),
                shape = CircleShape,
                colors = ButtonDefaults.buttonColors(
                    containerColor = JejakColors.Primary,
                    contentColor = JejakColors.OnPrimary
                )
            ) {
                Text("Simpan Kehadiran", fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun LeaveReviewSheetContent(
    requests: List<LeaveRequestRecord>,
    onDecision: (id: String, action: String, reviewNote: String) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Text(
            text = "Pengajuan Izin Wali Murid (${requests.size})",
            fontSize = 16.sp,
            fontWeight = FontWeight.ExtraBold
        )
        if (requests.isEmpty()) {
            Text(
                text = "Semua pengajuan sudah diproses.",
                fontSize = 12.5.sp,
                color = JejakColors.OnSurfaceVariant,
                modifier = Modifier.padding(bottom = 18.dp)
            )
        } else {
            requests.forEach { req ->
                var note by remember(req.id) { mutableStateOf("") }
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp)),
                    shape = RoundedCornerShape(16.dp),
                    color = JejakColors.Surface
                ) {
                    Column(
                        modifier = Modifier.padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = req.studentName ?: "Siswa",
                                    fontSize = 13.5.sp,
                                    fontWeight = FontWeight.Bold
                                )
                                Text(
                                    text = "${req.requestDate} · Wali: ${req.parentName ?: "-"}",
                                    fontSize = 11.sp,
                                    color = JejakColors.OnSurfaceVariant
                                )
                            }
                            Box(
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .background(if (req.status == "S") JejakColors.SickContainer else JejakColors.PermitContainer)
                                    .padding(horizontal = 10.dp, vertical = 4.dp)
                            ) {
                                Text(
                                    text = AttendanceLabels.labelOf(req.status),
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (req.status == "S") JejakColors.Sick else JejakColors.Permit
                                )
                            }
                        }
                        Text(text = req.reason, fontSize = 12.sp)
                        OutlinedTextField(
                            value = note,
                            onValueChange = { note = it },
                            label = { Text("Catatan balasan (opsional)", fontSize = 11.5.sp) },
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true,
                            shape = RoundedCornerShape(12.dp)
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedButton(
                                onClick = { onDecision(req.id, "REJECT", note.trim()) },
                                shape = CircleShape,
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Tolak", color = JejakColors.Error, fontWeight = FontWeight.Bold)
                            }
                            Button(
                                onClick = { onDecision(req.id, "APPROVE", note.trim()) },
                                shape = CircleShape,
                                colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Ok),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text("Setujui", fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }
            Spacer(modifier = Modifier.height(14.dp))
        }
    }
}
