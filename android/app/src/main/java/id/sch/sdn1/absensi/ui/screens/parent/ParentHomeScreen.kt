package id.sch.sdn1.absensi.ui.screens.parent

import androidx.compose.foundation.background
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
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
import androidx.compose.material3.LocalTextStyle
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
import id.sch.sdn1.absensi.ui.theme.LocalCouiBottomBarInset
import id.sch.sdn1.absensi.ui.theme.cardListItemShape
import id.sch.sdn1.absensi.util.AttendanceLabels
import id.sch.sdn1.absensi.util.TimeUtils
import io.github.suqi8.coui.kmp.basic.EmptyState
import io.github.suqi8.coui.kmp.basic.TopTips
import io.github.suqi8.coui.kmp.basic.TopTipsDefaults

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ParentHomeScreen(
    repository: AttendanceRepository,
    student: ParentLinkedStudent,
    onOpenLeaveTab: () -> Unit,
    onOpenInfoTab: () -> Unit,
    externalRefreshTick: Int = 0
) {
    var dateStr by remember { mutableStateOf(TimeUtils.todayDateStr()) }
    var refreshTick by remember { mutableIntStateOf(0) }
    var showDatePicker by remember { mutableStateOf(false) }

    var loading by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var attendance by remember { mutableStateOf<List<ParentAttendanceItem>>(emptyList()) }
    var leaveRequest by remember { mutableStateOf<LeaveRequestRecord?>(null) }
    var announcements by remember { mutableStateOf<List<SchoolAnnouncement>>(emptyList()) }

    LaunchedEffect(dateStr, refreshTick, externalRefreshTick) {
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
    val (heroBg, heroFg) = when (primaryLog?.let { AttendanceLabels.normalizeStatusKey(it.status) }) {
        "H" -> JejakColors.OkContainer to JejakColors.OnOkContainer
        "S" -> JejakColors.SickContainer to JejakColors.OnSickContainer
        "I" -> JejakColors.PermitContainer to JejakColors.OnPermitContainer
        "A" -> JejakColors.AbsentContainer to JejakColors.OnAbsentContainer
        else -> JejakColors.PrimaryContainer to JejakColors.OnPrimaryContainer
    }
    val bottomInset = LocalCouiBottomBarInset.current

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 16.dp + bottomInset),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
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
                        .fillMaxHeight(),
                    shape = RoundedCornerShape(24.dp),
                    color = heroBg
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "Hari Ini",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = heroFg
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = primaryLog?.let { AttendanceLabels.labelOf(it.status) } ?: "Menunggu",
                                fontSize = 22.sp,
                                fontWeight = FontWeight.Bold,
                                color = heroFg,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = primaryLog?.let {
                                    "Scan ${TimeUtils.formatWibTime(it.recordedAt)} WIB"
                                } ?: "Belum tercatat",
                                fontSize = 12.sp,
                                style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                                color = heroFg
                            )
                            Text(
                                text = student.schoolName,
                                fontSize = 12.sp,
                                color = heroFg,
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
                            .clip(RoundedCornerShape(24.dp))
                            .clickable { showDatePicker = true },
                        shape = RoundedCornerShape(24.dp),
                        color = JejakColors.SurfaceContainer
                    ) {
                        Row(
                            modifier = Modifier.padding(start = 14.dp, end = 4.dp, top = 8.dp, bottom = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Tanggal",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Medium,
                                    color = JejakColors.OnSurfaceVariant
                                )
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.CalendarMonth,
                                        contentDescription = null,
                                        tint = JejakColors.Primary,
                                        modifier = Modifier.size(14.dp)
                                    )
                                    Text(
                                        text = dateStr,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                                        color = JejakColors.OnSurface,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                            IconButton(
                                onClick = { refreshTick++ },
                                modifier = Modifier.size(44.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Refresh,
                                    contentDescription = "Segarkan",
                                    tint = JejakColors.OnSurfaceVariant,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }
                    }

                    val leaveTuple = leaveRequest?.let { req ->
                        when (req.reviewStatus) {
                            "APPROVED" -> Triple("Disetujui", JejakColors.OnOkContainer, AttendanceLabels.labelOf(req.status))
                            "REJECTED" -> Triple("Ditolak", JejakColors.OnAbsentContainer, AttendanceLabels.labelOf(req.status))
                            else -> Triple("Menunggu", JejakColors.WarningText, AttendanceLabels.labelOf(req.status))
                        }
                    }
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                            .clip(RoundedCornerShape(24.dp))
                            .clickable { onOpenLeaveTab() },
                        shape = RoundedCornerShape(24.dp),
                        color = JejakColors.SurfaceContainer
                    ) {
                        Column(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalArrangement = Arrangement.Center
                        ) {
                            Text(
                                text = leaveTuple?.let { "Izin · ${it.third}" } ?: "Izin / Sakit",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                color = JejakColors.OnSurfaceVariant
                            )
                            Text(
                                text = leaveTuple?.first ?: "Ajukan",
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold,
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

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "CATATAN SESI",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    letterSpacing = 0.4.sp,
                    color = JejakColors.OnSurfaceVariant
                )
                Box(
                    modifier = Modifier
                        .heightIn(min = 44.dp)
                        .clip(CircleShape)
                        .clickable { onOpenLeaveTab() }
                        .padding(horizontal = 10.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "Ajukan Izin",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = JejakColors.OnPrimaryContainer
                    )
                }
            }
        }

        if (loading && attendance.isEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    SkeletonBox(Modifier.fillMaxWidth().height(68.dp), cardListItemShape(0, 2))
                    SkeletonBox(Modifier.fillMaxWidth().height(68.dp), cardListItemShape(1, 2))
                }
            }
        } else if (attendance.isEmpty()) {
            item {
                EmptyState(
                    title = "Belum ada catatan kehadiran",
                    subtitle = "Status muncul otomatis setelah guru melakukan scan atau pencatatan pada tanggal $dateStr.",
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 8.dp)
                )
            }
        } else {
            item {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(24.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        attendance.forEachIndexed { idx, item ->
                            ParentAttendanceCard(item = item, flat = true)
                            if (idx < attendance.lastIndex) {
                                HorizontalDivider(
                                    color = JejakColors.OutlineVariant,
                                    modifier = Modifier.padding(horizontal = 16.dp)
                                )
                            }
                        }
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
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = "INFO TERBARU",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            letterSpacing = 0.4.sp,
                            color = JejakColors.OnSurfaceVariant
                        )
                    }
                    Box(
                        modifier = Modifier
                            .heightIn(min = 44.dp)
                            .clip(CircleShape)
                            .clickable { onOpenInfoTab() }
                            .padding(horizontal = 10.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "Lihat Semua",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = JejakColors.OnPrimaryContainer
                        )
                    }
                }
            }

            items(announcements, key = { it.id }) { info ->
                val (catBg, catFg, catLabel) = announcementCategoryStyle(info.category)
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(24.dp))
                        .clickable { onOpenInfoTab() },
                    shape = RoundedCornerShape(24.dp),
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
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(catBg)
                                    .padding(horizontal = 8.dp, vertical = 2.dp)
                            ) {
                                Text(catLabel, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = catFg)
                            }
                            if (info.isPinned) {
                                Icon(
                                    imageVector = Icons.Rounded.PushPin,
                                    contentDescription = "Disematkan",
                                    tint = JejakColors.WarningText,
                                    modifier = Modifier.size(14.dp)
                                )
                            }
                            Text(
                                text = info.authorName ?: "Admin Sekolah",
                                fontSize = 12.sp,
                                color = JejakColors.OnSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Text(
                            text = info.title,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = JejakColors.OnSurface
                        )
                        Text(
                            text = info.body,
                            fontSize = 12.sp,
                            color = JejakColors.OnSurfaceVariant,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis
                        )
                        if (!info.dueDate.isNullOrBlank()) {
                            Text(
                                text = "Tenggat: ${info.dueDate}",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                                color = JejakColors.WarningText
                            )
                        }
                    }
                }
            }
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
}

