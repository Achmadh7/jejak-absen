package id.sch.sdn1.absensi.ui.screens.parent

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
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
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.sch.sdn1.absensi.data.model.LeaveRequestRecord
import id.sch.sdn1.absensi.data.model.ParentLinkedStudent
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.ui.components.SkeletonBox
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.util.AttendanceLabels
import id.sch.sdn1.absensi.util.TimeUtils
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ParentLeaveScreen(
    repository: AttendanceRepository,
    student: ParentLinkedStudent
) {
    val scope = rememberCoroutineScope()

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
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(20.dp)),
                shape = RoundedCornerShape(20.dp),
                color = JejakColors.SurfaceContainer
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(
                        text = "Ajukan Sakit / Izin",
                        fontSize = 16.sp,
                        fontWeight = FontWeight.ExtraBold
                    )
                    Text(
                        text = "Pengajuan untuk ${student.fullName} akan diteruskan langsung ke Wali Kelas ${student.className}.",
                        fontSize = 12.sp,
                        color = JejakColors.OnSurfaceVariant
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        listOf("S" to "Sakit", "I" to "Izin").forEach { (code, label) ->
                            val selected = status == code
                            val selBg = if (code == "S") JejakColors.SickContainer else JejakColors.PermitContainer
                            val selFg = if (code == "S") JejakColors.Sick else JejakColors.Permit
                            val selBorder = if (code == "S") Color(0xFFBAE6FD) else Color(0xFFDDD6FE)
                            Surface(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(42.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .border(
                                        1.dp,
                                        if (selected) selBorder else JejakColors.OutlineVariant,
                                        RoundedCornerShape(12.dp)
                                    )
                                    .clickable { status = code },
                                shape = RoundedCornerShape(12.dp),
                                color = if (selected) selBg else JejakColors.Surface
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Text(
                                        text = label,
                                        fontSize = 12.5.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (selected) selFg else JejakColors.OnSurfaceVariant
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
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.CalendarMonth,
                            contentDescription = null,
                            tint = JejakColors.Primary,
                            modifier = Modifier.size(18.dp)
                        )
                        Column {
                            Text("Tanggal Tidak Masuk", fontSize = 10.5.sp, color = JejakColors.OnSurfaceVariant)
                            Text(requestDate, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                        }
                    }

                    OutlinedTextField(
                        value = reason,
                        onValueChange = { if (it.length <= 300) reason = it },
                        label = { Text("Alasan / Keterangan") },
                        placeholder = { Text("Contoh: Demam sejak semalam, istirahat di rumah.") },
                        modifier = Modifier.fillMaxWidth(),
                        minLines = 2,
                        maxLines = 4,
                        shape = RoundedCornerShape(14.dp)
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
                            Icon(Icons.Rounded.Send, contentDescription = null, modifier = Modifier.size(17.dp))
                            Text("  Kirim Pengajuan", fontSize = 13.5.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }

        item {
            Text(
                text = "Riwayat Pengajuan",
                fontSize = 15.sp,
                fontWeight = FontWeight.ExtraBold,
                modifier = Modifier.padding(top = 4.dp)
            )
        }

        if (loading && requests.isEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    SkeletonBox(Modifier.fillMaxWidth().height(74.dp), RoundedCornerShape(16.dp))
                    SkeletonBox(Modifier.fillMaxWidth().height(74.dp), RoundedCornerShape(16.dp))
                }
            }
        } else if (requests.isEmpty()) {
            item {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp)),
                    shape = RoundedCornerShape(16.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Text(
                        text = "Belum ada pengajuan sakit/izin yang pernah dikirim.",
                        fontSize = 12.5.sp,
                        color = JejakColors.OnSurfaceVariant,
                        modifier = Modifier.padding(18.dp)
                    )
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
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp)),
                    shape = RoundedCornerShape(16.dp),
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
                                text = "${req.requestDate} · ${AttendanceLabels.labelOf(req.status)}",
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold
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
                            color = JejakColors.OnSurface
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
        val pickerState = rememberDatePickerState()
        DatePickerDialog(
            onDismissRequest = { showDatePicker = false },
            confirmButton = {
                TextButton(
                    onClick = {
                        pickerState.selectedDateMillis?.let { millis ->
                            requestDate = Instant.ofEpochMilli(millis)
                                .atZone(ZoneId.of("Asia/Jakarta"))
                                .toLocalDate()
                                .format(DateTimeFormatter.ISO_LOCAL_DATE)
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
