package id.sch.sdn1.absensi.ui.screens

import androidx.compose.animation.AnimatedVisibility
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Class
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Print
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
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
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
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
import io.github.suqi8.coui.kmp.basic.Chip
import io.github.suqi8.coui.kmp.basic.EmptyState
import io.github.suqi8.coui.kmp.basic.ListPopupColumn
import io.github.suqi8.coui.kmp.basic.PopupPositionProvider
import io.github.suqi8.coui.kmp.basic.SegmentButton
import io.github.suqi8.coui.kmp.basic.TopTips
import io.github.suqi8.coui.kmp.basic.TopTipsDefaults
import io.github.suqi8.coui.kmp.layout.DialogButtonBar
import io.github.suqi8.coui.kmp.layout.DialogButtonBarAction
import io.github.suqi8.coui.kmp.overlay.OverlayBottomSheet
import io.github.suqi8.coui.kmp.overlay.OverlayDialog
import io.github.suqi8.coui.kmp.overlay.OverlayListPopup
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
    var savingClass by remember { mutableStateOf(false) }
    var addClassError by remember { mutableStateOf<String?>(null) }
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
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 16.dp + bottomInset),
        verticalArrangement = Arrangement.spacedBy(0.dp)
    ) {
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                var searchFocused by remember { mutableStateOf(false) }
                Row(
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(JejakColors.SurfaceContainer)
                        .border(
                            width = if (searchFocused) 1.5.dp else 1.dp,
                            color = if (searchFocused) JejakColors.Primary else JejakColors.OutlineVariant,
                            shape = RoundedCornerShape(14.dp)
                        )
                        .padding(horizontal = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(
                        Icons.Rounded.Search,
                        contentDescription = null,
                        modifier = Modifier.size(18.dp),
                        tint = JejakColors.OnSurfaceVariant
                    )
                    Box(modifier = Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
                        if (search.isEmpty()) {
                            Text(
                                "Cari nama atau NIS...",
                                fontSize = 12.5.sp,
                                color = JejakColors.OnSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        BasicTextField(
                            value = search,
                            onValueChange = { search = it },
                            singleLine = true,
                            textStyle = TextStyle(
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Medium,
                                fontFamily = InterFontFamily,
                                color = JejakColors.OnSurface
                            ),
                            cursorBrush = SolidColor(JejakColors.Primary),
                            modifier = Modifier
                                .fillMaxWidth()
                                .onFocusChanged { searchFocused = it.isFocused }
                        )
                    }
                }

                Button(
                    onClick = {
                        addStudentError = null
                        addStudentOpen = true
                    },
                    enabled = writableHomeroom != null,
                    shape = CircleShape,
                    colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary),
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 0.dp),
                    modifier = Modifier.height(48.dp)
                ) {
                    Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(3.dp))
                    Text("Siswa", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }

                val canPrintCards = students.isNotEmpty() && selectedClass != null
                Box {
                    IconButton(
                        onClick = { overflowMenuOpen = true },
                        modifier = Modifier
                            .size(48.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(
                                if (overflowMenuOpen) JejakColors.PrimaryContainer
                                else JejakColors.SurfaceContainer
                            )
                            .border(
                                1.dp,
                                if (overflowMenuOpen) JejakColors.Primary else JejakColors.OutlineVariant,
                                RoundedCornerShape(14.dp)
                            )
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.MoreVert,
                            contentDescription = "Menu lainnya",
                            tint = if (overflowMenuOpen) JejakColors.OnPrimaryContainer else JejakColors.OnSurface
                        )
                    }

                    OverlayListPopup(
                        show = overflowMenuOpen,
                        alignment = PopupPositionProvider.Align.End,
                        onDismissRequest = { overflowMenuOpen = false },
                        maxHeight = 280.dp,
                        minWidth = 220.dp
                    ) {
                        ListPopupColumn {
                            Column(
                                modifier = Modifier
                                    .widthIn(min = 220.dp, max = 276.dp)
                                    .padding(6.dp),
                                verticalArrangement = Arrangement.spacedBy(2.dp)
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(min = 46.dp)
                                        .clip(RoundedCornerShape(14.dp))
                                        .clickable {
                                            overflowMenuOpen = false
                                            addClassOpen = true
                                        }
                                        .padding(horizontal = 12.dp, vertical = 10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Class,
                                        contentDescription = null,
                                        tint = JejakColors.Primary,
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Text(
                                        text = "Tambah Kelas Bidang",
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        fontFamily = InterFontFamily,
                                        color = JejakColors.OnSurface
                                    )
                                }

                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(min = 48.dp)
                                        .clip(RoundedCornerShape(14.dp))
                                        .clickable(enabled = canPrintCards) {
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
                                        .padding(horizontal = 12.dp, vertical = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Print,
                                        contentDescription = null,
                                        tint = if (canPrintCards) JejakColors.Primary else JejakColors.DisabledFg,
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = "Cetak Kartu A4",
                                            fontSize = 13.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            fontFamily = InterFontFamily,
                                            color = if (canPrintCards) JejakColors.OnSurface else JejakColors.DisabledFg
                                        )
                                        if (!canPrintCards) {
                                            Text(
                                                text = "Belum ada siswa di kelas",
                                                fontSize = 12.sp,
                                                fontFamily = InterFontFamily,
                                                color = JejakColors.OnSurfaceVariant
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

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
                    fontSize = 12.sp,
                    color = JejakColors.OnSurfaceVariant
                )
            }
        }

        if (!statusMsg.isNullOrBlank()) {
            item {
                TopTips(
                    text = statusMsg.orEmpty(),
                    visible = true,
                    onClose = { statusMsg = null },
                    colors = TopTipsDefaults.topTipsColors(
                        containerColor = JejakColors.OkContainer,
                        titleColor = JejakColors.Ok,
                        contentColor = JejakColors.Ok,
                        closeIconColor = JejakColors.Ok
                    ),
                    modifier = Modifier.padding(bottom = 10.dp)
                )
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
                    ),
                    modifier = Modifier.padding(bottom = 10.dp)
                )
            }
        }

        if ((loading || !hasLoaded) && students.isEmpty() && classId.isNotEmpty()) {
            item {
                StudentsSkeleton()
            }
        } else if (students.isEmpty()) {
            item {
                EmptyState(
                    title = if (search.isNotBlank()) "Siswa tidak ditemukan" else "Belum ada siswa",
                    subtitle = if (search.isNotBlank()) {
                        "Tidak ada siswa yang cocok dengan \"$search\"."
                    } else if (selectedClass == null) {
                        "Belum ada kelas. Ketuk menu ⋮ lalu pilih Tambah Kelas Bidang."
                    } else {
                        "Belum ada siswa terdaftar di kelas ${selectedClass.className}."
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 12.dp)
                )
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
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = JejakColors.OnSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "NIS ${stu.nis}${if (!stu.parentName.isNullOrBlank()) " · ${stu.parentName}" else ""}",
                                fontSize = 12.sp,
                                style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                                color = JejakColors.OnSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Box(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(JejakColors.Surface)
                                .padding(horizontal = 10.dp, vertical = 4.dp)
                        ) {
                            Text(
                                text = fmtShort,
                                fontSize = 12.sp,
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

    var lastSelectedStudent by remember { mutableStateOf<StudentRecord?>(null) }
    if (selectedStudent != null) {
        lastSelectedStudent = selectedStudent
    }
    val sheetStudent = selectedStudent ?: lastSelectedStudent
    val barcodeBitmap by produceState<android.graphics.Bitmap?>(
        initialValue = null,
        sheetStudent?.barcodeValue,
        sheetStudent?.barcodeFormat
    ) {
        value = sheetStudent?.let { stu ->
            withContext(Dispatchers.Default) {
                BarcodeGenerator.generateBitmap(
                    stu.barcodeValue,
                    stu.barcodeFormat,
                    if (stu.barcodeFormat == "CODE_128") 720 else 512,
                    if (stu.barcodeFormat == "CODE_128") 240 else 512
                )
            }
        }
    }

    val maxStudentSheetHeight = (LocalConfiguration.current.screenHeightDp * 0.72f).dp.coerceAtLeast(320.dp)

    OverlayBottomSheet(
        show = selectedStudent != null,
        title = "Detail Siswa",
        showDragHandle = true,
        onDismissRequest = { selectedStudent = null }
    ) {
        sheetStudent?.let { stu ->
            val isCode128 = stu.barcodeFormat == "CODE_128"
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = maxStudentSheetHeight)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp)
                    .padding(top = 4.dp, bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    InitialsAvatar(name = stu.fullName, size = 44.dp, fontSize = 14.sp)
                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        Text(
                            text = stu.fullName,
                            fontSize = 16.sp,
                            fontWeight = FontWeight.Bold,
                            color = JejakColors.OnSurface
                        )
                        Text(
                            text = "Kelas ${stu.gradeLevel} · NIS ${stu.nis}",
                            fontSize = 12.sp,
                            fontFamily = InterFontFamily,
                            style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                            color = JejakColors.OnSurfaceVariant
                        )
                        Text(
                            text = if (!stu.parentName.isNullOrBlank() || !stu.parentWaNumber.isNullOrBlank()) {
                                "Wali: ${stu.parentName.orEmpty()}${if (!stu.parentWaNumber.isNullOrBlank()) " (${stu.parentWaNumber})" else ""}"
                            } else {
                                "Kontak wali murid belum diisi"
                            },
                            fontSize = 12.sp,
                            color = JejakColors.OnSurfaceVariant
                        )
                    }
                }

                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(20.dp),
                    color = JejakColors.Surface
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .then(
                                    if (isCode128) Modifier.fillMaxWidth().height(96.dp)
                                    else Modifier.size(168.dp)
                                )
                                .clip(RoundedCornerShape(16.dp))
                                .background(Color.White)
                                .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp))
                                .padding(12.dp),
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
                        Text(
                            text = "${if (isCode128) "Code 128" else "QR Code"} · ${stu.barcodeValue}",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            fontFamily = InterFontFamily,
                            style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                            color = JejakColors.OnSurfaceVariantStrong
                        )
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Button(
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
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = JejakColors.Primary,
                            contentColor = JejakColors.OnPrimary
                        ),
                        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 0.dp),
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                    ) {
                        Icon(Icons.Rounded.Download, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "Simpan PNG ke Galeri",
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }

                    if (writableHomeroom != null) {
                        IconButton(
                            onClick = {
                                selectedStudent = null
                                confirmDeactivate = stu
                            },
                            modifier = Modifier
                                .size(44.dp)
                                .clip(CircleShape)
                                .background(JejakColors.DangerSoftBg)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.DeleteOutline,
                                contentDescription = "Nonaktifkan siswa",
                                tint = JejakColors.Error,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                    }
                }
            }
        }
    }

    writableHomeroom?.let { hrClass ->
        AddStudentDialog(
            show = addStudentOpen,
            targetClass = hrClass,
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

    AddClassDialog(
        show = addClassOpen,
        saving = savingClass,
        errorMsg = addClassError,
        onClearError = { addClassError = null },
        onDismiss = {
            if (!savingClass) {
                addClassOpen = false
                addClassError = null
            }
        },
        onSave = { className, grade, subject, contextType ->
            if (savingClass) return@AddClassDialog
            scope.launch {
                savingClass = true
                addClassError = null
                when (val res = repository.createClass(className, grade, subject, contextType)) {
                    is RepoResult.Success -> {
                        addClassOpen = false
                        statusMsg = "Kelas ${res.data.className} berhasil ditambahkan."
                        onClassesChanged()
                    }
                    is RepoResult.Error -> {
                        addClassError = res.message
                    }
                }
                savingClass = false
            }
        }
    )

    OverlayDialog(
        show = confirmDeactivate != null,
        title = stringResource(R.string.students_deactivate_title),
        summary = confirmDeactivate?.let {
            "${it.fullName} akan dikeluarkan dari daftar aktif kelas ini, sementara riwayat absensi lama tetap tersimpan."
        },
        onDismissRequest = { confirmDeactivate = null }
    ) {
        val stu = confirmDeactivate
        DialogButtonBar(
            modifier = Modifier.padding(horizontal = 24.dp),
            negative = DialogButtonBarAction(
                text = stringResource(R.string.action_cancel),
                onClick = { confirmDeactivate = null }
            ),
            positive = null,
            neutral = DialogButtonBarAction(
                text = stringResource(R.string.action_deactivate_confirm),
                onClick = {
                    if (stu != null) {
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
                    }
                }
            )
        )
    }
}

@Composable
private fun AddStudentDialog(
    show: Boolean,
    targetClass: TeacherClass,
    saving: Boolean,
    errorMsg: String?,
    onClearError: () -> Unit,
    onDismiss: () -> Unit,
    onSave: (CreateStudentRequest) -> Unit
) {
    var nis by remember(show) { mutableStateOf("") }
    var fullName by remember(show) { mutableStateOf("") }
    var barcodeFormat by remember(show) { mutableStateOf("QR_CODE") }
    var parentOpen by remember(show) { mutableStateOf(false) }
    var parentName by remember(show) { mutableStateOf("") }
    var parentWa by remember(show) { mutableStateOf("") }

    val trimmedNis = nis.trim()
    val codePreview = if (trimmedNis.isNotEmpty()) "STD:$trimmedNis" else "STD:NIS"
    val normalizedWa = remember(parentWa) { WhatsAppHelper.normalizeIndonesianPhone(parentWa) }
    val waInvalid = parentWa.isNotBlank() && normalizedWa.isEmpty()
    val canSave = trimmedNis.isNotEmpty() && fullName.isNotBlank() && !waInvalid && !saving

    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedContainerColor = JejakColors.Surface,
        unfocusedContainerColor = JejakColors.Surface,
        focusedBorderColor = JejakColors.Primary,
        unfocusedBorderColor = JejakColors.OutlineStrong,
        errorBorderColor = JejakColors.Error,
        focusedTextColor = JejakColors.OnSurface,
        unfocusedTextColor = JejakColors.OnSurface
    )

    OverlayDialog(
        show = show,
        title = "Tambah Siswa",
        summary = "Kelas ${targetClass.className} · Kode barcode dibuat otomatis dari NIS.",
        onDismissRequest = { if (!saving) onDismiss() }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 420.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (!errorMsg.isNullOrBlank()) {
                    TopTips(
                        text = errorMsg.orEmpty(),
                        visible = true,
                        onClose = onClearError,
                        colors = TopTipsDefaults.topTipsColors(
                            containerColor = JejakColors.ErrorContainer,
                            titleColor = JejakColors.OnErrorContainer,
                            contentColor = JejakColors.OnErrorContainer,
                            closeIconColor = JejakColors.OnErrorContainer
                        )
                    )
                }

                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "NIS Siswa *",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = JejakColors.OnSurface
                        )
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
                        shape = RoundedCornerShape(14.dp),
                        colors = fieldColors
                    )
                }

                OutlinedTextField(
                    value = fullName,
                    onValueChange = { fullName = it },
                    label = { Text("Nama Lengkap *") },
                    modifier = Modifier.fillMaxWidth(),
                    enabled = !saving,
                    singleLine = true,
                    placeholder = { Text("Nama lengkap siswa", fontSize = 13.5.sp) },
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                    shape = RoundedCornerShape(14.dp),
                    colors = fieldColors
                )

                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = "Format Barcode Kartu",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = JejakColors.OnSurface
                    )
                    SegmentButton(
                        items = listOf("QR Code", "Code 128"),
                        selectedIndex = if (barcodeFormat == "QR_CODE") 0 else 1,
                        onSelectedIndexChange = { idx ->
                            if (!saving) {
                                barcodeFormat = if (idx == 0) "QR_CODE" else "CODE_128"
                            }
                        },
                        responsiveWidthEnabled = false,
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                Column {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 44.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(JejakColors.Surface)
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
                            OutlinedTextField(
                                value = parentName,
                                onValueChange = { parentName = it },
                                label = { Text("Nama Orang Tua / Wali") },
                                modifier = Modifier.fillMaxWidth(),
                                enabled = !saving,
                                singleLine = true,
                                placeholder = { Text("Nama ibu atau bapak", fontSize = 13.5.sp) },
                                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
                                shape = RoundedCornerShape(14.dp),
                                colors = fieldColors
                            )
                            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                OutlinedTextField(
                                    value = parentWa,
                                    onValueChange = { parentWa = it },
                                    label = { Text("No. WhatsApp") },
                                    modifier = Modifier.fillMaxWidth(),
                                    enabled = !saving,
                                    singleLine = true,
                                    isError = waInvalid,
                                    placeholder = { Text("08xxxxxxxxxx", fontSize = 13.5.sp) },
                                    keyboardOptions = KeyboardOptions(
                                        keyboardType = KeyboardType.Phone,
                                        imeAction = ImeAction.Done
                                    ),
                                    shape = RoundedCornerShape(14.dp),
                                    colors = fieldColors
                                )
                                if (normalizedWa.isNotEmpty()) {
                                    Text(
                                        text = "Format: +$normalizedWa",
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = JejakColors.OnPrimaryContainer,
                                        style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum")
                                    )
                                }
                                if (waInvalid) {
                                    Text(
                                        text = "Masukkan minimal 8 digit nomor WhatsApp.",
                                        fontSize = 11.5.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = JejakColors.Error
                                    )
                                }
                            }
                        }
                    }
                }
            }

            DialogButtonBar(
                negative = DialogButtonBarAction(
                    text = stringResource(R.string.action_cancel),
                    enabled = !saving,
                    onClick = onDismiss
                ),
                positive = DialogButtonBarAction(
                    text = if (saving) {
                        stringResource(R.string.action_saving)
                    } else {
                        "Simpan Siswa"
                    },
                    enabled = canSave,
                    recommended = true,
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
                    }
                )
            )
        }
    }
}

