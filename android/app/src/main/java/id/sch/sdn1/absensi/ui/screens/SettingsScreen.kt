package id.sch.sdn1.absensi.ui.screens

import androidx.compose.foundation.background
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
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Key
import androidx.compose.material.icons.rounded.Phone
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.School
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.sch.sdn1.absensi.R
import id.sch.sdn1.absensi.data.model.TeacherProfile
import id.sch.sdn1.absensi.data.model.UpdateSettingsRequest
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.ui.components.JejakDialogActions
import id.sch.sdn1.absensi.ui.components.JejakLabeledTextField
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.ui.theme.LocalCouiBottomBarInset
import id.sch.sdn1.absensi.ui.theme.LocalCouiSnackbarHost
import id.sch.sdn1.absensi.util.WhatsAppHelper
import io.github.suqi8.coui.kmp.basic.BasicComponent
import io.github.suqi8.coui.kmp.basic.Card as CouiCard
import io.github.suqi8.coui.kmp.basic.CardListGroup
import io.github.suqi8.coui.kmp.basic.TopTips
import io.github.suqi8.coui.kmp.basic.TopTipsDefaults
import io.github.suqi8.coui.kmp.overlay.OverlayDialog
import io.github.suqi8.coui.kmp.preference.ArrowPreference
import kotlinx.coroutines.launch

private fun buildTeacherInitials(name: String): String {
    val parts = name.trim().split(Regex("\\s+")).filter { it.isNotBlank() }
    return when {
        parts.isEmpty() -> "GR"
        parts.size == 1 -> parts[0].take(2).uppercase()
        else -> "${parts[0].first()}${parts[1].first()}".uppercase()
    }
}

private fun formatRoleSummary(roleType: String, homeroomClassName: String?): String = when (roleType) {
    "BOTH" -> "Wali & Bidang"
    "SUBJECT" -> "Guru Bidang"
    else -> if (!homeroomClassName.isNullOrBlank()) "Wali Kelas $homeroomClassName" else "Wali Kelas"
}

private fun formatDisplayPhone(raw: String): String {
    val normalized = WhatsAppHelper.normalizeIndonesianPhone(raw)
    if (normalized.isBlank()) return "Belum diisi"
    val local = if (normalized.startsWith("62")) normalized.removePrefix("62") else normalized
    val chunks = local.chunked(4).joinToString("-")
    return if (normalized.startsWith("62")) "+62 $chunks" else normalized
}

