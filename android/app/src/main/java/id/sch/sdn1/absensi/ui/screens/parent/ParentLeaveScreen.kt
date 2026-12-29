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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.EventNote
import androidx.compose.material.icons.rounded.MedicalServices
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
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
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.sch.sdn1.absensi.data.model.LeaveRequestRecord
import id.sch.sdn1.absensi.data.model.ParentLinkedStudent
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.ui.components.CouiDatePickerDialog
import id.sch.sdn1.absensi.ui.components.SkeletonBox
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.ui.theme.LocalCouiBottomBarInset
import id.sch.sdn1.absensi.util.AttendanceLabels
import id.sch.sdn1.absensi.util.TimeUtils
import kotlinx.coroutines.launch
import java.time.LocalDate

private val DAY_FULL_ID = listOf("Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu")
private val MONTH_SHORT_ID = listOf("Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des")

private fun formatReadableDate(iso: String): String = runCatching {
    val d = LocalDate.parse(iso)
    "${DAY_FULL_ID[d.dayOfWeek.value - 1]}, ${d.dayOfMonth} ${MONTH_SHORT_ID[d.monthValue - 1]} ${d.year}"
}.getOrDefault(iso)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ParentLeaveScreen(
    repository: AttendanceRepository,
    student: ParentLinkedStudent
) {
    val scope = rememberCoroutineScope()
    val haptic = LocalHapticFeedback.current
    val bottomInset = LocalCouiBottomBarInset.current

    var requestDate by remember { mutableStateOf(TimeUtils.todayDateStr()) }
    var status by remember { mutableStateOf("S") }
    var reason by remember { mutableStateOf("") }
    var showDatePicker by remember { mutableStateOf(false) }

    var submitting by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(false) }
    var notice by remember { mutableStateOf<String?>(null) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var requests by remember { mutableStateOf<List<LeaveRequestRecord>>(emptyList()) }
    var refreshTick by remember { mutableIntStateOf(0) }

    LaunchedEffect(refreshTick) {
        loading = true
        when (val res = repository.fetchParentLeaveRequests()) {
            is RepoResult.Success -> requests = res.data
            is RepoResult.Error -> errorMsg = res.message
        }
        loading = false
    }

    fun submit() {
        val cleanReason = reason.trim()
        if (cleanReason.length < 5) {
            errorMsg = "Tulis keterangan minimal 5 karakter."
            return
        }
        scope.launch {
            submitting = true
            errorMsg = null
            notice = null
            when (val res = repository.submitParentLeaveRequest(requestDate, status, cleanReason)) {
                is RepoResult.Success -> {
                    reason = ""
                    notice = res.data.message.ifBlank { "Pengajuan izin berhasil dikirim ke Wali Kelas." }
                    refreshTick++
                }
                is RepoResult.Error -> errorMsg = res.message
            }
            submitting = false
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 16.dp + bottomInset),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text(
                text = "AJUKAN SAKIT / IZIN · ${student.className.uppercase()}",
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.5.sp,
                color = JejakColors.OnSurfaceVariant,
                modifier = Modifier.padding(start = 2.dp)
            )
        }

        item {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(24.dp),
                color = JejakColors.SurfaceContainer
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(CircleShape)
                            .background(JejakColors.SegmentedTrack)
                            .padding(4.dp),
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        listOf(
                            Triple("S", "Sakit", Icons.Rounded.MedicalServices),
                            Triple("I", "Izin", Icons.Rounded.EventNote)
                        ).forEach { (code, label, icon) ->
                            val selected = status == code
                            val activeColor = if (code == "S") JejakColors.Sick else JejakColors.Permit
                            Surface(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(38.dp)
                                    .clip(CircleShape)
                                    .clickable {
                                        if (status != code) {
                                            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                        }
                                        status = code
                                    },
                                shape = CircleShape,
                                color = if (selected) JejakColors.SurfaceContainer else Color.Transparent,
                                shadowElevation = if (selected) 1.dp else 0.dp
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.Center
                                ) {
                                    Icon(
                                        imageVector = icon,
                                        contentDescription = null,
                                        tint = if (selected) activeColor else JejakColors.OnSurfaceVariantStrong,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = label,
                                        fontSize = 12.5.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (selected) activeColor else JejakColors.OnSurfaceVariantStrong
                                    )
                                }
                            }
                        }
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(14.dp))
                            .background(JejakColors.Surface)
                            .clickable { showDatePicker = true }
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = "Tanggal tidak masuk",
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = JejakColors.OnSurfaceVariant
                            )
                            Text(
                                text = formatReadableDate(requestDate),
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                                color = JejakColors.OnSurface
                            )
                        }
                        Icon(
                            imageVector = Icons.Rounded.CalendarMonth,
                            contentDescription = "Pilih tanggal",
                            tint = JejakColors.Primary,
                            modifier = Modifier.size(19.dp)
                        )
                    }

                    OutlinedTextField(
                        value = reason,
                        onValueChange = { if (it.length <= 300) reason = it },
                        label = { Text("Alasan / keterangan") },
                        placeholder = { Text("Contoh: demam sejak semalam, istirahat di rumah.") },
                        modifier = Modifier.fillMaxWidth(),
                        minLines = 3,
                        maxLines = 5,
                        shape = RoundedCornerShape(14.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = JejakColors.Primary,
                            unfocusedBorderColor = JejakColors.OutlineStrong
                        )
                    )

                    if (!notice.isNullOrBlank()) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(JejakColors.OkContainer)
                                .padding(10.dp)
                        ) {
                            Text(notice!!, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = JejakColors.Ok)
                        }
                    }

                    if (!errorMsg.isNullOrBlank()) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(JejakColors.ErrorContainer)
                                .padding(10.dp)
                        ) {
                            Text(errorMsg!!, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = JejakColors.OnErrorContainer)
                        }
                    }

                    Button(
                        onClick = { submit() },
                        enabled = !submitting,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp),
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary)
                    ) {
                        if (submitting) {
                            CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp, color = Color.White)
                        } else {
                            Icon(Icons.Rounded.Send, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Kirim ke Wali Kelas", fontSize = 13.5.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }

        item {
            Text(
                text = "RIWAYAT PENGAJUAN",
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.5.sp,
                color = JejakColors.OnSurfaceVariant,
                modifier = Modifier.padding(start = 2.dp, top = 4.dp)
            )
        }

        if (loading && requests.isEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    SkeletonBox(Modifier.fillMaxWidth().height(74.dp), RoundedCornerShape(24.dp))
                    SkeletonBox(Modifier.fillMaxWidth().height(74.dp), RoundedCornerShape(24.dp))
                }
            }
        } else if (requests.isEmpty()) {
            item {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(24.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 22.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(JejakColors.Surface),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.CalendarMonth,
                                contentDescription = null,
                                tint = JejakColors.OnSurfaceVariant,
                                modifier = Modifier.size(19.dp)
                            )
                        }
                        Text(
                            text = "Belum ada riwayat",
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = JejakColors.OnSurfaceVariantStrong
                        )
                        Text(
                            text = "Status persetujuan wali kelas akan tampil di sini.",
                            fontSize = 11.5.sp,
                            color = JejakColors.OnSurfaceVariant,
                            textAlign = TextAlign.Center
                        )
                    }
                }
            }
        } else {
            items(requests, key = { it.id }) { req ->
                val (bg, fg, statusText) = when (req.reviewStatus) {
                    "APPROVED" -> Triple(JejakColors.OkContainer, JejakColors.Ok, "Disetujui")
                    "REJECTED" -> Triple(JejakColors.AbsentContainer, JejakColors.Absent, "Ditolak")
                    else -> Triple(JejakColors.WarningBg, JejakColors.WarningText, "Menunggu")
                }

                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(24.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "${formatReadableDate(req.requestDate)} · ${AttendanceLabels.labelOf(req.status)}",
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = JejakColors.OnSurface
                            )
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(bg)
                                    .padding(horizontal = 8.dp, vertical = 3.dp)
                            ) {
                                Text(statusText, fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = fg)
                            }
                        }
                        Text(
                            text = req.reason,
                            fontSize = 12.sp,
                            color = JejakColors.OnSurfaceVariantStrong
                        )
                        if (req.reviewNote.isNotBlank()) {
                            Text(
                                text = "Catatan guru: ${req.reviewNote}",
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = JejakColors.OnSurfaceVariant
                            )
                        }
                    }
                }
            }
        }
    }

    if (showDatePicker) {
        CouiDatePickerDialog(
            initialDateIso = requestDate,
            onDismiss = { showDatePicker = false },
            onConfirm = { picked ->
                requestDate = picked
                showDatePicker = false
            }
        )
    }
}
