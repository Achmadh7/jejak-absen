package id.sch.sdn1.absensi.ui.screens.parent

import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.PushPin
import androidx.compose.material.icons.rounded.School
import androidx.compose.material3.Icon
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
import androidx.compose.ui.text.font.FontWeight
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

@Composable
fun ParentInfoScreen(
    repository: AttendanceRepository,
    student: ParentLinkedStudent
) {
    var loading by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var teachers by remember { mutableStateOf<List<ParentTeacherContact>>(emptyList()) }
    var announcements by remember { mutableStateOf<List<SchoolAnnouncement>>(emptyList()) }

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

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.School,
                    contentDescription = null,
                    tint = JejakColors.Primary,
                    modifier = Modifier.size(20.dp)
                )
                Text(
                    text = "Kontak Guru & Wali Kelas",
                    fontSize = 15.5.sp,
                    fontWeight = FontWeight.ExtraBold
                )
            }
        }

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
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    SkeletonBox(Modifier.fillMaxWidth().height(64.dp), RoundedCornerShape(16.dp))
                    SkeletonBox(Modifier.fillMaxWidth().height(64.dp), RoundedCornerShape(16.dp))
                }
            }
        }

        if (teachers.isEmpty() && !loading) {
            item {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp)),
                    shape = RoundedCornerShape(16.dp),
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
            items(teachers, key = { "${it.teacherId}_${it.contextType}_${it.subjectName.orEmpty()}" }) { t ->
                val roleLabel = if (t.contextType == "HOMEROOM") {
                    "Wali Kelas ${student.className}"
                } else {
                    "Guru Bidang ${t.subjectName.orEmpty()}"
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
                        verticalArrangement = Arrangement.spacedBy(2.dp)
                    ) {
                        Text(t.name, fontSize = 13.5.sp, fontWeight = FontWeight.Bold)
                        Text(roleLabel, fontSize = 11.5.sp, color = JejakColors.OnSurfaceVariant)
                        if (!t.phoneNumber.isNullOrBlank()) {
                            Text(
                                text = "Kontak: ${t.phoneNumber}",
                                fontSize = 11.5.sp,
                                color = JejakColors.OnSurfaceVariant
                            )
                        }
                    }
                }
            }
        }

        item {
            Row(
                modifier = Modifier.padding(top = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.Campaign,
                    contentDescription = null,
                    tint = JejakColors.Primary,
                    modifier = Modifier.size(20.dp)
                )
                Text(
                    text = "Info & Pengumuman Sekolah",
                    fontSize = 15.5.sp,
                    fontWeight = FontWeight.ExtraBold
                )
            }
        }

        if (announcements.isEmpty() && !loading) {
            item {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp)),
                    shape = RoundedCornerShape(16.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Text(
                        text = "Belum ada pengumuman sekolah saat ini.",
                        fontSize = 12.5.sp,
                        color = JejakColors.OnSurfaceVariant,
                        modifier = Modifier.padding(16.dp)
                    )
                }
            }
        } else {
            items(announcements, key = { it.id }) { info ->
                val (catBg, catFg, catLabel) = announcementCategoryStyle(info.category)

                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(
                            1.dp,
                            if (info.isPinned) Color(0xFFD6E4FF) else JejakColors.OutlineVariant,
                            RoundedCornerShape(16.dp)
                        ),
                    shape = RoundedCornerShape(16.dp),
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
                                color = JejakColors.OnSurfaceVariant
                            )
                        }
                        Text(info.title, fontSize = 13.5.sp, fontWeight = FontWeight.Bold)
                        Text(info.body, fontSize = 12.sp, color = JejakColors.OnSurfaceVariant)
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