@Composable
fun SettingsScreen(
    repository: AttendanceRepository,
    teacher: TeacherProfile,
    onSettingsSaved: () -> Unit,
    onRefreshAll: () -> Unit = onSettingsSaved,
    onLogout: () -> Unit
) {
    val scope = rememberCoroutineScope()
    val snackbarHost = LocalCouiSnackbarHost.current
    val bottomInset = LocalCouiBottomBarInset.current

    var notice by remember { mutableStateOf<String?>(null) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var editProfileOpen by remember { mutableStateOf(false) }
    var editError by remember { mutableStateOf<String?>(null) }
    var savingProfile by remember { mutableStateOf(false) }
    var changePwOpen by remember { mutableStateOf(false) }

    val roleLabel = formatRoleSummary(teacher.roleType, teacher.homeroomClassName)
    val handleText = if (teacher.emailPrefix.isNotBlank()) "@${teacher.emailPrefix} · $roleLabel" else roleLabel

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface)
            .verticalScroll(rememberScrollState())
            .padding(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 16.dp + bottomInset),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        if (!notice.isNullOrBlank()) {
            TopTips(
                text = notice.orEmpty(),
                visible = true,
                onClose = { notice = null },
                colors = TopTipsDefaults.topTipsColors(
                    containerColor = JejakColors.OkContainer,
                    titleColor = JejakColors.Ok,
                    contentColor = JejakColors.Ok,
                    closeIconColor = JejakColors.Ok
                )
            )
        }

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
                        text = buildTeacherInitials(teacher.name),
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
                        text = teacher.name.ifBlank { "Guru" },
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
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                Surface(
                    onClick = {
                        editError = null
                        editProfileOpen = true
                    },
                    shape = RoundedCornerShape(12.dp),
                    color = JejakColors.PrimaryContainer
                ) {
                    Row(
                        modifier = Modifier
                            .height(44.dp)
                            .padding(horizontal = 14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Edit,
                            contentDescription = "Edit profil",
                            tint = JejakColors.OnPrimaryContainer,
                            modifier = Modifier.size(14.dp)
                        )
                        Text(
                            text = "Edit",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = JejakColors.OnPrimaryContainer
                        )
                    }
                }
            }
        }

        SettingsSectionLabel(stringResource(R.string.settings_section_profile))
        CouiCard(modifier = Modifier.fillMaxWidth()) {
            CardListGroup {
                item(key = "school") {
                    ArrowPreference(
                        title = "Sekolah",
                        summary = teacher.schoolName.ifBlank { "Belum diisi" },
                        startAction = {
                            Icon(
                                imageVector = Icons.Rounded.School,
                                contentDescription = null,
                                tint = JejakColors.Primary,
                                modifier = Modifier.size(24.dp)
                            )
                        },
                        onClick = {
                            editError = null
                            editProfileOpen = true
                        }
                    )
                }
                item(key = "phone") {
                    ArrowPreference(
                        title = "Nomor WhatsApp",
                        summary = formatDisplayPhone(teacher.phoneNumber),
                        startAction = {
                            Icon(
                                imageVector = Icons.Rounded.Phone,
                                contentDescription = null,
                                tint = JejakColors.Primary,
                                modifier = Modifier.size(24.dp)
                            )
                        },
                        onClick = {
                            editError = null
                            editProfileOpen = true
                        }
                    )
                }
            }
        }

        SettingsSectionLabel("Sinkronisasi")
        CouiCard(modifier = Modifier.fillMaxWidth()) {
            CardListGroup {
                item(key = "refresh_data") {
                    ArrowPreference(
                        title = "Segarkan Data",
                        summary = "Muat ulang data absensi, siswa, dan profil guru",
                        startAction = {
                            Icon(
                                imageVector = Icons.Rounded.Refresh,
                                contentDescription = null,
                                tint = JejakColors.Primary,
                                modifier = Modifier.size(24.dp)
                            )
                        },
                        onClick = {
                            notice = null
                            errorMsg = null
                            onRefreshAll()
                            val msg = "Data aplikasi sedang disegarkan."
                            scope.launch {
                                if (snackbarHost != null) {
                                    snackbarHost.showSnackbar(msg)
                                } else {
                                    notice = msg
                                }
                            }
                        }
                    )
                }
            }
        }

        SettingsSectionLabel(stringResource(R.string.settings_section_security))
        CouiCard(modifier = Modifier.fillMaxWidth()) {
            CardListGroup {
                item(key = "change_pw") {
                    ArrowPreference(
                        title = stringResource(R.string.settings_change_password),
                        summary = stringResource(R.string.settings_change_password_summary),
                        startAction = {
                            Icon(
                                imageVector = Icons.Rounded.Key,
                                contentDescription = null,
                                tint = JejakColors.Primary,
                                modifier = Modifier.size(24.dp)
                            )
                        },
                        onClick = { changePwOpen = true }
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
                        onClick = { onLogout() }
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(8.dp))
    }

    EditTeacherProfileDialog(
        show = editProfileOpen,
        teacher = teacher,
        saving = savingProfile,
        errorMsg = editError,
        onClearError = { editError = null },
        onDismiss = {
            if (!savingProfile) {
                editProfileOpen = false
                editError = null
            }
        },
        onSave = { nextName, nextSchool, nextPhone ->
            scope.launch {
                savingProfile = true
                editError = null
                notice = null
                errorMsg = null
                when (
                    val res = repository.updateSettings(
                        UpdateSettingsRequest(
                            name = nextName,
                            schoolName = nextSchool,
                            phoneNumber = nextPhone
                        )
                    )
                ) {
                    is RepoResult.Success -> {
                        editProfileOpen = false
                        val msg = "Profil guru berhasil disimpan."
                        if (snackbarHost != null) {
                            snackbarHost.showSnackbar(msg)
                        } else {
                            notice = msg
                        }
                        onSettingsSaved()
                    }
                    is RepoResult.Error -> {
                        editError = res.message
                    }
                }
                savingProfile = false
            }
        }
    )

    ChangePasswordDialog(
        show = changePwOpen,
        repository = repository,
        onDismiss = { changePwOpen = false },
        onSuccess = { msg ->
            changePwOpen = false
            notice = msg
            onSettingsSaved()
        }
    )
}

@Composable
private fun SettingsSectionLabel(title: String) {
    Text(
        text = title,
        fontSize = 12.sp,
        fontWeight = FontWeight.Bold,
        color = JejakColors.OnSurfaceVariant,
        modifier = Modifier.padding(start = 4.dp, top = 4.dp)
    )
}

@Composable
private fun EditTeacherProfileDialog(
    show: Boolean,
    teacher: TeacherProfile,
    saving: Boolean,
    errorMsg: String?,
    onClearError: () -> Unit,
    onDismiss: () -> Unit,
    onSave: (name: String, schoolName: String, phoneNumber: String) -> Unit
) {
    var name by remember(teacher.name, show) { mutableStateOf(teacher.name) }
    var schoolName by remember(teacher.schoolName, show) { mutableStateOf(teacher.schoolName) }
    var phoneNumber by remember(teacher.phoneNumber, show) { mutableStateOf(teacher.phoneNumber) }

    val normalizedPhone = WhatsAppHelper.normalizeIndonesianPhone(phoneNumber)
    val canSave = !saving && name.isNotBlank() && schoolName.isNotBlank()

    OverlayDialog(
        show = show,
        title = "Edit Profil Guru",
        summary = "Ditampilkan sebagai informasi kontak di aplikasi Wali Murid.",
        onDismissRequest = { if (!saving) onDismiss() }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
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
            JejakLabeledTextField(
                label = "Nama Lengkap Guru",
                value = name,
                onValueChange = {
                    name = it
                    onClearError()
                },
                enabled = !saving
            )
            JejakLabeledTextField(
                label = "Nama Sekolah",
                value = schoolName,
                onValueChange = {
                    schoolName = it
                    onClearError()
                },
                enabled = !saving
            )
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                JejakLabeledTextField(
                    label = "Nomor WhatsApp (opsional)",
                    value = phoneNumber,
                    onValueChange = {
                        phoneNumber = it
                        onClearError()
                    },
                    placeholder = "Contoh: 081234567890",
                    enabled = !saving
                )
                if (phoneNumber.isNotBlank() && normalizedPhone.isNotBlank()) {
                    Text(
                        text = "Format tersimpan: +$normalizedPhone",
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.Medium,
                        color = JejakColors.OnPrimaryContainer,
                        modifier = Modifier.padding(start = 2.dp)
                    )
                }
            }
            JejakDialogActions(
                negativeText = stringResource(R.string.action_cancel),
                positiveText = if (saving) {
                    stringResource(R.string.action_saving)
                } else {
                    stringResource(R.string.action_save)
                },
                negativeEnabled = !saving,
                positiveEnabled = canSave,
                onNegative = onDismiss,
                onPositive = { onSave(name.trim(), schoolName.trim(), phoneNumber.trim()) },
                modifier = Modifier.padding(top = 4.dp)
            )
        }
    }
}

