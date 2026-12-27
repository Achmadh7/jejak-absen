package id.sch.sdn1.absensi.ui.screens.parent

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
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
import androidx.compose.material.icons.rounded.Call
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Inbox
import androidx.compose.material.icons.rounded.PushPin
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.sch.sdn1.absensi.data.model.ParentLinkedStudent
import id.sch.sdn1.absensi.data.model.ParentTeacherContact
import id.sch.sdn1.absensi.data.model.SchoolAnnouncement
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.ui.components.SkeletonBox
import id.sch.sdn1.absensi.ui.screens.announcementCategoryStyle
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.util.WhatsAppHelper

private val PrimaryBorderTint = Color(0xFFD6E4FF)

private fun contactInitials(name: String): String {
    val parts = name.trim().split(Regex("\\s+")).filter { it.isNotBlank() }
    return when {
        parts.isEmpty() -> "GR"
        parts.size == 1 -> parts[0].take(2).uppercase()
        else -> "${parts[0].first()}${parts[1].first()}".uppercase()
    }
}

private fun formatTeacherPhone(raw: String): String {
    val normalized = WhatsAppHelper.normalizeIndonesianPhone(raw)
    if (normalized.isBlank()) return ""
    val local = if (normalized.startsWith("62")) normalized.removePrefix("62") else normalized
    val chunks = local.chunked(4).joinToString("-")
    return if (normalized.startsWith("62")) "+62 $chunks" else normalized
}

private fun dialPhone(context: Context, raw: String) {
    val normalized = WhatsAppHelper.normalizeIndonesianPhone(raw)
    if (normalized.isBlank()) return
    val uri = Uri.parse("tel:+$normalized")
    runCatching { context.startActivity(Intent(Intent.ACTION_DIAL, uri)) }
}

private fun copyPhone(context: Context, raw: String, name: String) {
    val normalized = WhatsAppHelper.normalizeIndonesianPhone(raw)
    val value = if (normalized.isNotBlank()) "+$normalized" else raw.trim()
    if (value.isBlank()) return
    val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return
    clipboard.setPrimaryClip(ClipData.newPlainText("Nomor $name", value))
    Toast.makeText(context, "Nomor $name disalin", Toast.LENGTH_SHORT).show()
}