@Composable
internal fun ParentAttendanceCard(
    item: ParentAttendanceItem,
    flat: Boolean = false
) {
    val (badgeBg, badgeFg) = when (AttendanceLabels.normalizeStatusKey(item.status)) {
        "H" -> JejakColors.OkContainer to JejakColors.OnOkContainer
        "S" -> JejakColors.SickContainer to JejakColors.OnSickContainer
        "I" -> JejakColors.PermitContainer to JejakColors.OnPermitContainer
        "A" -> JejakColors.AbsentContainer to JejakColors.OnAbsentContainer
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
                .padding(horizontal = 16.dp, vertical = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Text(
                    text = sessionLabel,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = JejakColors.OnSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "${item.teacherName} · ${TimeUtils.formatWibTime(item.recordedAt)} WIB",
                    fontSize = 12.sp,
                    style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                    color = JejakColors.OnSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                if (!item.note.isNullOrBlank()) {
                    Text(
                        text = "Ket: ${item.note}",
                        fontSize = 12.sp,
                        color = JejakColors.OnSurfaceVariant,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            Box(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(badgeBg)
                    .padding(horizontal = 10.dp, vertical = 4.dp)
            ) {
                Text(
                    text = AttendanceLabels.labelOf(item.status),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = badgeFg
                )
            }
        }
    }

    if (flat) {
        rowContent()
    } else {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(20.dp),
            color = JejakColors.SurfaceContainer,
            content = rowContent
        )
    }
}
