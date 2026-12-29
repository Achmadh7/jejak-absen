package id.sch.sdn1.absensi.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Class
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Print
import androidx.compose.material.icons.rounded.QrCode2
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.ViewWeek
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LocalTextStyle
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
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import id.sch.sdn1.absensi.R
import id.sch.sdn1.absensi.data.model.CreateStudentRequest
import id.sch.sdn1.absensi.data.model.StudentRecord
import id.sch.sdn1.absensi.data.model.TeacherClass
import id.sch.sdn1.absensi.data.model.TeacherProfile
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.ui.components.StudentsSkeleton
import id.sch.sdn1.absensi.ui.theme.InterFontFamily
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.ui.theme.LocalCouiBottomBarInset
import id.sch.sdn1.absensi.ui.theme.cardListItemShape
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
    var savingStudent by remember { mutableStateOf(false) }
    var addStudentError by remember { mutableStateOf<String?>(null) }
    var addClassOpen by remember { mutableStateOf(false) }
    var overflowMenuOpen by remember { mutableStateOf(false) }
    var selectedStudent by remember { mutableStateOf<StudentRecord?>(null) }
    var confirmDeactivate by remember { mutableStateOf<StudentRecord?>(null) }
    var refreshTick by remember { mutableIntStateOf(0) }

    val classId = selectedClass?.id.orEmpty()
    var loading by remember { mutableStateOf(false) }
    var hasLoaded by remember(classId) { mutableStateOf(false) }
    val writableHomeroom = remember(selectedClass) {
        selectedClass?.takeIf { it.contextType == "HOMEROOM" }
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

    // Sync on resume and after local mutations; roster rarely changes mid-minute.
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
        if (classId.isNotEmpty() && !addStudentOpen && !addClassOpen) {
            refreshTick++
        }
    }

    val bottomInset = LocalCouiBottomBarInset.current
    // Konsep S1: Daftar Ringkas + Bottom Sheet Detail QR (COUI 17 24dp cards)
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 16.dp + bottomInset),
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
                    onClick = {
                        addStudentError = null
                        addStudentOpen = true
                    },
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
                            text = { Text("Tambah Kelas Bidang") },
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
                            "Mode baca saja (Guru Bidang)"
                        } else {
                            "Kelas ${selectedClass?.className.orEmpty()}"
                        }
                    } else if (writableHomeroom == null) {
                        "${students.size} siswa · baca saja"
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
                        .clip(RoundedCornerShape(16.dp))
                        .background(JejakColors.PrimaryContainer)
                        .border(0.5.dp, JejakColors.PrimaryBorderTint, RoundedCornerShape(16.dp))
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
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(24.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Text(
                        text = if (search.isNotBlank()) {
                            "Tidak ada siswa yang cocok dengan \"$search\"."
                        } else if (selectedClass == null) {
                            "Belum ada kelas. Ketuk menu ⋮ lalu pilih Tambah Kelas Bidang."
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
                val isLast = idx == students.lastIndex
                val rowShape = cardListItemShape(idx, students.size)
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
                            style = androidx.compose.material3.LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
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
            saving = savingStudent,
            errorMsg = addStudentError,
            onClearError = { addStudentError = null },
            onDismiss = {
                if (!savingStudent) {
                    addStudentOpen = false
                    addStudentError = null
                }
            },
            onSave = { req ->
                scope.launch {
                    savingStudent = true
                    addStudentError = null
                    when (val res = repository.createStudent(req)) {
                        is RepoResult.Success -> {
                            addStudentOpen = false
                            statusMsg = "Siswa ${res.data.fullName} ditambahkan (${res.data.barcodeValue})."
                            refreshTick++
                        }
                        is RepoResult.Error -> {
                            addStudentError = res.message
                        }
                    }
                    savingStudent = false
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
        Dialog(
            onDismissRequest = { confirmDeactivate = null },
            properties = DialogProperties(usePlatformDefaultWidth = false)
        ) {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp),
                shape = RoundedCornerShape(24.dp),
                color = JejakColors.SurfaceContainer,
                border = BorderStroke(0.5.dp, JejakColors.CardHairline)
            ) {
                Column(
                    modifier = Modifier.padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(
                        text = stringResource(R.string.students_deactivate_title),
                        fontSize = 18.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = JejakColors.OnSurface
                    )
                    Text(
                        text = "${stu.fullName} akan dikeluarkan dari daftar aktif kelas ini, sementara riwayat absensi lama tetap tersimpan.",
                        fontSize = 13.sp,
                        color = JejakColors.OnSurfaceVariantStrong
                    )
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 4.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        OutlinedButton(
                            onClick = { confirmDeactivate = null },
                            shape = CircleShape,
                            border = BorderStroke(0.5.dp, JejakColors.CardHairline),
                            modifier = Modifier
                                .weight(1f)
                                .height(46.dp)
                        ) {
                            Text(
                                text = stringResource(R.string.action_cancel),
                                fontWeight = FontWeight.Bold,
                                color = JejakColors.OnSurfaceVariantStrong
                            )
                        }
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
                            shape = CircleShape,
                            colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Error),
                            modifier = Modifier
                                .weight(1f)
                                .height(46.dp)
                        ) {
                            Text(
                                text = stringResource(R.string.action_deactivate_confirm),
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun AddStudentDialog(
    targetClass: TeacherClass,
    saving: Boolean,
    errorMsg: String?,
    onClearError: () -> Unit,
    onDismiss: () -> Unit,
    onSave: (CreateStudentRequest) -> Unit
) {
    var nis by remember { mutableStateOf("") }
    var fullName by remember { mutableStateOf("") }
    var barcodeFormat by remember { mutableStateOf("QR_CODE") }
    var parentOpen by remember { mutableStateOf(false) }
    var parentName by remember { mutableStateOf("") }
    var parentWa by remember { mutableStateOf("") }

    val trimmedNis = nis.trim()
    val codePreview = if (trimmedNis.isNotEmpty()) "STD:$trimmedNis" else "STD:NIS"
    val normalizedWa = remember(parentWa) { WhatsAppHelper.normalizeIndonesianPhone(parentWa) }
    val waInvalid = parentWa.isNotBlank() && normalizedWa.isEmpty()
    val canSave = trimmedNis.isNotEmpty() && fullName.isNotBlank() && !waInvalid && !saving

    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedContainerColor = JejakColors.SurfaceContainer,
        unfocusedContainerColor = JejakColors.SurfaceContainer,
        disabledContainerColor = JejakColors.Surface,
        focusedBorderColor = JejakColors.Primary,
        unfocusedBorderColor = JejakColors.OutlineStrong,
        errorBorderColor = JejakColors.Error,
        errorContainerColor = Color(0xFFFFF7F7),
        focusedTextColor = JejakColors.OnSurface,
        unfocusedTextColor = JejakColors.OnSurface,
        focusedPlaceholderColor = JejakColors.OnSurfaceVariant,
        unfocusedPlaceholderColor = JejakColors.OnSurfaceVariant
    )

    Dialog(
        onDismissRequest = { if (!saving) onDismiss() },
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .imePadding(),
            shape = RoundedCornerShape(24.dp),
            color = JejakColors.SurfaceContainer,
            tonalElevation = 0.dp,
            shadowElevation = 14.dp,
            border = BorderStroke(1.dp, JejakColors.OutlineVariant)
        ) {
            Column {
                // Header
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 18.dp, end = 8.dp, top = 14.dp, bottom = 12.dp),
                    verticalAlignment = Alignment.Top,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        Text(
                            text = "KELAS ${targetClass.className.uppercase()} · WALI KELAS",
                            fontSize = 10.5.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 0.6.sp,
                            color = JejakColors.OnPrimaryContainer
                        )
                        Text(
                            text = "Tambah Siswa",
                            fontSize = 18.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = JejakColors.OnSurface
                        )
                        Text(
                            text = "Kode barcode statis dibuat otomatis dari NIS.",
                            fontSize = 12.sp,
                            color = JejakColors.OnSurfaceVariant
                        )
                    }
                    IconButton(
                        onClick = onDismiss,
                        enabled = !saving,
                        modifier = Modifier.size(44.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Close,
                            contentDescription = "Tutup dialog",
                            tint = JejakColors.OnSurfaceVariantStrong
                        )
                    }
                }

                HorizontalDivider(color = JejakColors.OutlineVariant)

                // Scrollable Form Body
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = 18.dp, vertical = 14.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    if (!errorMsg.isNullOrBlank()) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(JejakColors.ErrorContainer)
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.Top,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.ErrorOutline,
                                contentDescription = null,
                                tint = JejakColors.OnErrorContainer,
                                modifier = Modifier
                                    .padding(top = 1.dp)
                                    .size(16.dp)
                            )
                            Text(
                                text = errorMsg,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = JejakColors.OnErrorContainer
                            )
                        }
                    }

                    // NIS Siswa + Live STD:NIS Readout
                    Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text(
                                    text = "NIS Siswa",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = JejakColors.OnSurface
                                )
                                Text(
                                    text = "*",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = JejakColors.Error
                                )
                            }
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(JejakColors.PrimaryContainer)
                                    .padding(horizontal = 8.dp, vertical = 2.dp)
                            ) {
                                Text(
                                    text = codePreview,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = JejakColors.OnPrimaryContainer,
                                    style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum")
                                )
                            }
                        }
                        OutlinedTextField(
                            value = nis,
                            onValueChange = {
                                nis = it
                                if (errorMsg != null) onClearError()
                            },
                            modifier = Modifier.fillMaxWidth(),
                            enabled = !saving,
                            singleLine = true,
                            isError = !errorMsg.isNullOrBlank(),
                            placeholder = { Text("Mis. 20260412", fontSize = 13.5.sp) },
                            keyboardOptions = KeyboardOptions(
                                keyboardType = KeyboardType.Number,
                                imeAction = ImeAction.Next
                            ),
                            shape = RoundedCornerShape(12.dp),
                            colors = fieldColors
                        )
                    }

                    // Nama Lengkap
                    Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = "Nama Lengkap",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = JejakColors.OnSurface
                            )
                            Text(
                                text = "*",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = JejakColors.Error
                            )
                        }
                        OutlinedTextField(
                            value = fullName,
                            onValueChange = { fullName = it },
                            modifier = Modifier.fillMaxWidth(),
                            enabled = !saving,
                            singleLine = true,
                            placeholder = { Text("Nama lengkap siswa", fontSize = 13.5.sp) },
                            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                            shape = RoundedCornerShape(12.dp),
                            colors = fieldColors
                        )
                    }

                    // Format Barcode Kartu (Segmented Toggle)
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "Format Barcode Kartu",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = JejakColors.OnSurface
                            )
                            Text(
                                text = if (barcodeFormat == "QR_CODE") "Disarankan" else "1D Batang",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = JejakColors.OnSurfaceVariantStrong
                            )
                        }
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(JejakColors.Surface)
                                .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(12.dp))
                                .padding(4.dp),
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            BarcodeFormatSegment(
                                label = "QR Code",
                                icon = Icons.Rounded.QrCode2,
                                selected = barcodeFormat == "QR_CODE",
                                enabled = !saving,
                                modifier = Modifier.weight(1f),
                                onClick = { barcodeFormat = "QR_CODE" }
                            )
                            BarcodeFormatSegment(
                                label = "Code 128",
                                icon = Icons.Rounded.ViewWeek,
                                selected = barcodeFormat == "CODE_128",
                                enabled = !saving,
                                modifier = Modifier.weight(1f),
                                onClick = { barcodeFormat = "CODE_128" }
                            )
                        }
                    }

                    // Collapsible Optional Parent Contact
                    Column {
                        HorizontalDivider(color = JejakColors.OutlineVariant)
                        Spacer(modifier = Modifier.height(10.dp))
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 44.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(JejakColors.Surface)
                                .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(12.dp))
                                .clickable(enabled = !saving) { parentOpen = !parentOpen }
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                horizontalArrangement = Arrangement.spacedBy(4.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "Kontak Orang Tua",
                                    fontSize = 12.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = JejakColors.OnSurface
                                )
                                Text(
                                    text = "(opsional)",
                                    fontSize = 11.5.sp,
                                    color = JejakColors.OnSurfaceVariantStrong
                                )
                            }
                            Icon(
                                imageVector = if (parentOpen) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                                contentDescription = if (parentOpen) "Tutup kontak orang tua" else "Buka kontak orang tua",
                                tint = JejakColors.OnSurfaceVariantStrong,
                                modifier = Modifier.size(18.dp)
                            )
                        }

                        AnimatedVisibility(visible = parentOpen) {
                            Column(
                                modifier = Modifier.padding(top = 10.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                    Text(
                                        text = "Nama Orang Tua / Wali",
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = JejakColors.OnSurface
                                    )
                                    OutlinedTextField(
                                        value = parentName,
                                        onValueChange = { parentName = it },
                                        modifier = Modifier.fillMaxWidth(),
                                        enabled = !saving,
                                        singleLine = true,
                                        placeholder = { Text("Nama ibu atau bapak", fontSize = 13.5.sp) },
                                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
                                        shape = RoundedCornerShape(12.dp),
                                        colors = fieldColors
                                    )
                                }
                                Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            text = "No. WhatsApp",
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = JejakColors.OnSurface
                                        )
                                        if (normalizedWa.isNotEmpty()) {
                                            Text(
                                                text = "+$normalizedWa",
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                color = JejakColors.OnSurfaceVariantStrong,
                                                style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum")
                                            )
                                        }
                                    }
                                    OutlinedTextField(
                                        value = parentWa,
                                        onValueChange = { parentWa = it },
                                        modifier = Modifier.fillMaxWidth(),
                                        enabled = !saving,
                                        singleLine = true,
                                        isError = waInvalid,
                                        placeholder = { Text("08xxxxxxxxxx", fontSize = 13.5.sp) },
                                        keyboardOptions = KeyboardOptions(
                                            keyboardType = KeyboardType.Phone,
                                            imeAction = ImeAction.Done
                                        ),
                                        shape = RoundedCornerShape(12.dp),
                                        colors = fieldColors
                                    )
                                    if (waInvalid) {
                                        Text(
                                            text = "Masukkan minimal 8 digit nomor WhatsApp.",
                                            fontSize = 11.5.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = JejakColors.OnErrorContainer
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                HorizontalDivider(color = JejakColors.OutlineVariant)

                // Footer 50/50 Actions
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 18.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedButton(
                        onClick = onDismiss,
                        enabled = !saving,
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, JejakColors.OutlineStrong),
                        modifier = Modifier
                            .weight(1f)
                            .height(46.dp)
                    ) {
                        Text(
                            text = "Batal",
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (saving) JejakColors.DisabledFg else JejakColors.OnSurface
                        )
                    }
                    Button(
                        onClick = {
                            onSave(
                                CreateStudentRequest(
                                    classId = targetClass.id,
                                    nis = trimmedNis,
                                    fullName = fullName.trim(),
                                    gradeLevel = targetClass.gradeLevel,
                                    barcodeFormat = barcodeFormat,
                                    parentName = parentName.trim(),
                                    parentWaNumber = parentWa.trim()
                                )
                            )
                        },
                        enabled = canSave,
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = JejakColors.Primary,
                            contentColor = JejakColors.OnPrimary,
                            disabledContainerColor = if (saving) JejakColors.OnPrimaryContainer else JejakColors.DisabledBg,
                            disabledContentColor = if (saving) JejakColors.OnPrimary else JejakColors.DisabledFg
                        ),
                        modifier = Modifier
                            .weight(1f)
                            .height(46.dp)
                    ) {
                        if (saving) {
                            CircularProgressIndicator(
                                color = JejakColors.OnPrimary,
                                strokeWidth = 2.dp,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(7.dp))
                            Text(
                                text = "Menyimpan...",
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold
                            )
                        } else {
                            Text(
                                text = "Simpan Siswa",
                                fontSize = 13.5.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun BarcodeFormatSegment(
    label: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    selected: Boolean,
    enabled: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Row(
        modifier = modifier
            .heightIn(min = 40.dp)
            .clip(RoundedCornerShape(9.dp))
            .background(if (selected) JejakColors.SurfaceContainer else Color.Transparent)
            .then(
                if (selected) Modifier.border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(9.dp))
                else Modifier
            )
            .clickable(enabled = enabled, role = Role.RadioButton, onClick = onClick)
            .padding(horizontal = 8.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = if (selected) JejakColors.OnPrimaryContainer else JejakColors.OnSurfaceVariantStrong,
            modifier = Modifier.size(17.dp)
        )
        Spacer(modifier = Modifier.width(6.dp))
        Text(
            text = label,
            fontSize = 12.5.sp,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.SemiBold,
            color = if (selected) JejakColors.OnPrimaryContainer else JejakColors.OnSurfaceVariantStrong,
            maxLines = 1
        )
    }
}

@Composable
private fun AddClassDialog(
    onDismiss: () -> Unit,
    onSave: (className: String, grade: Int, subject: String?, contextType: String) -> Unit
) {
    var className by remember { mutableStateOf("") }
    var gradeLevel by remember { mutableIntStateOf(1) }
    var subjectName by remember { mutableStateOf("") }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp),
            shape = RoundedCornerShape(24.dp),
            color = JejakColors.SurfaceContainer,
            border = BorderStroke(0.5.dp, JejakColors.CardHairline)
        ) {
            Column(
                modifier = Modifier.padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = stringResource(R.string.students_add_class_title),
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 18.sp,
                    color = JejakColors.OnSurface
                )
                Text(
                    text = "Penetapan Wali Kelas hanya dilakukan oleh Admin sekolah.",
                    fontSize = 12.sp,
                    color = JejakColors.OnSurfaceVariant
                )
                OutlinedTextField(
                    value = className,
                    onValueChange = { className = it },
                    label = { Text("Nama Kelas (mis. 4A)") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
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
                OutlinedTextField(
                    value = subjectName,
                    onValueChange = { subjectName = it },
                    label = { Text("Mata Pelajaran") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedButton(
                        onClick = onDismiss,
                        shape = CircleShape,
                        border = BorderStroke(0.5.dp, JejakColors.CardHairline),
                        modifier = Modifier
                            .weight(1f)
                            .height(46.dp)
                    ) {
                        Text(
                            text = stringResource(R.string.action_cancel),
                            fontWeight = FontWeight.Bold,
                            color = JejakColors.OnSurfaceVariantStrong
                        )
                    }
                    Button(
                        onClick = {
                            onSave(
                                className.trim(),
                                gradeLevel,
                                subjectName.trim(),
                                "SUBJECT"
                            )
                        },
                        enabled = className.isNotBlank() && subjectName.isNotBlank(),
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary),
                        modifier = Modifier
                            .weight(1f)
                            .height(46.dp)
                    ) {
                        Text(
                            text = stringResource(R.string.action_add),
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }
    }
}
