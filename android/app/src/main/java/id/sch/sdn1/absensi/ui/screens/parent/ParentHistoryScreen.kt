package id.sch.sdn1.absensi.ui.screens.parent

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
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
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.sch.sdn1.absensi.data.model.ParentAttendanceItem
import id.sch.sdn1.absensi.data.model.ParentLinkedStudent
import id.sch.sdn1.absensi.data.model.ParentMonthlySummary
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.util.AttendanceLabels
import id.sch.sdn1.absensi.util.TimeUtils

@Composable
fun ParentHistoryScreen(
    repository: AttendanceRepository,
    student: ParentLinkedStudent
) {
    var month by remember { mutableIntStateOf(TimeUtils.currentMonth()) }
    var year by remember { mutableIntStateOf(TimeUtils.currentYear()) }
    var statusFilter by remember { mutableStateOf("ALL") }

    var loading by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var summary by remember { mutableStateOf(ParentMonthlySummary()) }
    var items by remember { mutableStateOf<List<ParentAttendanceItem>>(emptyList()) }

    LaunchedEffect(month, year) {
        val cached = repository.getCachedParentHistory(month, year)
        if (cached != null) {
            summary = cached.summary
            items = cached.items
            loading = false
        } else {
            loading = true
        }
        when (val res = repository.fetchParentHistory(month, year)) {
            is RepoResult.Success -> {
                errorMsg = null
                summary = res.data.summary
                items = res.data.items
            }
            is RepoResult.Error -> {
                if (cached == null) errorMsg = res.message
            }
        }
        loading = false
    }

    val filteredItems = remember(items, statusFilter) {
        if (statusFilter == "ALL") items
        else items.filter { AttendanceLabels.normalizeStatusKey(it.status) == statusFilter }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Month switcher
        item {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(18.dp)),
                shape = RoundedCornerShape(18.dp),
                color = JejakColors.SurfaceContainer
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 8.dp, vertical = 6.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(onClick = {
                        if (month == 1) {
                            month = 12
                            year -= 1
                        } else {
                            month -= 1
                        }
                    }) {
                        Icon(Icons.AutoMirrored.Rounded.KeyboardArrowLeft, contentDescription = "Bulan lalu")
                    }
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(
                            text = "${TimeUtils.MONTHS_ID.getOrElse(month - 1) { "Bulan $month" }} $year",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                        Text(
                            text = "Rekap ${student.fullName}",
                            fontSize = 11.sp,
                            color = JejakColors.OnSurfaceVariant
                        )
                    }
                    IconButton(onClick = {
                        if (month == 12) {
                            month = 1
                            year += 1
                        } else {
                            month += 1
                        }
                    }) {
                        Icon(Icons.AutoMirrored.Rounded.KeyboardArrowRight, contentDescription = "Bulan berikutnya")
                    }
                }
            }
        }

        // Percentage ring + summary counts
        item {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(20.dp)),
                shape = RoundedCornerShape(20.dp),
                color = JejakColors.SurfaceContainer
            ) {
                Row(
                    modifier = Modifier.padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    Box(
                        modifier = Modifier.size(86.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        val sweep = (summary.presentPercentage / 100f).coerceIn(0f, 1f) * 360f
                        Canvas(modifier = Modifier.fillMaxSize()) {
                            drawArc(
                                color = Color(0xFFE5E7EB),
                                startAngle = 0f,
                                sweepAngle = 360f,
                                useCenter = false,
                                style = Stroke(width = 10.dp.toPx(), cap = StrokeCap.Round)
                            )
                            drawArc(
                                color = JejakColors.Primary,
                                startAngle = -90f,
                                sweepAngle = sweep,
                                useCenter = false,
                                style = Stroke(width = 10.dp.toPx(), cap = StrokeCap.Round)
                            )
                        }
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text(
                                text = "${summary.presentPercentage}%",
                                fontSize = 18.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = JejakColors.Primary
                            )
                            Text(
                                text = "Hadir",
                                fontSize = 10.sp,
                                color = JejakColors.OnSurfaceVariant
                            )
                        }
                    }

                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            SummaryPill("Hadir", summary.hadirCount, JejakColors.OkContainer, JejakColors.Ok, Modifier.weight(1f))
                            SummaryPill("Sakit", summary.sakitCount, JejakColors.SickContainer, JejakColors.Sick, Modifier.weight(1f))
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            SummaryPill("Izin", summary.izinCount, JejakColors.PermitContainer, JejakColors.Permit, Modifier.weight(1f))
                            SummaryPill("Alpa", summary.alpaCount, JejakColors.AbsentContainer, JejakColors.Absent, Modifier.weight(1f))
                        }
                    }
                }
            }
        }

        // Status filter chips
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                listOf(
                    "ALL" to "Semua",
                    "H" to "Hadir",
                    "S" to "Sakit",
                    "I" to "Izin",
                    "A" to "Alpa"
                ).forEach { (code, label) ->
                    FilterChip(
                        selected = statusFilter == code,
                        onClick = { statusFilter = code },
                        label = { Text(label, fontSize = 11.sp, fontWeight = FontWeight.SemiBold) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = JejakColors.PrimaryContainer,
                            selectedLabelColor = JejakColors.Primary
                        )
                    )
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
                    Text(errorMsg!!, fontSize = 12.sp, color = JejakColors.OnErrorContainer)
                }
            }
        }

        if (loading && items.isEmpty()) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 24.dp),
                    contentAlignment = Alignment.Center
                ) {
                    CircularProgressIndicator(color = JejakColors.Primary)
                }
            }
        } else if (filteredItems.isEmpty()) {
            item {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp)),
                    shape = RoundedCornerShape(16.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Text(
                        text = "Belum ada riwayat absensi untuk filter ini pada bulan terpilih.",
                        fontSize = 12.5.sp,
                        color = JejakColors.OnSurfaceVariant,
                        modifier = Modifier.padding(18.dp)
                    )
                }
            }
        } else {
            items(filteredItems, key = { it.id }) { item ->
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        text = item.sessionDate,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = JejakColors.OnSurfaceVariant,
                        modifier = Modifier.padding(start = 4.dp)
                    )
                    ParentAttendanceCard(item = item)
                }
            }
        }
    }
}

@Composable
private fun SummaryPill(
    label: String,
    count: Int,
    bg: Color,
    fg: Color,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(bg)
            .padding(horizontal = 10.dp, vertical = 7.dp)
    ) {
        Text(
            text = "$count",
            fontSize = 15.sp,
            fontWeight = FontWeight.ExtraBold,
            color = fg
        )
        Text(
            text = label,
            fontSize = 10.5.sp,
            fontWeight = FontWeight.SemiBold,
            color = fg.copy(alpha = 0.85f)
        )
    }
}
