package id.sch.sdn1.absensi.ui.screens.parent

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.Badge
import androidx.compose.material.icons.rounded.Key
import androidx.compose.material.icons.rounded.Phone
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.sch.sdn1.absensi.R
import id.sch.sdn1.absensi.data.model.ParentLinkedStudent
import id.sch.sdn1.absensi.data.model.ParentProfile
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.ui.theme.LocalCouiBottomBarInset
import id.sch.sdn1.absensi.ui.theme.LocalCouiSnackbarHost
import id.sch.sdn1.absensi.util.WhatsAppHelper
import io.github.suqi8.coui.kmp.basic.BasicComponent
import io.github.suqi8.coui.kmp.basic.Card as CouiCard
import io.github.suqi8.coui.kmp.basic.CardListGroup
import io.github.suqi8.coui.kmp.preference.ArrowPreference
import kotlinx.coroutines.launch

private fun parentInitials(name: String): String {
    val parts = name.trim().split(Regex("\\s+")).filter { it.isNotBlank() }
    return when {
        parts.isEmpty() -> "WM"
        parts.size == 1 -> parts[0].take(2).uppercase()
        else -> "${parts[0].first()}${parts[1].first()}".uppercase()
    }
}

private fun formatParentPhone(raw: String): String {
    val normalized = WhatsAppHelper.normalizeIndonesianPhone(raw)
    if (normalized.isBlank()) return "Belum diisi"
    val local = if (normalized.startsWith("62")) normalized.removePrefix("62") else normalized
    val chunks = local.chunked(4).joinToString("-")
    return if (normalized.startsWith("62")) "+62 $chunks" else normalized
}

@Composable
fun ParentAccountScreen(
    parent: ParentProfile,
    student: ParentLinkedStudent,
    onChangePassword: () -> Unit,
    onRefreshAll: () -> Unit,
    onLogout: () -> Unit
) {
    val scope = rememberCoroutineScope()
    val snackbarHost = LocalCouiSnackbarHost.current
    val bottomInset = LocalCouiBottomBarInset.current
    val handleText = if (parent.username.isNotBlank()) {
        "@${parent.username} · NIS ${student.nis}"
    } else {
        "NIS ${student.nis}"
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface)
            .verticalScroll(rememberScrollState())
            .padding(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 16.dp + bottomInset),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(20.dp),
            color = JejakColors.SurfaceContainer
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(48.dp)
                        .clip(CircleShape)
                        .background(JejakColors.PrimaryContainer),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = parentInitials(parent.fullName),
                        fontSize = 17.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = JejakColors.OnPrimaryContainer
                    )
                }
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Text(
                        text = parent.fullName.ifBlank { "Wali Murid" },
                        fontSize = 16.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = JejakColors.OnSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = handleText,
                        fontSize = 12.sp,
                        color = JejakColors.OnSurfaceVariantStrong,
                        style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }

        if (parent.isDefaultPassword) {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable(onClick = onChangePassword),
                shape = RoundedCornerShape(16.dp),
                color = JejakColors.WarningBg
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Warning,
                        contentDescription = null,
                        tint = JejakColors.WarningText,
                        modifier = Modifier.size(18.dp)
                    )
                    Text(
                        text = "Kata sandi baru saja di-reset Admin. Ketuk untuk mengganti sandi pribadi.",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = JejakColors.WarningText
                    )
                }
            }
        }

        ParentAccountSectionLabel(stringResource(R.string.settings_section_profile))
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(20.dp),
            color = JejakColors.SurfaceContainer
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                ParentInfoRow(
                    icon = Icons.Rounded.Badge,
                    label = "Siswa Terhubung",
                    value = "${student.fullName} · Kelas ${student.className}"
                )
                HorizontalDivider(
                    color = JejakColors.OutlineVariant,
                    modifier = Modifier.padding(horizontal = 16.dp)
                )
                ParentInfoRow(
                    icon = Icons.Rounded.School,
                    label = "Sekolah",
                    value = student.schoolName.ifBlank { "Belum diisi" }
                )
                HorizontalDivider(
                    color = JejakColors.OutlineVariant,
                    modifier = Modifier.padding(horizontal = 16.dp)
                )
                ParentInfoRow(
                    icon = Icons.Rounded.Phone,
                    label = "Nomor WhatsApp",
                    value = formatParentPhone(parent.phoneNumber),
                    tabular = true
                )
            }
        }

        ParentAccountSectionLabel("Sinkronisasi")
        CouiCard(modifier = Modifier.fillMaxWidth()) {
            CardListGroup {
                item(key = "refresh_data") {
                    ArrowPreference(
                        title = "Segarkan Data",
                        summary = "Muat ulang presensi, izin, info sekolah, dan profil",
                        startAction = {
                            Icon(
                                imageVector = Icons.Rounded.Refresh,
                                contentDescription = null,
                                tint = JejakColors.Primary,
                                modifier = Modifier.size(24.dp)
                            )
                        },
                        onClick = {
                            onRefreshAll()
                            scope.launch {
                                snackbarHost?.showSnackbar("Data aplikasi sedang disegarkan.")
                            }
                        }
                    )
                }
            }
        }

        ParentAccountSectionLabel(stringResource(R.string.settings_section_security))
        CouiCard(modifier = Modifier.fillMaxWidth()) {
            CardListGroup {
                item(key = "change_pw") {
                    ArrowPreference(
                        title = stringResource(R.string.settings_change_password),
                        summary = "Perbarui kata sandi masuk akun wali murid",
                        startAction = {
                            Icon(
                                imageVector = Icons.Rounded.Key,
                                contentDescription = null,
                                tint = JejakColors.Primary,
                                modifier = Modifier.size(24.dp)
                            )
                        },
                        onClick = onChangePassword
                    )
                }
            }
        }

        CouiCard(modifier = Modifier.fillMaxWidth().padding(top = 4.dp)) {
            CardListGroup {
                item(key = "logout") {
                    BasicComponent(
                        title = stringResource(R.string.settings_logout),
                        startAction = {
                            Icon(
                                imageVector = Icons.AutoMirrored.Rounded.Logout,
                                contentDescription = null,
                                tint = JejakColors.Error,
                                modifier = Modifier.size(24.dp)
                            )
                        },
                        onClick = onLogout
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(8.dp))
    }
}

@Composable
private fun ParentAccountSectionLabel(title: String) {
    Text(
        text = title,
        fontSize = 12.sp,
        fontWeight = FontWeight.Bold,
        color = JejakColors.OnSurfaceVariant,
        modifier = Modifier.padding(start = 4.dp, top = 4.dp)
    )
}

@Composable
private fun ParentInfoRow(
    icon: ImageVector,
    label: String,
    value: String,
    tabular: Boolean = false
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = JejakColors.Primary,
            modifier = Modifier.size(22.dp)
        )
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            Text(
                text = label,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
                color = JejakColors.OnSurfaceVariant
            )
            Text(
                text = value,
                fontSize = 14.sp,
                fontWeight = FontWeight.SemiBold,
                color = JejakColors.OnSurface,
                style = if (tabular) {
                    LocalTextStyle.current.copy(fontFeatureSettings = "tnum")
                } else {
                    LocalTextStyle.current
                },
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}