@Composable
fun ParentInfoScreen(
    repository: AttendanceRepository,
    student: ParentLinkedStudent
) {
    val context = LocalContext.current
    var loading by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var teachers by remember { mutableStateOf<List<ParentTeacherContact>>(emptyList()) }
    var announcements by remember { mutableStateOf<List<SchoolAnnouncement>>(emptyList()) }
    var infoFilter by remember { mutableStateOf("ALL") } // ALL | TUGAS | INFO

    LaunchedEffect(Unit) {
        val cached = repository.getCachedParentInfo()
        if (cached != null) {
            teachers = cached.teachers
            announcements = cached.announcements
        } else {
            loading = true
        }
        when (val res = repository.fetchParentInfo()) {
            is RepoResult.Success -> {
                errorMsg = null
                teachers = res.data.teachers
                announcements = res.data.announcements
            }
            is RepoResult.Error -> {
                if (cached == null) errorMsg = res.message
            }
        }
        loading = false
    }

    val homeroomTeachers = remember(teachers) { teachers.filter { it.contextType == "HOMEROOM" } }
    val subjectTeachers = remember(teachers) { teachers.filter { it.contextType != "HOMEROOM" } }
    val filteredAnnouncements = remember(announcements, infoFilter) {
        when (infoFilter) {
            "TUGAS" -> announcements.filter { it.category == "TUGAS" }
            "INFO" -> announcements.filter { it.category != "TUGAS" }
            else -> announcements
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        if (!errorMsg.isNullOrBlank()) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(JejakColors.ErrorContainer)
                        .padding(12.dp)
                ) {
                    Text(errorMsg!!, fontSize = 12.sp, color = JejakColors.OnErrorContainer)
                }
            }
        }

        if (loading && teachers.isEmpty() && announcements.isEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    SkeletonBox(Modifier.fillMaxWidth().height(72.dp), RoundedCornerShape(18.dp))
                    SkeletonBox(Modifier.fillMaxWidth().height(128.dp), RoundedCornerShape(18.dp))
                }
            }
        } else if (teachers.isEmpty()) {
            item {
                SectionOverline("KONTAK GURU · ${student.className.uppercase()}")
            }
            item {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(18.dp)),
                    shape = RoundedCornerShape(18.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Text(
                        text = "Belum ada guru yang ditugaskan di kelas ${student.className}.",
                        fontSize = 12.5.sp,
                        color = JejakColors.OnSurfaceVariant,
                        modifier = Modifier.padding(16.dp)
                    )
                }
            }
        } else {
            if (homeroomTeachers.isNotEmpty()) {
                item {
                    SectionOverline("WALI KELAS ${student.className.uppercase()}")
                }
                items(homeroomTeachers, key = { "hr_${it.teacherId}" }) { t ->
                    val displayPhone = formatTeacherPhone(t.phoneNumber)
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
                                .padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(
                                modifier = Modifier.weight(1f),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(40.dp)
                                        .clip(CircleShape)
                                        .background(JejakColors.Primary),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = contactInitials(t.name),
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = Color.White
                                    )
                                }
                                Column(
                                    modifier = Modifier.weight(1f),
                                    verticalArrangement = Arrangement.spacedBy(2.dp)
                                ) {
                                    Text(
                                        text = t.name,
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = JejakColors.OnSurface,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = displayPhone.ifBlank { "Nomor belum diisi" },
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Medium,
                                        color = JejakColors.OnSurfaceVariantStrong,
                                        style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                            if (displayPhone.isNotBlank()) {
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    ContactIconButton(
                                        icon = Icons.Rounded.ContentCopy,
                                        contentDescription = "Salin nomor ${t.name}",
                                        primary = false,
                                        onClick = { copyPhone(context, t.phoneNumber, t.name) }
                                    )
                                    ContactIconButton(
                                        icon = Icons.Rounded.Call,
                                        contentDescription = "Telepon ${t.name}",
                                        primary = true,
                                        onClick = { dialPhone(context, t.phoneNumber) }
                                    )
                                }
                            }
                        }
                    }
                }
            }

            if (subjectTeachers.isNotEmpty()) {
                item {
                    SectionOverline("GURU BIDANG")
                }
                item {
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(18.dp)),
                        shape = RoundedCornerShape(18.dp),
                        color = JejakColors.SurfaceContainer
                    ) {
                        Column(modifier = Modifier.fillMaxWidth()) {
                            subjectTeachers.forEachIndexed { idx, t ->
                                val displayPhone = formatTeacherPhone(t.phoneNumber)
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clickable(enabled = displayPhone.isNotBlank()) {
                                            copyPhone(context, t.phoneNumber, t.name)
                                        }
                                        .padding(14.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Row(
                                        modifier = Modifier.weight(1f),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .size(40.dp)
                                                .clip(CircleShape)
                                                .background(JejakColors.PrimaryContainer),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Text(
                                                text = contactInitials(t.name),
                                                fontSize = 13.sp,
                                                fontWeight = FontWeight.ExtraBold,
                                                color = JejakColors.OnPrimaryContainer
                                            )
                                        }
                                        Column(
                                            modifier = Modifier.weight(1f),
                                            verticalArrangement = Arrangement.spacedBy(1.dp)
                                        ) {
                                            Text(
                                                text = t.name,
                                                fontSize = 13.5.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = JejakColors.OnSurface,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                            if (!t.subjectName.isNullOrBlank()) {
                                                Text(
                                                    text = t.subjectName,
                                                    fontSize = 11.5.sp,
                                                    color = JejakColors.OnSurfaceVariant,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            }
                                            if (displayPhone.isNotBlank()) {
                                                Text(
                                                    text = displayPhone,
                                                    fontSize = 11.5.sp,
                                                    fontWeight = FontWeight.Medium,
                                                    color = JejakColors.OnSurfaceVariantStrong,
                                                    style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                                                    maxLines = 1
                                                )
                                            }
                                        }
                                    }
                                    if (displayPhone.isNotBlank()) {
                                        ContactIconButton(
                                            icon = Icons.Rounded.Call,
                                            contentDescription = "Telepon ${t.name}",
                                            primary = false,
                                            onClick = { dialPhone(context, t.phoneNumber) }
                                        )
                                    }
                                }
                                if (idx < subjectTeachers.lastIndex) {
                                    HorizontalDivider(
                                        modifier = Modifier.padding(horizontal = 14.dp),
                                        color = JejakColors.OutlineVariant
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        item {
            SectionOverline(
                text = "INFO & TUGAS SEKOLAH",
                modifier = Modifier.padding(top = 4.dp)
            )
        }

        item {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("ALL" to "Semua", "TUGAS" to "Tugas", "INFO" to "Info").forEach { (key, label) ->
                    val active = infoFilter == key
                    Box(
                        modifier = Modifier
                            .clip(CircleShape)
                            .border(
                                1.dp,
                                if (active) PrimaryBorderTint else JejakColors.OutlineVariant,
                                CircleShape
                            )
                            .background(if (active) JejakColors.PrimaryContainer else JejakColors.SurfaceContainer)
                            .clickable { infoFilter = key }
                            .padding(horizontal = 13.dp, vertical = 6.dp)
                    ) {
                        Text(
                            text = label,
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (active) JejakColors.OnPrimaryContainer else JejakColors.OnSurfaceVariantStrong
                        )
                    }
                }
            }
        }

        if (filteredAnnouncements.isEmpty() && !loading) {
            item {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(18.dp)),
                    shape = RoundedCornerShape(18.dp),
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
                                imageVector = Icons.Rounded.Inbox,
                                contentDescription = null,
                                tint = JejakColors.OnSurfaceVariant,
                                modifier = Modifier.size(19.dp)
                            )
                        }
                        Text(
                            text = when (infoFilter) {
                                "TUGAS" -> "Belum ada tugas kelas"
                                "INFO" -> "Belum ada pengumuman sekolah"
                                else -> "Belum ada pengumuman"
                            },
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = JejakColors.OnSurfaceVariantStrong
                        )
                        Text(
                            text = "Tugas atau info baru dari guru kelas ${student.className} akan muncul di sini.",
                            fontSize = 11.5.sp,
                            color = JejakColors.OnSurfaceVariant,
                            textAlign = TextAlign.Center
                        )
                    }
                }
            }
        } else {
            items(filteredAnnouncements, key = { it.id }) { info ->
                val (catBg, catFg, catLabel) = announcementCategoryStyle(info.category)

                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(
                            1.dp,
                            if (info.isPinned) PrimaryBorderTint else JejakColors.OutlineVariant,
                            RoundedCornerShape(18.dp)
                        ),
                    shape = RoundedCornerShape(18.dp),
                    color = if (info.isPinned) JejakColors.PrimaryContainer else JejakColors.SurfaceContainer
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(catBg)
                                    .padding(horizontal = 8.dp, vertical = 2.dp)
                            ) {
                                Text(catLabel, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = catFg)
                            }
                            if (info.isPinned) {
                                Icon(
                                    imageVector = Icons.Rounded.PushPin,
                                    contentDescription = "Disematkan",
                                    tint = JejakColors.WarningText,
                                    modifier = Modifier.size(13.dp)
                                )
                            }
                            Text(
                                text = buildString {
                                    append(info.authorName ?: "Admin Sekolah")
                                    append(" · ")
                                    append(info.publishedAt.take(10))
                                },
                                fontSize = 10.5.sp,
                                color = JejakColors.OnSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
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
                            color = JejakColors.OnSurfaceVariant
                        )
                        if (!info.dueDate.isNullOrBlank()) {
                            Text(
                                text = "Tenggat: ${info.dueDate}",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = JejakColors.WarningText
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SectionOverline(text: String, modifier: Modifier = Modifier) {
    Text(
        text = text,
        fontSize = 11.sp,
        fontWeight = FontWeight.Bold,
        letterSpacing = 0.5.sp,
        color = JejakColors.OnSurfaceVariant,
        modifier = modifier.padding(start = 2.dp)
    )
}

@Composable
private fun ContactIconButton(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    contentDescription: String,
    primary: Boolean,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .size(34.dp)
            .clip(RoundedCornerShape(10.dp))
            .border(
                1.dp,
                if (primary) PrimaryBorderTint else JejakColors.OutlineVariant,
                RoundedCornerShape(10.dp)
            )
            .background(if (primary) JejakColors.PrimaryContainer else JejakColors.Surface)
            .clickable { onClick() },
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = contentDescription,
            tint = if (primary) JejakColors.OnPrimaryContainer else JejakColors.OnSurfaceVariantStrong,
            modifier = Modifier.size(16.dp)
        )
    }
}
