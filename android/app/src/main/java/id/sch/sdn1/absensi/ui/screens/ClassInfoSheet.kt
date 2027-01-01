package id.sch.sdn1.absensi.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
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
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.sch.sdn1.absensi.data.model.SchoolAnnouncement
import id.sch.sdn1.absensi.data.model.TeacherClass
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.ui.components.CouiDatePickerDialog
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.util.TimeUtils
import io.github.suqi8.coui.kmp.basic.TopTips
import io.github.suqi8.coui.kmp.basic.TopTipsDefaults
import io.github.suqi8.coui.kmp.layout.DialogButtonBar
import io.github.suqi8.coui.kmp.layout.DialogButtonBarAction
import io.github.suqi8.coui.kmp.overlay.OverlayDialog
import kotlinx.coroutines.launch

private val TEACHER_CATEGORIES = listOf(
    "TUGAS" to "Tugas",
    "INFO" to "Info",
    "KEGIATAN" to "Kegiatan",
    "PENTING" to "Penting"
)

internal fun announcementCategoryStyle(category: String): Triple<Color, Color, String> = when (category) {
    "TUGAS" -> Triple(JejakColors.WarningBg, JejakColors.WarningText, "Tugas")
    "KEGIATAN" -> Triple(JejakColors.OkContainer, JejakColors.Ok, "Kegiatan")
    "LIBUR" -> Triple(JejakColors.PermitContainer, JejakColors.Permit, "Libur")
    "PENTING" -> Triple(JejakColors.AbsentContainer, JejakColors.Absent, "Penting")
    else -> Triple(JejakColors.SickContainer, JejakColors.Sick, "Info")
}

