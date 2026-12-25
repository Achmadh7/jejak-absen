package id.sch.sdn1.absensi.ui.screens

import androidx.compose.foundation.Image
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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Chat
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Class
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Print
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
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
import id.sch.sdn1.absensi.ui.theme.InterFontFamily
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.util.BarcodeGenerator
import id.sch.sdn1.absensi.util.CardPrintHelper
import id.sch.sdn1.absensi.util.WhatsAppHelper
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@OptIn(ExperimentalMaterial3Api::class)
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
    var overflowMenuOpen by remember { mutableStateOf(false) }
    var selectedStudent by remember { mutableStateOf<StudentRecord?>(null) }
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
                if (cached == null) errorMsg = res.message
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

    // Konsep S1: Daftar Ringkas + Bottom Sheet Detail QR
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(0.dp)
    ) {
        // Slim Top Action Bar (Search + Add Siswa + More Menu)
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                OutlinedTextField(
                    value = search,
                    onValueChange = { search = it },
                    modifier = Modifier.weight(1f),
                    singleLine = true,
                    placeholder = {
                        Text(
                            "Cari nama atau NIS...",
                            fontSize = 12.5.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    },
                    leadingIcon = {
                        Icon(
                            Icons.Rounded.Search,
                            contentDescription = null,
                            modifier = Modifier.size(18.dp),
                            tint = JejakColors.OnSurfaceVariant
                        )
                    },
                    shape = RoundedCornerShape(14.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = JejakColors.SurfaceContainer,
                        unfocusedContainerColor = JejakColors.SurfaceContainer,
                        focusedBorderColor = JejakColors.Primary,
                        unfocusedBorderColor = JejakColors.OutlineVariant
                    )
                )

                Button(
                    onClick = { addStudentOpen = true },
                    enabled = writableHomeroom != null,
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                    modifier = Modifier.height(48.dp)
                ) {
                    Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(3.dp))
                    Text("Siswa", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }

                Box {
                    IconButton(
                        onClick = { overflowMenuOpen = true },
                        modifier = Modifier
                            .size(48.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(JejakColors.SurfaceContainer)
                            .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(14.dp))
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.MoreVert,
                            contentDescription = "Menu lainnya",
                            tint = JejakColors.OnSurface
                        )
                    }
                    DropdownMenu(
                        expanded = overflowMenuOpen,
                        onDismissRequest = { overflowMenuOpen = false }
                    ) {
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Rounded.Class, contentDescription = null) },
                            text = { Text("Tambah Kelas / Bidang") },
                            onClick = {
                                overflowMenuOpen = false
                                addClassOpen = true
                            }
                        )
                        DropdownMenuItem(
                            leadingIcon = { Icon(Icons.Rounded.Print, contentDescription = null) },
                            text = { Text("Cetak Kartu A4") },
                            enabled = students.isNotEmpty() && selectedClass != null,
                            onClick = {
                                overflowMenuOpen = false
                                if (students.isNotEmpty() && selectedClass != null) {
                                    CardPrintHelper.printA4Cards(
                                        context = context,
                                        schoolName = teacher.schoolName,
                                        className = selectedClass.className,
                                        students = students
                                    )
                                }
                            }
                        )
                    }
                }
            }
        }

        // Quiet Metadata Strip
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 2.dp, vertical = 4.dp)
                    .padding(bottom = 8.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = if (students.isEmpty()) {
                        if (writableHomeroom == null && selectedClass != null) {
                            "Mode baca saja (${selectedClass.className})"
                        } else {
                            "Kelas ${selectedClass?.className.orEmpty()}"
                        }
                    } else {
                        "${students.size} siswa · ketuk baris untuk QR"
                    },
                    fontSize = 11.5.sp,
                    color = JejakColors.OnSurfaceVariant
                )
                if (students.isNotEmpty() && selectedClass != null) {
                    Text(
                        text = "Cetak A4",
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = JejakColors.OnPrimaryContainer,
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .clickable {
                                CardPrintHelper.printA4Cards(
                                    context = context,
                                    schoolName = teacher.schoolName,
                                    className = selectedClass.className,
                                    students = students
                                )
                            }
                            .padding(horizontal = 6.dp, vertical = 2.dp)
                    )
                }
            }
        }

        if (!statusMsg.isNullOrBlank()) {
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 10.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(JejakColors.PrimaryContainer)
                        .border(1.dp, Color(0xFFD6E4FF), RoundedCornerShape(14.dp))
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
                        .padding(bottom = 10.dp)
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
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(18.dp)),
                    shape = RoundedCornerShape(18.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Text(
                        text = if (search.isNotBlank()) {
                            "Tidak ada siswa yang cocok dengan \"$search\"."
                        } else if (selectedClass == null) {
                            "Belum ada kelas. Ketuk menu ⋮ lalu pilih Tambah Kelas / Bidang."
                        } else {
                            "Belum ada siswa terdaftar di kelas ${selectedClass.className}."
                        },
                        fontSize = 12.5.sp,
                        color = JejakColors.OnSurfaceVariant,
                        modifier = Modifier.padding(16.dp)
                    )
                }
            }
        } else {
            itemsIndexed(students, key = { _, it -> it.id }) { idx, stu ->
                val isFirst = idx == 0
                val isLast = idx == students.lastIndex
                val rowShape = RoundedCornerShape(
                    topStart = if (isFirst) 18.dp else 0.dp,
                    topEnd = if (isFirst) 18.dp else 0.dp,
                    bottomStart = if (isLast) 18.dp else 0.dp,
                    bottomEnd = if (isLast) 18.dp else 0.dp
                )
                val fmtShort = if (stu.barcodeFormat == "CODE_128") "128" else "QR"

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(rowShape)
                        .background(JejakColors.SurfaceContainer)
                        .clickable { selectedStudent = stu }
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 11.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        InitialsAvatar(stu.fullName)
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = stu.fullName,
                                fontSize = 13.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = JejakColors.OnSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "NIS ${stu.nis}${if (!stu.parentName.isNullOrBlank()) " · ${stu.parentName}" else ""}",
                                fontSize = 11.5.sp,
                                color = JejakColors.OnSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(JejakColors.Surface)
                                .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(8.dp))
                                .padding(horizontal = 8.dp, vertical = 3.dp)
                        ) {
                            Text(
                                text = fmtShort,
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = JejakColors.OnSurfaceVariant
                            )
                        }
                        Icon(
                            imageVector = Icons.Rounded.ChevronRight,
                            contentDescription = null,
                            tint = JejakColors.OnSurfaceVariant,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                    if (!isLast) {
                        HorizontalDivider(
                            color = JejakColors.OutlineVariant,
                            modifier = Modifier.padding(start = 60.dp)
                        )
                    }
                }
            }
        }
    }

    // Bottom Sheet Detail QR & Aksi Siswa (Konsep S1)
    selectedStudent?.let { stu ->
        val barcodeBitmap by produceState<android.graphics.Bitmap?>(
            initialValue = null,
            stu.barcodeValue,
            stu.barcodeFormat
        ) {
            value = withContext(Dispatchers.Default) {
                BarcodeGenerator.generateBitmap(
                    stu.barcodeValue,
                    stu.barcodeFormat,
                    if (stu.barcodeFormat == "CODE_128") 360 else 280,
                    if (stu.barcodeFormat == "CODE_128") 180 else 280
                )
            }
        }
        val waCardLink = WhatsAppHelper.buildDeepLink(
            stu.parentWaNumber,
            "Assalamualaikum / Selamat pagi ${stu.parentName ?: "Wali Murid"}, berikut identitas kartu absensi statis untuk ${stu.fullName} (NIS: ${stu.nis}, Kode Barcode: ${stu.barcodeValue})."
        )

        ModalBottomSheet(
            onDismissRequest = { selectedStudent = null },
            containerColor = JejakColors.SurfaceContainer
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .padding(end = 12.dp),
                        verticalArrangement = Arrangement.spacedBy(3.dp)
                    ) {
                        Text(
                            text = "Kelas ${stu.gradeLevel} · ${if (stu.barcodeFormat == "CODE_128") "Code 128" else "QR Code"}",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = JejakColors.Primary
                        )
                        Text(
                            text = stu.fullName,
                            fontSize = 17.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = JejakColors.OnSurface
                        )
                        Text(
                            text = "NIS ${stu.nis} · ${stu.barcodeValue}",
                            fontSize = 12.sp,
                            fontFamily = InterFontFamily,
                            fontFeatureSettings = "tnum",
                            color = JejakColors.OnSurfaceVariant
                        )
                        Text(
                            text = if (!stu.parentName.isNullOrBlank() || !stu.parentWaNumber.isNullOrBlank()) {
                                "Wali: ${stu.parentName.orEmpty()}${if (!stu.parentWaNumber.isNullOrBlank()) " (${stu.parentWaNumber})" else ""}"
                            } else {
                                "Kontak wali murid belum diisi"
                            },
                            fontSize = 11.5.sp,
                            color = JejakColors.OnSurfaceVariant
                        )
                    }

                    Box(
                        modifier = Modifier
                            .size(
                                width = if (stu.barcodeFormat == "CODE_128") 124.dp else 92.dp,
                                height = if (stu.barcodeFormat == "CODE_128") 76.dp else 92.dp
                            )
                            .clip(RoundedCornerShape(14.dp))
                            .background(Color.White)
                            .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(14.dp))
                            .padding(6.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        barcodeBitmap?.let { bmp ->
                            Image(
                                bitmap = bmp.asImageBitmap(),
                                contentDescription = stu.barcodeValue,
                                modifier = Modifier.fillMaxSize()
                            )
                        }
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
                                selectedStudent = null
                            }.onFailure { err ->
                                errorMsg = err.localizedMessage ?: "Gagal menyimpan gambar barcode."
                                selectedStudent = null
                            }
                        },
                        shape = RoundedCornerShape(12.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                        modifier = Modifier
                            .weight(1f)
                            .height(42.dp)
                    ) {
                        Icon(Icons.Rounded.Download, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(5.dp))
                        Text("Simpan PNG", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }

                    if (!waCardLink.isNullOrBlank()) {
                        Button(
                            onClick = { WhatsAppHelper.openExternalUrl(context, waCardLink) },
                            shape = RoundedCornerShape(12.dp),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary),
                            modifier = Modifier
                                .weight(1f)
                                .height(42.dp)
                        ) {
                            Icon(Icons.AutoMirrored.Rounded.Chat, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(5.dp))
                            Text("WA Wali", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }

                    if (writableHomeroom != null) {
                        IconButton(
                            onClick = {
                                selectedStudent = null
                                confirmDeactivate = stu
                            },
                            modifier = Modifier
                                .size(42.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .border(1.dp, JejakColors.ErrorContainer, RoundedCornerShape(12.dp))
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