@Composable
private fun AddClassDialog(
    show: Boolean,
    saving: Boolean,
    errorMsg: String?,
    onClearError: () -> Unit,
    onDismiss: () -> Unit,
    onSave: (className: String, grade: Int, subject: String?, contextType: String) -> Unit
) {
    var className by remember(show) { mutableStateOf("") }
    var gradeLevel by remember(show) { mutableIntStateOf(1) }
    var subjectName by remember(show) { mutableStateOf("") }
    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedContainerColor = JejakColors.Surface,
        unfocusedContainerColor = JejakColors.Surface,
        focusedBorderColor = JejakColors.Primary,
        unfocusedBorderColor = JejakColors.OutlineStrong
    )

    OverlayDialog(
        show = show,
        title = stringResource(R.string.students_add_class_title),
        summary = "Penetapan Wali Kelas hanya dilakukan oleh Admin sekolah.",
        onDismissRequest = { if (!saving) onDismiss() }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 24.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            if (!errorMsg.isNullOrBlank()) {
                TopTips(
                    text = errorMsg.orEmpty(),
                    visible = true,
                    onClose = onClearError,
                    colors = TopTipsDefaults.topTipsColors(
                        containerColor = JejakColors.ErrorContainer,
                        titleColor = JejakColors.OnErrorContainer,
                        contentColor = JejakColors.OnErrorContainer,
                        closeIconColor = JejakColors.OnErrorContainer
                    )
                )
            }
            OutlinedTextField(
                value = className,
                onValueChange = {
                    className = it
                    onClearError()
                },
                label = { Text("Nama Kelas (mis. 4A)") },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                colors = fieldColors,
                modifier = Modifier.fillMaxWidth()
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                (1..6).forEach { g ->
                    val active = gradeLevel == g
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(44.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (active) JejakColors.Primary else JejakColors.Surface)
                            .border(
                                1.dp,
                                if (active) JejakColors.Primary else JejakColors.OutlineVariant,
                                RoundedCornerShape(12.dp)
                            )
                            .clickable { gradeLevel = g },
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "$g",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (active) JejakColors.OnPrimary else JejakColors.OnSurfaceVariantStrong
                        )
                    }
                }
            }
            OutlinedTextField(
                value = subjectName,
                onValueChange = {
                    subjectName = it
                    onClearError()
                },
                label = { Text("Mata Pelajaran") },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                colors = fieldColors,
                modifier = Modifier.fillMaxWidth()
            )
            DialogButtonBar(
                negative = DialogButtonBarAction(
                    text = stringResource(R.string.action_cancel),
                    enabled = !saving,
                    onClick = onDismiss
                ),
                positive = DialogButtonBarAction(
                    text = if (saving) stringResource(R.string.action_saving) else stringResource(R.string.action_add),
                    enabled = !saving && className.isNotBlank() && subjectName.isNotBlank(),
                    recommended = true,
                    onClick = {
                        onSave(
                            className.trim(),
                            gradeLevel,
                            subjectName.trim(),
                            "SUBJECT"
                        )
                    }
                )
            )
        }
    }
}