@Composable
fun ClassInfoSheetContent(
    repository: AttendanceRepository,
    teacherId: String,
    targetClass: TeacherClass,
    onSentSuccess: (String) -> Unit
) {
    val scope = rememberCoroutineScope()
    var category by remember { mutableStateOf("TUGAS") }
    var title by remember { mutableStateOf("") }
    var body by remember { mutableStateOf("") }
    var dueDate by remember { mutableStateOf<String?>(null) }
    var showDueDatePicker by remember { mutableStateOf(false) }

    var submitting by remember { mutableStateOf(false) }
    var deletingId by remember { mutableStateOf<String?>(null) }
    var confirmDeleteItem by remember { mutableStateOf<SchoolAnnouncement?>(null) }
    var loadingList by remember { mutableStateOf(true) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var items by remember { mutableStateOf<List<SchoolAnnouncement>>(emptyList()) }
    var refreshTick by remember { mutableIntStateOf(0) }

    val screenHeightDp = LocalConfiguration.current.screenHeightDp
    val maxSheetBodyHeight = (screenHeightDp * 0.68f).dp.coerceAtLeast(320.dp)

    LaunchedEffect(targetClass.id, refreshTick) {
        loadingList = items.isEmpty()
        when (val res = repository.fetchTeacherAnnouncements(targetClass.id)) {
            is RepoResult.Success -> items = res.data
            is RepoResult.Error -> if (items.isEmpty()) errorMsg = res.message
        }
        loadingList = false
    }

    val canSend = !submitting && title.trim().length >= 3 && body.trim().length >= 5

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(max = maxSheetBodyHeight)
    ) {
        Text(
            text = "Dikirim ke aplikasi Wali Murid kelas ${targetClass.className} beserta notifikasi pop-up.",
            fontSize = 12.sp,
            color = JejakColors.OnSurfaceVariantStrong,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(top = 2.dp, bottom = 10.dp)
        )

        HorizontalDivider(color = JejakColors.OutlineVariant)

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f, fill = false)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            if (!errorMsg.isNullOrBlank()) {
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

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                TEACHER_CATEGORIES.forEach { (key, label) ->
                    val selected = category == key
                    Surface(
                        onClick = {
                            category = key
                            if (key != "TUGAS") dueDate = null
                        },
                        shape = CircleShape,
                        color = if (selected) JejakColors.Primary else JejakColors.Surface,
                        border = BorderStroke(
                            1.dp,
                            if (selected) JejakColors.Primary else JejakColors.OutlineStrong
                        )
                    ) {
                        Box(
                            modifier = Modifier
                                .heightIn(min = 40.dp)
                                .padding(horizontal = 16.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = label,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (selected) JejakColors.OnPrimary else JejakColors.OnSurface
                            )
                        }
                    }
                }
            }

            id.sch.sdn1.absensi.ui.components.JejakLabeledTextField(
                label = if (category == "TUGAS") "Judul Tugas" else "Judul Info",
                value = title,
                onValueChange = {
                    title = it
                    errorMsg = null
                },
                placeholder = if (category == "TUGAS") "Contoh: PR Matematika Hal. 24" else "Contoh: Bawa perlengkapan olahraga",
                singleLine = true
            )

            id.sch.sdn1.absensi.ui.components.JejakLabeledTextField(
                label = "Isi Pesan",
                value = body,
                onValueChange = {
                    body = it
                    errorMsg = null
                },
                placeholder = "Tuliskan detail tugas atau informasi untuk wali murid...",
                singleLine = false,
                minLines = 3,
                maxLines = 5
            )

            if (category == "TUGAS") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedButton(
                        onClick = { showDueDatePicker = true },
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(1.dp, JejakColors.OutlineStrong),
                        modifier = Modifier
                            .weight(1f)
                            .height(44.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.CalendarMonth,
                            contentDescription = null,
                            tint = JejakColors.Primary,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = dueDate?.let { "Tenggat: $it" } ?: "Atur Tenggat (opsional)",
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = JejakColors.OnSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    if (dueDate != null) {
                        IconButton(
                            onClick = { dueDate = null },
                            modifier = Modifier
                                .size(44.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(JejakColors.Surface)
                                .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(14.dp))
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Close,
                                contentDescription = "Hapus tenggat",
                                tint = JejakColors.OnSurfaceVariantStrong,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                }
            }

            HorizontalDivider(color = JejakColors.OutlineVariant, modifier = Modifier.padding(top = 4.dp))

            Text(
                text = "Riwayat Info Kelas",
                fontSize = 13.5.sp,
                fontWeight = FontWeight.Bold,
                color = JejakColors.OnSurface
            )

            if (loadingList) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.padding(vertical = 8.dp)
                ) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(16.dp),
                        strokeWidth = 2.dp,
                        color = JejakColors.Primary
                    )
                    Text(
                        text = "Memuat daftar info...",
                        fontSize = 12.sp,
                        color = JejakColors.OnSurfaceVariant
                    )
                }
            } else if (items.isEmpty()) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    color = JejakColors.Surface
                ) {
                    Text(
                        text = "Belum ada info atau tugas untuk kelas ini.",
                        fontSize = 12.sp,
                        color = JejakColors.OnSurfaceVariant,
                        modifier = Modifier.padding(14.dp)
                    )
                }
            } else {
                items.forEach { info ->
                    val (catBg, catFg, catLabel) = announcementCategoryStyle(info.category)
                    val isOwner = info.createdByTeacherId == teacherId
                    val isDeleting = deletingId == info.id
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        color = JejakColors.Surface
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.Top
                        ) {
                            Column(
                                modifier = Modifier.weight(1f),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .clip(CircleShape)
                                            .background(catBg)
                                            .padding(horizontal = 8.dp, vertical = 2.dp)
                                    ) {
                                        Text(catLabel, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = catFg)
                                    }
                                    Text(
                                        text = buildString {
                                            append(info.authorName ?: "Admin Sekolah")
                                            if (!info.dueDate.isNullOrBlank()) {
                                                append(" · Tenggat ${info.dueDate}")
                                            }
                                        },
                                        fontSize = 12.sp,
                                        color = JejakColors.OnSurfaceVariant,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f, fill = false)
                                    )
                                }
                                Text(
                                    text = info.title,
                                    fontSize = 13.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = JejakColors.OnSurface
                                )
                                Text(
                                    text = info.body,
                                    fontSize = 12.sp,
                                    color = JejakColors.OnSurfaceVariantStrong
                                )
                            }
                            if (isOwner) {
                                IconButton(
                                    enabled = deletingId == null,
                                    onClick = { confirmDeleteItem = info },
                                    modifier = Modifier
                                        .size(44.dp)
                                        .clip(CircleShape)
                                        .background(JejakColors.DangerSoftBg)
                                ) {
                                    if (isDeleting) {
                                        CircularProgressIndicator(
                                            modifier = Modifier.size(16.dp),
                                            strokeWidth = 2.dp,
                                            color = JejakColors.Error
                                        )
                                    } else {
                                        Icon(
                                            imageVector = Icons.Rounded.DeleteOutline,
                                            contentDescription = "Hapus info",
                                            tint = JejakColors.Error,
                                            modifier = Modifier.size(18.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        HorizontalDivider(color = JejakColors.OutlineVariant)

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(JejakColors.SurfaceContainer)
                .padding(horizontal = 20.dp)
                .padding(top = 10.dp, bottom = 24.dp)
        ) {
            Button(
                onClick = {
                    scope.launch {
                        submitting = true
                        errorMsg = null
                        when (
                            val res = repository.createTeacherAnnouncement(
                                classId = targetClass.id,
                                title = title.trim(),
                                bodyText = body.trim(),
                                category = category,
                                dueDate = if (category == "TUGAS") dueDate else null
                            )
                        ) {
                            is RepoResult.Success -> {
                                title = ""
                                body = ""
                                dueDate = null
                                items = listOf(res.data) + items
                                onSentSuccess("Info berhasil dikirim ke wali murid kelas ${targetClass.className}.")
                            }
                            is RepoResult.Error -> {
                                errorMsg = res.message
                            }
                        }
                        submitting = false
                    }
                },
                enabled = canSend,
                shape = CircleShape,
                colors = ButtonDefaults.buttonColors(
                    containerColor = JejakColors.Primary,
                    contentColor = JejakColors.OnPrimary,
                    disabledContainerColor = JejakColors.DisabledBg,
                    disabledContentColor = JejakColors.DisabledFg
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp)
            ) {
                if (submitting) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(16.dp),
                        strokeWidth = 2.dp,
                        color = JejakColors.DisabledFg
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Mengirim...", fontSize = 13.5.sp, fontWeight = FontWeight.Bold)
                } else {
                    Text("Kirim ke Wali Murid", fontSize = 13.5.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
    }

    CouiDatePickerDialog(
        show = showDueDatePicker,
        initialDateIso = dueDate ?: TimeUtils.todayDateStr(),
        onDismiss = { showDueDatePicker = false },
        onConfirm = { picked ->
            dueDate = picked
            showDueDatePicker = false
        }
    )

    OverlayDialog(
        show = confirmDeleteItem != null,
        title = "Hapus info kelas?",
        summary = confirmDeleteItem?.let { "\"${it.title}\" akan dihapus dan tidak lagi tampil di aplikasi Wali Murid." },
        onDismissRequest = { if (deletingId == null) confirmDeleteItem = null }
    ) {
        val target = confirmDeleteItem
        DialogButtonBar(
            modifier = Modifier.padding(horizontal = 24.dp),
            negative = DialogButtonBarAction(
                text = "Batal",
                enabled = deletingId == null,
                onClick = { confirmDeleteItem = null }
            ),
            positive = null,
            neutral = DialogButtonBarAction(
                text = "Hapus",
                enabled = deletingId == null,
                onClick = {
                    if (target != null && deletingId == null) {
                        confirmDeleteItem = null
                        deletingId = target.id
                        scope.launch {
                            when (val res = repository.deleteTeacherAnnouncement(target.id)) {
                                is RepoResult.Success -> {
                                    items = items.filterNot { it.id == target.id }
                                }
                                is RepoResult.Error -> errorMsg = res.message
                            }
                            deletingId = null
                        }
                    }
                }
            )
        )
    }
}
