package id.sch.sdn1.absensi.ui.screens.parent

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.EventNote
import androidx.compose.material.icons.rounded.PushPin
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.sch.sdn1.absensi.data.model.LeaveRequestRecord
import id.sch.sdn1.absensi.data.model.ParentAttendanceItem
import id.sch.sdn1.absensi.data.model.ParentLinkedStudent
import id.sch.sdn1.absensi.data.model.SchoolAnnouncement
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.util.AttendanceLabels
import id.sch.sdn1.absensi.util.TimeUtils
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ParentHomeScreen(
    repository: AttendanceRepository,
    student: ParentLinkedStudent,
    onOpenLeaveTab: () -> Unit,
    onOpenInfoTab: () -> Unit
) {
    var dateStr by remember { mutableStateOf(TimeUtils.todayDateStr()) }
    var refreshTick by remember { mutableIntStateOf(0) }
    var showDatePicker by remember { mutableStateOf(false) }

    var loading by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var attendance by remember { mutableStateOf<List<ParentAttendanceItem>>(emptyList()) }
    var leaveRequest by remember { mutableStateOf<LeaveRequestRecord?>(null) }
    var announcements by remember { mutableStateOf<List<SchoolAnnouncement>>(emptyList()) }

    LaunchedEffect(dateStr, refreshTick) {
        val cached = repository.getCachedParentDashboard(dateStr)
        if (cached != null) {
            attendance = cached.attendance
            leaveRequest = cached.leaveRequest
            announcements = cached.announcements
            loading = false
        } else {
            loading = true
        }
        when (val res = repository.fetchParentDashboard(dateStr)) {
            is RepoResult.Success -> {
                errorMsg = null
                attendance = res.data.attendance
                leaveRequest = res.data.leaveRequest
                announcements = res.data.announcements
            }
            is RepoResult.Error -> {
                if (cached == null) errorMsg = res.message
            }
        }
        loading = false
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Child hero card
        item {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(24.dp),
                color = JejakColors.Primary
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = student.schoolName.uppercase(),
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.sp,
                        color = Color.White.copy(alpha = 0.80f)
                    )
                    Text(
                        text = student.fullName,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color.White
                    )
                    Text(
                        text = "NIS ${student.nis} · Kelas ${student.className} (Tingkat ${student.gradeLevel})",
                        fontSize = 12.5.sp,
                        color = Color.White.copy(alpha = 0.88f)
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(Color.White.copy(alpha = 0.18f))
                                .clickable { showDatePicker = true }
                                .padding(horizontal = 12.dp, vertical = 7.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.CalendarMonth,
                                contentDescription = "Pilih tanggal",
                                tint = Color.White,
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                text = dateStr,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                        }

                        IconButton(
                            onClick = { refreshTick++ },
                            modifier = Modifier
                                .size(34.dp)
                                .clip(CircleShape)
                                .background(Color.White.copy(alpha = 0.12f))
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Refresh,
                                contentDescription = "Segarkan",
                                tint = Color.White,
                                modifier = Modifier.size(18.dp)
                            )
                        }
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
                        .padding(12.dp)
                ) {
                    Text(
                        text = errorMsg!!,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = JejakColors.OnErrorContainer
                    )
                }
            }
        }

        // Leave request status banner for selected date
        if (leaveRequest != null) {
            item {
                val req = leaveRequest!!
                val (bg, fg, label) = when (req.reviewStatus) {
                    "APPROVED" -> Triple(JejakColors.OkContainer, JejakColors.Ok, "Disetujui")
                    "REJECTED" -> Triple(JejakColors.AbsentContainer, JejakColors.Absent, "Ditolak")
                    else -> Triple(JejakColors.WarningBg, JejakColors.WarningText, "Menunggu")
                }
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp))
                        .clickable { onOpenLeaveTab() },
                    shape = RoundedCornerShape(16.dp),
                    color = bg
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.EventNote,
                            contentDescription = null,
                            tint = fg
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Pengajuan ${AttendanceLabels.labelOf(req.status)}: $label",
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = fg
                            )
                            Text(
                                text = req.reason,
                                fontSize = 11.5.sp,
                                color = fg.copy(alpha = 0.85f)
                            )
                        }
                    }
                }
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Kehadiran Hari Ini",
                    fontSize = 15.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = JejakColors.OnSurface
                )
                TextButton(onClick = onOpenLeaveTab) {
                    Text("Ajukan Izin/Sakit", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
        }

        if (loading && attendance.isEmpty()) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 24.dp),
                    contentAlignment = Alignment.Center
                ) {
                    CircularProgressIndicator(color = Color(0xFF2A6DF4))
                }
            }
        } else if (attendance.isEmpty()) {
            item {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(18.dp)),
                    shape = RoundedCornerShape(18.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            text = "Belum ada catatan kehadiran",
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = JejakColors.OnSurface
                        )
                        Text(
                            text = "Status akan muncul otomatis setelah guru melakukan scan atau pencatatan pada tanggal $dateStr.",
                            fontSize = 12.sp,
                            color = JejakColors.OnSurfaceVariant
                        )
                    }
                }
            }
        } else {
            items(attendance, key = { it.id }) { item ->
                ParentAttendanceCard(item = item)
            }
        }

        if (announcements.isNotEmpty()) {
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 6.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Campaign,
                            contentDescription = null,
                            tint = Color(0xFF2A6DF4),
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            text = "Info Sekolah Terbaru",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = JejakColors.OnSurface
                        )
                    }
                    TextButton(onClick = onOpenInfoTab) {
                        Text("Lihat Semua", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }

            items(announcements, key = { it.id }) { info ->
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp))
                        .clickable { onOpenInfoTab() },
                    shape = RoundedCornerShape(16.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            if (info.isPinned) {
                                Icon(
                                    imageVector = Icons.Rounded.PushPin,
                                    contentDescription = "Disematkan",
                                    tint = JejakColors.WarningText,
                                    modifier = Modifier.size(14.dp)
                                )
                            }
                            Text(
                                text = info.title,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                                color = JejakColors.OnSurface
                            )
                        }
                        Text(
                            text = info.body,
                            fontSize = 12.sp,
                            color = JejakColors.OnSurfaceVariant,
                            maxLines = 2
                        )
                    }
                }
            }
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
                                .format(DateTimeFormatter.ISO_LOCAL_DATE)
                            dateStr = picked
                        }
                        showDatePicker = false
                    }
                ) { Text("Pilih") }
            },
            dismissButton = {
                TextButton(onClick = { showDatePicker = false }) { Text("Batal") }
            }
        ) {
            DatePicker(state = pickerState)
        }
    }
}

