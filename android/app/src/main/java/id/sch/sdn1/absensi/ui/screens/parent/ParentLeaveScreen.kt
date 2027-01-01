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
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.ui.text.style.TextOverflow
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
import io.github.suqi8.coui.kmp.basic.EmptyState
import io.github.suqi8.coui.kmp.basic.SegmentButton
import io.github.suqi8.coui.kmp.basic.TopTips
import io.github.suqi8.coui.kmp.basic.TopTipsDefaults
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
    student: ParentLinkedStudent,
    externalRefreshTick: Int = 0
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
    var formError by remember { mutableStateOf<String?>(null) }
    var listError by remember { mutableStateOf<String?>(null) }
    var requests by remember { mutableStateOf<List<LeaveRequestRecord>>(emptyList()) }
    var refreshTick by remember { mutableIntStateOf(0) }

    LaunchedEffect(refreshTick, externalRefreshTick) {
        loading = true
        listError = null
        when (val res = repository.fetchParentLeaveRequests()) {
            is RepoResult.Success -> requests = res.data
            is RepoResult.Error -> listError = res.message
        }
        loading = false
    }

    fun submit() {
        val cleanReason = reason.trim()
        if (cleanReason.length < 5) {
            formError = "Tulis keterangan minimal 5 karakter."
            return
        }
        scope.launch {
            submitting = true
            formError = null
            notice = null
            when (val res = repository.submitParentLeaveRequest(requestDate, status, cleanReason)) {
                is RepoResult.Success -> {
                    reason = ""
                    notice = res.data.message.ifBlank { "Pengajuan izin berhasil dikirim ke Wali Kelas." }
                    refreshTick++
                }
                is RepoResult.Error -> formError = res.message
            }
            submitting = false
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 16.dp + bottomInset),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text(
                text = "AJUKAN SAKIT / IZIN · ${student.className.uppercase()}",
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                letterSpacing = 0.4.sp,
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
                    SegmentButton(
                        items = listOf("Sakit", "Izin"),
                        selectedIndex = if (status == "S") 0 else 1,
                        onSelectedIndexChange = { idx ->
                            val next = if (idx == 0) "S" else "I"
                            if (status != next) {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                            }
                            status = next
                        },
                        responsiveWidthEnabled = false,
                        modifier = Modifier.fillMaxWidth()
                    )

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .border(1.dp, JejakColors.OutlineStrong, RoundedCornerShape(14.dp))
                            .background(JejakColors.Surface)
                            .clickable { showDatePicker = true }
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = "Tanggal tidak masuk",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                color = JejakColors.OnSurfaceVariant
                            )
                            Text(
                                text = formatReadableDate(requestDate),
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold,
                                style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                                color = JejakColors.OnSurface
                            )
                        }
                        Icon(
                            imageVector = Icons.Rounded.CalendarMonth,
                            contentDescription = "Pilih tanggal",
                            tint = JejakColors.Primary,
                            modifier = Modifier.size(20.dp)
                        )
                    }

                    OutlinedTextField(
                        value = reason,
                        onValueChange = {
                            if (it.length <= 300) {
                                reason = it
                                formError = null
                            }
                        },
                        label = { Text("Alasan / keterangan") },
                        placeholder = { Text("Contoh: demam sejak semalam, istirahat di rumah.") },
                        isError = !formError.isNullOrBlank(),
                        supportingText = {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    text = "Minimal 5 karakter",
                                    fontSize = 12.sp,
                                    color = JejakColors.OnSurfaceVariant
                                )
                                Text(
                                    text = "${reason.length} / 300",
                                    fontSize = 12.sp,
                                    style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                                    color = JejakColors.OnSurfaceVariant
                                )
                            }
                        },
                        modifier = Modifier.fillMaxWidth(),
                        minLines = 3,
                        maxLines = 5,
                        shape = RoundedCornerShape(14.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = JejakColors.Surface,
                            unfocusedContainerColor = JejakColors.Surface,
                            focusedBorderColor = JejakColors.Primary,
                            unfocusedBorderColor = JejakColors.OutlineStrong
                        )
                    )

                    if (!notice.isNullOrBlank()) {
                        TopTips(
                            text = notice.orEmpty(),
                            visible = true,
                            onClose = { notice = null },
                            colors = TopTipsDefaults.topTipsColors(
                                containerColor = JejakColors.OkContainer,
                                titleColor = JejakColors.OnOkContainer,
                                contentColor = JejakColors.OnOkContainer,
                                closeIconColor = JejakColors.OnOkContainer
                            )
                        )
                    }

                    if (!formError.isNullOrBlank()) {
                        TopTips(
                            text = formError.orEmpty(),
                            visible = true,
                            onClose = { formError = null },
                            colors = TopTipsDefaults.topTipsColors(
                                containerColor = JejakColors.ErrorContainer,
                                titleColor = JejakColors.OnErrorContainer,
                                contentColor = JejakColors.OnErrorContainer,
                                closeIconColor = JejakColors.OnErrorContainer
                            )
                        )
                    }

                    Button(
                        onClick = { submit() },
                        enabled = !submitting,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp),
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = JejakColors.Primary,
                            contentColor = JejakColors.OnPrimary
                        )
                    ) {
                        if (submitting) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(18.dp),
                                strokeWidth = 2.dp,
                                color = JejakColors.OnPrimary
                            )
                        } else {
                            Icon(Icons.AutoMirrored.Rounded.Send, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Kirim ke Wali Kelas", fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
        }

        item {
            Text(
                text = "RIWAYAT PENGAJUAN",
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                letterSpacing = 0.4.sp,
                color = JejakColors.OnSurfaceVariant,
                modifier = Modifier.padding(start = 2.dp, top = 4.dp)
            )
        }

        if (!listError.isNullOrBlank()) {
            item {
                TopTips(
                    text = listError.orEmpty(),
                    visible = true,
                    onClose = { listError = null },
                    colors = TopTipsDefaults.topTipsColors(
                        containerColor = JejakColors.ErrorContainer,
                        titleColor = JejakColors.OnErrorContainer,
                        contentColor = JejakColors.OnErrorContainer,
                        closeIconColor = JejakColors.OnErrorContainer
                    )
                )
            }
        }

        if (loading && requests.isEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    SkeletonBox(Modifier.fillMaxWidth().height(74.dp), RoundedCornerShape(24.dp))
                    SkeletonBox(Modifier.fillMaxWidth().height(74.dp), RoundedCornerShape(24.dp))
                }
            }
        } else if (requests.isEmpty()) {
            item {
                EmptyState(
                    title = "Belum ada riwayat",
                    subtitle = "Status persetujuan wali kelas akan tampil di sini.",
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 8.dp),
                    illustration = {
                        Icon(
                            imageVector = Icons.Rounded.CalendarMonth,
                            contentDescription = null,
                            tint = JejakColors.OnSurfaceVariant,
                            modifier = Modifier.size(36.dp)
                        )
                    }
                )
            }
        } else {
            items(requests, key = { it.id }) { req ->
                val (bg, fg, statusText) = when (req.reviewStatus) {
                    "APPROVED" -> Triple(JejakColors.OkContainer, JejakColors.OnOkContainer, "Disetujui")
                    "REJECTED" -> Triple(JejakColors.AbsentContainer, JejakColors.OnAbsentContainer, "Ditolak")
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
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "${formatReadableDate(req.requestDate)} · ${AttendanceLabels.labelOf(req.status)}",
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold,
                                style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                                color = JejakColors.OnSurface,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f)
                            )
                            Box(
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .background(bg)
                                    .padding(horizontal = 10.dp, vertical = 4.dp)
                            ) {
                                Text(statusText, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = fg)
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

    CouiDatePickerDialog(
        show = showDatePicker,
        initialDateIso = requestDate,
        onDismiss = { showDatePicker = false },
        onConfirm = { picked ->
            requestDate = picked
            showDatePicker = false
        }
    )
}
