package id.sch.sdn1.absensi.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import id.sch.sdn1.absensi.data.model.AttendanceLog
import id.sch.sdn1.absensi.data.model.StudentRecord
import id.sch.sdn1.absensi.data.model.TeacherClass
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.ExportType
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.ui.components.HistorySkeleton
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.util.AttendanceLabels
import id.sch.sdn1.absensi.util.ExportFileHelper
import id.sch.sdn1.absensi.util.TimeUtils
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.io.File

data class StudentMonthlyRecap(
    val student: StudentRecord,
    val h: Int,
    val s: Int,
    val i: Int,
    val a: Int
)

@Composable
fun HistoryScreen(
    repository: AttendanceRepository,
    selectedClass: TeacherClass?
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var month by remember { mutableIntStateOf(TimeUtils.currentMonth()) }
    var year by remember { mutableIntStateOf(TimeUtils.currentYear()) }
    var students by remember { mutableStateOf<List<StudentRecord>>(emptyList()) }
    var historicalStudents by remember { mutableStateOf<List<StudentRecord>>(emptyList()) }
    var logs by remember { mutableStateOf<List<AttendanceLog>>(emptyList()) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var exporting by remember { mutableStateOf(false) }
    var refreshTick by remember { mutableIntStateOf(0) }

    val classId = selectedClass?.id.orEmpty()
    var loading by remember { mutableStateOf(false) }
    var hasLoaded by remember(classId, month, year) { mutableStateOf(false) }

    LaunchedEffect(classId, month, year, refreshTick) {
        if (classId.isEmpty()) return@LaunchedEffect
        val cached = repository.getCachedHistory(classId, month, year)
        if (cached != null) {
            students = cached.students
            historicalStudents = cached.historicalStudents
            logs = cached.logs
            loading = false
            hasLoaded = true
        } else {
            loading = true
        }
        when (val res = repository.fetchHistory(classId, month, year)) {
            is RepoResult.Success -> {
                errorMsg = null
                students = res.data.students
                historicalStudents = res.data.historicalStudents
                logs = res.data.logs
            }
            is RepoResult.Error -> {
                errorMsg = res.message
            }
        }
        loading = false
        hasLoaded = true
    }

    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
        if (classId.isNotEmpty()) refreshTick++
    }

    LaunchedEffect(classId) {
        if (classId.isEmpty()) return@LaunchedEffect
        while (true) {
            delay(25_000L)
            refreshTick++
        }
    }

    val studentMap = remember(students, historicalStudents) {
        val map = LinkedHashMap<String, StudentRecord>()
        students.forEach { map[it.id] = it }
        historicalStudents.forEach { if (!map.containsKey(it.id)) map[it.id] = it }
        map
    }

    val recapRows = remember(students, historicalStudents, logs) {
        val combined = ArrayList<StudentRecord>(students.size + historicalStudents.size)
        val seen = HashSet<String>()
        students.forEach {
            if (seen.add(it.id)) combined.add(it)
        }
        historicalStudents.forEach {
            if (seen.add(it.id)) combined.add(it)
        }
        combined.map { stu ->
            var h = 0; var s = 0; var i = 0; var a = 0
            logs.filter { it.studentId == stu.id }.forEach { log ->
                when (AttendanceLabels.normalizeStatusKey(log.status)) {
                    "H" -> h++
                    "S" -> s++
                    "I" -> i++
                    "A" -> a++
                }
            }
            StudentMonthlyRecap(stu, h, s, i, a)
        }
    }

    fun triggerExport(type: ExportType) {
        if (classId.isEmpty() || exporting) return
        scope.launch {
            exporting = true
            errorMsg = null
            val outDir = File(context.cacheDir, "exports")
            when (val res = repository.downloadExportFile(type, classId, month, year, outDir)) {
                is RepoResult.Success -> {
                    val mime = if (type == ExportType.EXCEL) {
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    } else {
                        "application/pdf"
                    }
                    ExportFileHelper.openOrShareFile(context, res.data, mime)
                }
                is RepoResult.Error -> errorMsg = res.message
            }
            exporting = false
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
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
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(
                        text = "REKAP & LAPORAN",
                        fontSize = 10.5.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.sp,
                        color = JejakColors.Primary
                    )
                    Text(
                        text = "Rekap Bulanan & Ekspor",
                        fontSize = 20.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = JejakColors.OnSurface
                    )
                    Text(
                        text = "Unduh laporan bulanan dalam format Excel 3 sheet (.xlsx) atau PDF (.pdf).",
                        fontSize = 12.sp,
                        color = JejakColors.OnSurfaceVariant
                    )

                    // Month + Year + Refresh controls
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        var monthMenu by remember { mutableStateOf(false) }
                        Box {
                            OutlinedButton(
                                onClick = { monthMenu = true },
                                shape = CircleShape,
                                modifier = Modifier.height(38.dp)
                            ) {
                                Text(
                                    text = TimeUtils.MONTHS_ID.getOrElse(month - 1) { "Bulan $month" },
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                            DropdownMenu(
                                expanded = monthMenu,
                                onDismissRequest = { monthMenu = false }
                            ) {
                                TimeUtils.MONTHS_ID.forEachIndexed { idx, name ->
                                    DropdownMenuItem(
                                        text = { Text(name) },
                                        onClick = {
                                            month = idx + 1
                                            monthMenu = false
                                        }
                                    )
                                }
                            }
                        }

                        var yearMenu by remember { mutableStateOf(false) }
                        Box {
                            OutlinedButton(
                                onClick = { yearMenu = true },
                                shape = CircleShape,
                                modifier = Modifier.height(38.dp)
                            ) {
                                Text("$year", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                            }
                            DropdownMenu(
                                expanded = yearMenu,
                                onDismissRequest = { yearMenu = false }
                            ) {
                                (2024..2030).forEach { y ->
                                    DropdownMenuItem(
                                        text = { Text("$y") },
                                        onClick = {
                                            year = y
                                            yearMenu = false
                                        }
                                    )
                                }
                            }
                        }

                        Spacer(modifier = Modifier.weight(1f))

                        IconButton(
                            onClick = { refreshTick++ },
                            modifier = Modifier
                                .size(38.dp)
                                .border(1.dp, JejakColors.OutlineVariant, CircleShape)
                        ) {
                            Icon(Icons.Rounded.Refresh, contentDescription = "Segarkan")
                        }
                    }

                    // Grouped Pill Export Bar (Excel + PDF)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(CircleShape)
                            .border(1.dp, JejakColors.OutlineVariant, CircleShape)
                            .background(JejakColors.Surface)
                            .padding(4.dp),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Button(
                            onClick = { triggerExport(ExportType.EXCEL) },
                            enabled = classId.isNotEmpty() && !exporting,
                            shape = CircleShape,
                            colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary),
                            modifier = Modifier
                                .weight(1f)
                                .height(38.dp),
                            contentPadding = PaddingValues(horizontal = 10.dp)
                        ) {
                            Icon(Icons.Rounded.Download, contentDescription = null, modifier = Modifier.size(15.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Excel (.xlsx)", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                        OutlinedButton(
                            onClick = { triggerExport(ExportType.PDF) },
                            enabled = classId.isNotEmpty() && !exporting,
                            shape = CircleShape,
                            modifier = Modifier
                                .weight(1f)
                                .height(38.dp),
                            contentPadding = PaddingValues(horizontal = 10.dp)
                        ) {
                            Icon(
                                Icons.Rounded.Description,
                                contentDescription = null,
                                tint = JejakColors.Primary,
                                modifier = Modifier.size(15.dp)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("PDF (.pdf)", fontSize = 12.sp, fontWeight = FontWeight.Bold)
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

        if ((loading || !hasLoaded) && students.isEmpty() && logs.isEmpty() && classId.isNotEmpty()) {
            item {
                HistorySkeleton()
            }
        } else {
        item {
            Text(
                text = "Ringkasan ${TimeUtils.MONTHS_ID.getOrElse(month - 1) { "" }} $year (${recapRows.size} siswa)",
                fontSize = 15.sp,
                fontWeight = FontWeight.Bold,
                color = JejakColors.OnSurface
            )
        }

        if (recapRows.isEmpty()) {
            item {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp)),
                    shape = RoundedCornerShape(16.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Text(
                        text = "Belum ada siswa pada kelas ini.",
                        fontSize = 12.5.sp,
                        color = JejakColors.OnSurfaceVariant,
                        modifier = Modifier.padding(16.dp)
                    )
                }
            }
        } else {
            items(recapRows, key = { "recap_${it.student.id}" }) { row ->
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(14.dp)),
                    shape = RoundedCornerShape(14.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Text(
                                    text = row.student.fullName,
                                    fontSize = 13.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = JejakColors.OnSurface
                                )
                                if (!row.student.mutationTag.isNullOrBlank()) {
                                    StatusPillBadge(
                                        row.student.mutationTag,
                                        JejakColors.WarningBg,
                                        JejakColors.WarningText
                                    )
                                }
                            }
                            Text(
                                text = "NIS ${row.student.nis}",
                                fontSize = 11.sp,
                                color = JejakColors.OnSurfaceVariant
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            CountPill("H ${row.h}", JejakColors.Ok)
                            CountPill("S ${row.s}", JejakColors.Sick)
                            CountPill("I ${row.i}", JejakColors.Permit)
                            CountPill("A ${row.a}", JejakColors.Absent)
                        }
                    }
                }
            }
        }

        item {
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = "Log Harian (${logs.size} entri)",
                fontSize = 15.sp,
                fontWeight = FontWeight.Bold,
                color = JejakColors.OnSurface
            )
        }

        items(logs, key = { "hist_${it.id}" }) { log ->
            val stu = studentMap[log.studentId]
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(14.dp)),
                shape = RoundedCornerShape(14.dp),
                color = JejakColors.SurfaceContainer
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Text(
                                text = stu?.fullName ?: "Siswa Mutasi",
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = JejakColors.OnSurface
                            )
                            if (!stu?.mutationTag.isNullOrBlank()) {
                                StatusPillBadge(
                                    stu.mutationTag,
                                    JejakColors.WarningBg,
                                    JejakColors.WarningText
                                )
                            }
                        }
                        Text(
                            text = "${log.sessionDate.orEmpty()} · ${
                                if (log.inputMethod == "BARCODE_SCAN") "Scan Barcode" else "Input Manual"
                            }${if (!log.note.isNullOrBlank()) " · Ket: ${log.note}" else ""}",
                            fontSize = 11.sp,
                            color = JejakColors.OnSurfaceVariant
                        )
                    }
                    AttendanceStatusBadge(log.status)
                }
            }
        }
        }
    }
}

@Composable
private fun CountPill(label: String, color: Color) {
    Box(
        modifier = Modifier
            .clip(CircleShape)
            .background(color.copy(alpha = 0.12f))
            .padding(horizontal = 7.dp, vertical = 3.dp)
    ) {
        Text(
            text = label,
            fontSize = 10.5.sp,
            fontWeight = FontWeight.Bold,
            color = color
        )
    }
}