@Composable
internal fun ParentAttendanceCard(item: ParentAttendanceItem) {
    val (badgeBg, badgeFg) = when (AttendanceLabels.normalizeStatusKey(item.status)) {
        "H" -> JejakColors.OkContainer to JejakColors.Ok
        "S" -> JejakColors.SickContainer to JejakColors.Sick
        "I" -> JejakColors.PermitContainer to JejakColors.Permit
        "A" -> JejakColors.AbsentContainer to JejakColors.Absent
        else -> JejakColors.PrimaryContainer to JejakColors.OnPrimaryContainer
    }
    val sessionLabel = if (item.contextType == "HOMEROOM") {
        "Wali Kelas"
    } else {
        item.subjectName?.takeIf { it.isNotBlank() } ?: "Guru Bidang"
    }

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp)),
        shape = RoundedCornerShape(16.dp),
        color = JejakColors.SurfaceContainer
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                Text(
                    text = sessionLabel,
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = JejakColors.OnSurface
                )
                Text(
                    text = "${item.teacherName} · ${TimeUtils.formatWibTime(item.recordedAt)} WIB",
                    fontSize = 11.5.sp,
                    color = JejakColors.OnSurfaceVariant
                )
                if (!item.note.isNullOrBlank()) {
                    Text(
                        text = "Ket: ${item.note}",
                        fontSize = 11.5.sp,
                        color = JejakColors.OnSurfaceVariant
                    )
                }
            }

            Box(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(badgeBg)
                    .padding(horizontal = 12.dp, vertical = 6.dp)
            ) {
                Text(
                    text = AttendanceLabels.labelOf(item.status),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    color = badgeFg
                )
            }
        }
    }
}
