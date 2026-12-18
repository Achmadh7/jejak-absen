package id.sch.sdn1.absensi.ui.screens

import androidx.compose.foundation.Image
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
import androidx.compose.material.icons.automirrored.rounded.Chat
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Class
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Print
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import id.sch.sdn1.absensi.data.model.CreateStudentRequest
import id.sch.sdn1.absensi.data.model.StudentRecord
import id.sch.sdn1.absensi.data.model.TeacherClass
import id.sch.sdn1.absensi.data.model.TeacherProfile
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.ui.components.StudentsSkeleton
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.util.BarcodeGenerator
import id.sch.sdn1.absensi.util.CardPrintHelper
import id.sch.sdn1.absensi.util.WhatsAppHelper
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
fun StudentsScreen(
    repository: AttendanceRepository,
    teacher: TeacherProfile,
    classes: List<TeacherClass>,
    selectedClass: TeacherClass?,
    onClassesChanged: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var search by remember { mutableStateOf("") }
    var students by remember { mutableStateOf<List<StudentRecord>>(emptyList()) }
    var statusMsg by remember { mutableStateOf<String?>(null) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    var addStudentOpen by remember { mutableStateOf(false) }
    var addClassOpen by remember { mutableStateOf(false) }
    var confirmDeactivate by remember { mutableStateOf<StudentRecord?>(null) }
    var refreshTick by remember { mutableIntStateOf(0) }

    val classId = selectedClass?.id.orEmpty()
    var loading by remember { mutableStateOf(false) }
    var hasLoaded by remember(classId) { mutableStateOf(false) }
    val writableHomeroom = remember(selectedClass, classes) {
        if (selectedClass?.contextType == "HOMEROOM") selectedClass
        else classes.firstOrNull { it.contextType == "HOMEROOM" }
    }

    LaunchedEffect(classId, search, refreshTick) {
        if (classId.isEmpty()) return@LaunchedEffect
        val cached = if (search.isBlank()) repository.getCachedStudents(classId) else null
        if (cached != null) {
            students = cached
            hasLoaded = true
            loading = false
        } else {
            loading = true
        }
        if (search.isNotBlank()) {
            delay(250L)
        }
        when (val res = repository.fetchStudents(classId, search)) {
            is RepoResult.Success -> {
                errorMsg = null
                students = res.data
            }
            is RepoResult.Error -> {
                errorMsg = res.message
            }
        }
        loading = false
        hasLoaded = true
    }

    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
        if (classId.isNotEmpty() && !addStudentOpen && !addClassOpen) {
            refreshTick++
        }
    }

    LaunchedEffect(classId, addStudentOpen, addClassOpen) {
        if (classId.isEmpty() || addStudentOpen || addClassOpen) return@LaunchedEffect
        while (true) {
            delay(25_000L)
            refreshTick++
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface),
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
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(
                        text = "DATA INDUK SISWA",
                        fontSize = 10.5.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.sp,
                        color = JejakColors.Primary
                    )
                    Text(
                        text = "Data Siswa & Barcode Statis",
                        fontSize = 20.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = JejakColors.OnSurface
                    )
                    Text(
                        text = "Setiap siswa memiliki kartu barcode statis permanen berbasis NIS (STD:NIS).",
                        fontSize = 12.sp,
                        color = JejakColors.OnSurfaceVariant
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Button(
                            onClick = { addStudentOpen = true },
                            enabled = writableHomeroom != null,
                            shape = CircleShape,
                            colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                            modifier = Modifier.height(38.dp)
                        ) {
                            Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Siswa", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                        OutlinedButton(
                            onClick = { addClassOpen = true },
                            shape = CircleShape,
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                            modifier = Modifier.height(38.dp)
                        ) {
                            Icon(Icons.Rounded.Class, contentDescription = null, modifier = Modifier.size(15.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Kelas", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        }
                        OutlinedButton(
                            onClick = {
                                if (students.isNotEmpty() && selectedClass != null) {
                                    CardPrintHelper.printA4Cards(
                                        context = context,
                                        schoolName = teacher.schoolName,
                                        className = selectedClass.className,
                                        students = students
                                    )
                                }
                            },
                            enabled = students.isNotEmpty() && selectedClass != null,
                            shape = CircleShape,
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                            modifier = Modifier.height(38.dp)
                        ) {
                            Icon(Icons.Rounded.Print, contentDescription = null, modifier = Modifier.size(15.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Cetak A4", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }

                    OutlinedTextField(
                        value = search,
                        onValueChange = { search = it },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        placeholder = { Text("Cari siswa berdasarkan nama atau NIS...", fontSize = 12.5.sp) },
                        leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                        shape = CircleShape
                    )
                }
            }
        }

        if (!statusMsg.isNullOrBlank()) {
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(JejakColors.PrimaryContainer)
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = statusMsg!!,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = JejakColors.OnPrimaryContainer,
                        modifier = Modifier.weight(1f)
                    )
                    TextButton(onClick = { statusMsg = null }) {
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

        if ((loading || !hasLoaded) && students.isEmpty() && classId.isNotEmpty()) {
            item {
                StudentsSkeleton()
            }
        } else if (students.isEmpty()) {
            item {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp)),
                    shape = RoundedCornerShape(16.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Text(
                        text = "Belum ada siswa terdaftar di kelas ${selectedClass?.className.orEmpty()}.",
                        fontSize = 12.5.sp,
                        color = JejakColors.OnSurfaceVariant,
                        modifier = Modifier.padding(16.dp)
                    )
                }
            }
        } else {
            items(students, key = { it.id }) { stu ->
                val barcodeBitmap by produceState<android.graphics.Bitmap?>(
                    initialValue = null,
                    stu.barcodeValue,
                    stu.barcodeFormat
                ) {
                    value = withContext(Dispatchers.Default) {
                        BarcodeGenerator.generateBitmap(stu.barcodeValue, stu.barcodeFormat, 220, 220)
                    }
                }
                val waCardLink = WhatsAppHelper.buildDeepLink(
                    stu.parentWaNumber,
                    "Assalamualaikum / Selamat pagi ${stu.parentName ?: "Wali Murid"}, berikut identitas kartu absensi statis untuk ${stu.fullName} (NIS: ${stu.nis}, Kode Barcode: ${stu.barcodeValue})."
                )

                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(18.dp)),
                    shape = RoundedCornerShape(18.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Kelas ${stu.gradeLevel} · ${
                                        if (stu.barcodeFormat == "CODE_128") "Code 128" else "QR Code"
                                    }",
                                    fontSize = 10.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = JejakColors.Primary
                                )
                                Text(
                                    text = stu.fullName,
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = JejakColors.OnSurface
                                )
                                Text(
                                    text = "NIS ${stu.nis} · ${stu.barcodeValue}",
                                    fontSize = 11.5.sp,
                                    fontFamily = FontFamily.Monospace,
                                    color = JejakColors.OnSurfaceVariant
                                )
                                if (!stu.parentName.isNullOrBlank() || !stu.parentWaNumber.isNullOrBlank()) {
                                    Text(
                                        text = "Wali: ${stu.parentName.orEmpty()} ${
                                            if (!stu.parentWaNumber.isNullOrBlank()) "(${stu.parentWaNumber})" else ""
                                        }",
                                        fontSize = 11.5.sp,
                                        color = JejakColors.OnSurfaceVariant
                                    )
                                }
                            }
                            barcodeBitmap?.let { bmp ->
                                Image(
                                    bitmap = bmp.asImageBitmap(),
                                    contentDescription = stu.barcodeValue,
                                    modifier = Modifier
                                        .size(if (stu.barcodeFormat == "CODE_128") 92.dp else 72.dp)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(Color.White)
                                        .padding(4.dp)
                                )
                            }
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            OutlinedButton(
                                onClick = {
                                    val saved = BarcodeGenerator.saveBarcodePngToGallery(context, stu)
                                    saved.onSuccess { filename ->
                                        statusMsg = "Barcode disimpan ke Galeri ($filename)."
                                    }.onFailure { err ->
                                        errorMsg = err.localizedMessage ?: "Gagal menyimpan gambar barcode."
                                    }
                                },
                                shape = CircleShape,
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                                modifier = Modifier.height(34.dp)
                            ) {
                                Icon(Icons.Rounded.Download, contentDescription = null, modifier = Modifier.size(14.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("Simpan PNG", fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold)
                            }

                            if (!waCardLink.isNullOrBlank()) {
                                Button(
                                    onClick = { WhatsAppHelper.openExternalUrl(context, waCardLink) },
                                    shape = CircleShape,
                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                                    modifier = Modifier.height(34.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary)
                                ) {
                                    Icon(Icons.AutoMirrored.Rounded.Chat, contentDescription = null, modifier = Modifier.size(14.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("WA Wali", fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold)
                                }
                            }

                            Spacer(modifier = Modifier.weight(1f))

                            if (writableHomeroom != null) {
                                IconButton(
                                    onClick = { confirmDeactivate = stu },
                                    modifier = Modifier.size(34.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.DeleteOutline,
                                        contentDescription = "Nonaktifkan siswa",
                                        tint = JejakColors.Error
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (addStudentOpen && writableHomeroom != null) {
        AddStudentDialog(
            targetClass = writableHomeroom,
            onDismiss = { addStudentOpen = false },
            onSave = { req ->
                scope.launch {
                    when (val res = repository.createStudent(req)) {
                        is RepoResult.Success -> {
                            addStudentOpen = false
                            statusMsg = "Siswa ${res.data.fullName} ditambahkan (${res.data.barcodeValue})."
                            refreshTick++
                        }
                        is RepoResult.Error -> {
                            errorMsg = res.message
                            addStudentOpen = false
                        }
                    }
                }
            }
        )
    }

    if (addClassOpen) {
        AddClassDialog(
            onDismiss = { addClassOpen = false },
            onSave = { className, grade, subject, contextType ->
                scope.launch {
                    when (val res = repository.createClass(className, grade, subject, contextType)) {
                        is RepoResult.Success -> {
                            addClassOpen = false
                            statusMsg = "Kelas ${res.data.className} berhasil ditambahkan."
                            onClassesChanged()
                        }
                        is RepoResult.Error -> {
                            errorMsg = res.message
                            addClassOpen = false
                        }
                    }
                }
            }
        )
    }

    confirmDeactivate?.let { stu ->
        AlertDialog(
            onDismissRequest = { confirmDeactivate = null },
            title = { Text("Nonaktifkan Siswa?", fontWeight = FontWeight.Bold) },
            text = {
                Text("${stu.fullName} akan dikeluarkan dari daftar aktif kelas ini, sementara riwayat absensi lama tetap tersimpan.")
            },
            confirmButton = {
                Button(
                    onClick = {
                        confirmDeactivate = null
                        scope.launch {
                            when (val res = repository.deactivateStudent(stu.id)) {
                                is RepoResult.Success -> {
                                    statusMsg = "${stu.fullName} dinonaktifkan dari kelas ini."
                                    refreshTick++
                                }
                                is RepoResult.Error -> errorMsg = res.message
                            }
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Error)
                ) {
                    Text("Ya, Nonaktifkan")
                }
            },
            dismissButton = {
                TextButton(onClick = { confirmDeactivate = null }) {
                    Text("Batal")
                }
            }
        )
    }
}

@Composable
private fun AddStudentDialog(
    targetClass: TeacherClass,
    onDismiss: () -> Unit,
    onSave: (CreateStudentRequest) -> Unit
) {
    var nis by remember { mutableStateOf("") }
    var fullName by remember { mutableStateOf("") }
    var barcodeFormat by remember { mutableStateOf("QR_CODE") }
    var parentName by remember { mutableStateOf("") }
    var parentWa by remember { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Tambah Siswa · ${targetClass.className}", fontWeight = FontWeight.Bold, fontSize = 17.sp) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = nis,
                    onValueChange = { nis = it },
                    label = { Text("NIS Siswa") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = fullName,
                    onValueChange = { fullName = it },
                    label = { Text("Nama Lengkap") },
                    singleLine = true
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = barcodeFormat == "QR_CODE",
                        onClick = { barcodeFormat = "QR_CODE" },
                        label = { Text("QR Code") }
                    )
                    FilterChip(
                        selected = barcodeFormat == "CODE_128",
                        onClick = { barcodeFormat = "CODE_128" },
                        label = { Text("Code 128") }
                    )
                }
                OutlinedTextField(
                    value = parentName,
                    onValueChange = { parentName = it },
                    label = { Text("Nama Orang Tua (opsional)") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = parentWa,
                    onValueChange = { parentWa = it },
                    label = { Text("No. WA Orang Tua (opsional)") },
                    singleLine = true
                )
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    onSave(
                        CreateStudentRequest(
                            classId = targetClass.id,
                            nis = nis.trim(),
                            fullName = fullName.trim(),
                            gradeLevel = targetClass.gradeLevel,
                            barcodeFormat = barcodeFormat,
                            parentName = parentName.trim(),
                            parentWaNumber = parentWa.trim()
                        )
                    )
                },
                enabled = nis.isNotBlank() && fullName.isNotBlank(),
                colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary)
            ) {
                Text("Simpan")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Batal") }
        }
    )
}

@Composable
private fun AddClassDialog(
    onDismiss: () -> Unit,
    onSave: (className: String, grade: Int, subject: String?, contextType: String) -> Unit
) {
    var className by remember { mutableStateOf("") }
    var gradeLevel by remember { mutableIntStateOf(1) }
    var contextType by remember { mutableStateOf("HOMEROOM") }
    var subjectName by remember { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Tambah Kelas / Bidang", fontWeight = FontWeight.Bold, fontSize = 17.sp) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = contextType == "HOMEROOM",
                        onClick = { contextType = "HOMEROOM" },
                        label = { Text("Wali Kelas") }
                    )
                    FilterChip(
                        selected = contextType == "SUBJECT",
                        onClick = { contextType = "SUBJECT" },
                        label = { Text("Guru Bidang") }
                    )
                }
                OutlinedTextField(
                    value = className,
                    onValueChange = { className = it },
                    label = { Text("Nama Kelas (mis. 4A)") },
                    singleLine = true
                )
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    (1..6).forEach { g ->
                        FilterChip(
                            selected = gradeLevel == g,
                            onClick = { gradeLevel = g },
                            label = { Text("$g") }
                        )
                    }
                }
                if (contextType == "SUBJECT") {
                    OutlinedTextField(
                        value = subjectName,
                        onValueChange = { subjectName = it },
                        label = { Text("Mata Pelajaran") },
                        singleLine = true
                    )
                }
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    onSave(
                        className.trim(),
                        gradeLevel,
                        if (contextType == "SUBJECT") subjectName.trim() else null,
                        contextType
                    )
                },
                enabled = className.isNotBlank() && (contextType == "HOMEROOM" || subjectName.isNotBlank()),
                colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary)
            ) {
                Text("Tambah")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Batal") }
        }
    )
}
