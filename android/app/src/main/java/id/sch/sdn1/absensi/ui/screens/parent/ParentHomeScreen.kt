package id.sch.sdn1.absensi.ui.screens.parent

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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.PushPin
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.sch.sdn1.absensi.data.model.LeaveRequestRecord
import id.sch.sdn1.absensi.data.model.ParentAttendanceItem
import id.sch.sdn1.absensi.data.model.ParentLinkedStudent
import id.sch.sdn1.absensi.data.model.SchoolAnnouncement
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.ui.components.CouiDatePickerDialog
import id.sch.sdn1.absensi.ui.components.SkeletonBox
import id.sch.sdn1.absensi.ui.screens.announcementCategoryStyle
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

    // Prefer homeroom entry for headline status tile; otherwise first recorded session
    val primaryLog = attendance.firstOrNull { it.contextType == "HOMEROOM" } ?: attendance.firstOrNull()
    val (heroBg, heroBorder, heroFg) = when (primaryLog?.let { AttendanceLabels.normalizeStatusKey(it.status) }) {
        "H" -> Triple(JejakColors.OkContainer, Color(0xFFA7F3D0), JejakColors.Ok)
        "S" -> Triple(JejakColors.SickContainer, Color(0xFFBAE6FD), JejakColors.Sick)
        "I" -> Triple(JejakColors.PermitContainer, Color(0xFFDDD6FE), JejakColors.Permit)
        "A" -> Triple(JejakColors.AbsentContainer, Color(0xFFFECDD3), JejakColors.Absent)
        else -> Triple(JejakColors.PrimaryContainer, Color(0xFFD6E4FF), JejakColors.OnPrimaryContainer)
    }

    // Konsep W1: Bento Tenang & Seragam (selaras dengan Dashboard Guru D5)
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // 2-Column Bento Overview (Status Hari Ini + Tanggal + Izin Terakhir)
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(IntrinsicSize.Min),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Surface(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .border(1.dp, heroBorder, RoundedCornerShape(20.dp)),
                    shape = RoundedCornerShape(20.dp),
                    color = heroBg
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "HARI INI",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 0.8.sp,
                            color = heroFg
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = primaryLog?.let { AttendanceLabels.labelOf(it.status) } ?: "Menunggu",
                                fontSize = 22.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = heroFg,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = primaryLog?.let {
                                    "Scan ${TimeUtils.formatWibTime(it.recordedAt)} WIB"
                                } ?: "Belum tercatat",
                                fontSize = 11.5.sp,
                                color = heroFg.copy(alpha = 0.85f)
                            )
                            Text(
                                text = student.schoolName,
                                fontSize = 10.5.sp,
                                color = heroFg.copy(alpha = 0.7f),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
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
                            .weight(1f)
                            .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp))
                            .clickable { showDatePicker = true },
                        shape = RoundedCornerShape(16.dp),
                        color = JejakColors.SurfaceContainer
                    ) {
                        Row(
                            modifier = Modifier.padding(start = 12.dp, end = 6.dp, top = 8.dp, bottom = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Tanggal",
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = JejakColors.OnSurfaceVariant
                                )
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.CalendarMonth,
                                        contentDescription = "Pilih tanggal",
                                        tint = JejakColors.Primary,
                                        modifier = Modifier.size(13.dp)
                                    )
                                    Text(
                                        text = dateStr,
                                        fontSize = 11.5.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = JejakColors.OnSurface,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                            IconButton(
                                onClick = { refreshTick++ },
                                modifier = Modifier.size(30.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Refresh,
                                    contentDescription = "Segarkan",
                                    tint = JejakColors.OnSurfaceVariant,
                                    modifier = Modifier.size(16.dp)
                                )
                            }
                        }
                    }

                    val leaveTuple = leaveRequest?.let { req ->
                        when (req.reviewStatus) {
                            "APPROVED" -> Triple("Disetujui", JejakColors.Ok, AttendanceLabels.labelOf(req.status))
                            "REJECTED" -> Triple("Ditolak", JejakColors.Absent, AttendanceLabels.labelOf(req.status))
                            else -> Triple("Menunggu", JejakColors.WarningText, AttendanceLabels.labelOf(req.status))
                        }
                    }
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                            .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp))
                            .clickable { onOpenLeaveTab() },
                        shape = RoundedCornerShape(16.dp),
                        color = JejakColors.SurfaceContainer
                    ) {
                        Column(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                            verticalArrangement = Arrangement.Center
                        ) {
                            Text(
                                text = leaveTuple?.let { "Izin · ${it.third}" } ?: "Izin / Sakit",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = JejakColors.OnSurfaceVariant
                            )
                            Text(
                                text = leaveTuple?.first ?: "Ajukan",
                                fontSize = 13.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = leaveTuple?.second ?: JejakColors.Primary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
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

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Catatan Sesi",
                    fontSize = 14.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = JejakColors.OnSurface
                )
                Text(
                    text = "Ajukan Izin",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    color = JejakColors.Primary,
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .clickable { onOpenLeaveTab() }
                        .padding(horizontal = 6.dp, vertical = 2.dp)
                )
            }
        }

        if (loading && attendance.isEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    SkeletonBox(Modifier.fillMaxWidth().height(64.dp), RoundedCornerShape(16.dp))
                    SkeletonBox(Modifier.fillMaxWidth().height(64.dp), RoundedCornerShape(16.dp))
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
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Text(
                            text = "Belum ada catatan kehadiran",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            color = JejakColors.OnSurface
                        )
                        Text(
                            text = "Status muncul otomatis setelah guru melakukan scan atau pencatatan pada tanggal $dateStr.",
                            fontSize = 11.5.sp,
                            color = JejakColors.OnSurfaceVariant
                        )
                    }
                }
            }
        } else {
            itemsIndexed(attendance, key = { _, it -> it.id }) { idx, item ->
                val isFirst = idx == 0
                val isLast = idx == attendance.lastIndex
                val rowShape = RoundedCornerShape(
                    topStart = if (isFirst) 18.dp else 0.dp,
                    topEnd = if (isFirst) 18.dp else 0.dp,
                    bottomStart = if (isLast) 18.dp else 0.dp,
                    bottomEnd = if (isLast) 18.dp else 0.dp
                )
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(rowShape)
                        .background(JejakColors.SurfaceContainer)
                ) {
                    ParentAttendanceCard(item = item, flat = true)
                    if (!isLast) {
                        HorizontalDivider(
                            color = JejakColors.OutlineVariant,
                            modifier = Modifier.padding(horizontal = 14.dp)
                        )
                    }
                }
            }
        }

        if (announcements.isNotEmpty()) {
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 4.dp),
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
                            tint = JejakColors.Primary,
                            modifier = Modifier.size(17.dp)
                        )
                        Text(
                            text = "Info Terbaru",
                            fontSize = 14.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = JejakColors.OnSurface
                        )
                    }
                    Text(
                        text = "Lihat Semua",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = JejakColors.Primary,
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .clickable { onOpenInfoTab() }
                            .padding(horizontal = 6.dp, vertical = 2.dp)
                    )
                }
            }

            items(announcements, key = { it.id }) { info ->
                val (catBg, catFg, catLabel) = announcementCategoryStyle(info.category)
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(
                            1.dp,
                            if (info.isPinned) Color(0xFFD6E4FF) else JejakColors.OutlineVariant,
                            RoundedCornerShape(16.dp)
                        )
                        .clickable { onOpenInfoTab() },
                    shape = RoundedCornerShape(16.dp),
                    color = if (info.isPinned) JejakColors.PrimaryContainer else JejakColors.SurfaceContainer
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(catBg)
                                    .padding(horizontal = 7.dp, vertical = 2.dp)
                            ) {
                                Text(catLabel, fontSize = 9.5.sp, fontWeight = FontWeight.Bold, color = catFg)
                            }
                            if (info.isPinned) {
                                Icon(
                                    imageVector = Icons.Rounded.PushPin,
                                    contentDescription = "Disematkan",
                                    tint = JejakColors.OnPrimaryContainer,
                                    modifier = Modifier.size(13.dp)
                                )
                            }
                            Text(
                                text = info.authorName ?: "Admin Sekolah",
                                fontSize = 10.5.sp,
                                color = JejakColors.OnSurfaceVariant
                            )
                        }
                        Text(
                            text = info.title,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            color = JejakColors.OnSurface
                        )
                        Text(
                            text = info.body,
                            fontSize = 11.5.sp,
                            color = JejakColors.OnSurfaceVariant,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis
                        )
                        if (!info.dueDate.isNullOrBlank()) {
                            Text(
                                text = "Tenggat: ${info.dueDate}",
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = JejakColors.WarningText
                            )
                        }
                    }
                }
            }
        }
    }

    if (showDatePicker) {
        CouiDatePickerDialog(
            initialDateIso = dateStr,
            onDismiss = { showDatePicker = false },
            onConfirm = { picked ->
                dateStr = picked
                showDatePicker = false
            }
        )
    }
}

@Composable
internal fun ParentAttendanceCard(
    item: ParentAttendanceItem,
    flat: Boolean = false
) {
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

    val rowContent: @Composable () -> Unit = {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Text(
                    text = sessionLabel,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    color = JejakColors.OnSurface
                )
                Text(
                    text = "${item.teacherName} · ${TimeUtils.formatWibTime(item.recordedAt)} WIB",
                    fontSize = 11.sp,
                    color = JejakColors.OnSurfaceVariant
                )
                if (!item.note.isNullOrBlank()) {
                    Text(
                        text = "Ket: ${item.note}",
                        fontSize = 11.sp,
                        color = JejakColors.OnSurfaceVariant
                    )
                }
            }

            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .background(badgeBg)
                    .padding(horizontal = 10.dp, vertical = 4.dp)
            ) {
                Text(
                    text = AttendanceLabels.labelOf(item.status),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = badgeFg
                )
            }
        }
    }

    if (flat) {
        rowContent()
    } else {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp)),
            shape = RoundedCornerShape(16.dp),
            color = JejakColors.SurfaceContainer,
            content = rowContent
        )
    }
}