@Composable
fun ChangePasswordDialog(
    show: Boolean,
    repository: AttendanceRepository,
    onDismiss: () -> Unit,
    onSuccess: (String) -> Unit
) {
    val scope = rememberCoroutineScope()
    var currentPw by remember(show) { mutableStateOf("") }
    var newPw by remember(show) { mutableStateOf("") }
    var confirmPw by remember(show) { mutableStateOf("") }
    var err by remember(show) { mutableStateOf<String?>(null) }
    var saving by remember(show) { mutableStateOf(false) }
    val canSave = !saving && currentPw.isNotEmpty() && newPw.isNotEmpty()

    OverlayDialog(
        show = show,
        title = stringResource(R.string.settings_change_password),
        summary = "Minimal 6 karakter untuk kata sandi baru.",
        onDismissRequest = { if (!saving) onDismiss() }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            JejakLabeledTextField(
                label = "Kata Sandi Lama",
                value = currentPw,
                onValueChange = {
                    currentPw = it
                    err = null
                },
                enabled = !saving,
                visualTransformation = PasswordVisualTransformation()
            )
            JejakLabeledTextField(
                label = "Kata Sandi Baru",
                value = newPw,
                onValueChange = {
                    newPw = it
                    err = null
                },
                placeholder = "Minimal 6 karakter",
                enabled = !saving,
                visualTransformation = PasswordVisualTransformation()
            )
            JejakLabeledTextField(
                label = "Ulangi Kata Sandi Baru",
                value = confirmPw,
                onValueChange = {
                    confirmPw = it
                    err = null
                },
                enabled = !saving,
                visualTransformation = PasswordVisualTransformation()
            )
            if (!err.isNullOrBlank()) {
                Text(
                    text = err!!,
                    fontSize = 12.sp,
                    color = JejakColors.Error,
                    fontWeight = FontWeight.SemiBold
                )
            }
            JejakDialogActions(
                negativeText = stringResource(R.string.action_cancel),
                positiveText = if (saving) {
                    stringResource(R.string.action_saving)
                } else {
                    stringResource(R.string.action_save)
                },
                negativeEnabled = !saving,
                positiveEnabled = canSave,
                onNegative = onDismiss,
                onPositive = {
                    if (newPw.length < 6) {
                        err = "Kata sandi baru minimal 6 karakter."
                        return@JejakDialogActions
                    }
                    if (newPw != confirmPw) {
                        err = "Konfirmasi kata sandi tidak cocok."
                        return@JejakDialogActions
                    }
                    scope.launch {
                        saving = true
                        when (val res = repository.changePassword(currentPw, newPw)) {
                            is RepoResult.Success -> onSuccess(res.data)
                            is RepoResult.Error -> err = res.message
                        }
                        saving = false
                    }
                },
                modifier = Modifier.padding(top = 4.dp)
            )
        }
    }
}
