package id.sch.sdn1.absensi.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Key
import androidx.compose.material.icons.rounded.Phone
import androidx.compose.material.icons.rounded.School
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import id.sch.sdn1.absensi.R
import id.sch.sdn1.absensi.data.model.TeacherProfile
import id.sch.sdn1.absensi.data.model.UpdateSettingsRequest
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.ui.theme.LocalCouiBottomBarInset
import id.sch.sdn1.absensi.ui.theme.LocalCouiSnackbarHost
import id.sch.sdn1.absensi.util.WhatsAppHelper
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
            .padding(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 16.dp + bottomInset),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        if (!notice.isNullOrBlank()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(JejakColors.PrimaryContainer)
                    .border(0.5.dp, JejakColors.PrimaryBorderTint, RoundedCornerShape(16.dp))
                    .clickable { notice = null }
                    .padding(14.dp)
            ) {
                Text(
                    text = notice!!,
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = JejakColors.OnPrimaryContainer
                )
            }
        }

        if (!errorMsg.isNullOrBlank()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(JejakColors.ErrorContainer)
                    .clickable { errorMsg = null }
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

        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(24.dp),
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
                        .clip(RoundedCornerShape(14.dp))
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
                    shape = CircleShape,
                    color = JejakColors.PrimaryContainer
                ) {
                    Row(
                        modifier = Modifier
                            .height(36.dp)
                            .padding(horizontal = 12.dp),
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

        SectionLabel(stringResource(R.string.settings_section_profile))
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(24.dp),
            color = JejakColors.SurfaceContainer
        ) {
            Column {
                AccountInfoRow(
                    icon = Icons.Rounded.School,
                    iconBg = JejakColors.PrimaryContainer,
                    iconTint = JejakColors.OnPrimaryContainer,
                    label = "Sekolah",
                    value = teacher.schoolName.ifBlank { "Belum diisi" },
                    onClick = {
                        editError = null
                        editProfileOpen = true
                    }
                )
                HorizontalDivider(
                    color = JejakColors.OutlineVariant,
                    modifier = Modifier.padding(start = 62.dp)
                )
                AccountInfoRow(
                    icon = Icons.Rounded.Phone,
                    iconBg = JejakColors.PrimaryContainer,
                    iconTint = JejakColors.OnPrimaryContainer,
                    label = "Nomor WhatsApp",
                    value = formatDisplayPhone(teacher.phoneNumber),
                    onClick = {
                        editError = null
                        editProfileOpen = true
                    }
                )
            }
        }

        SectionLabel(stringResource(R.string.settings_section_security))
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(24.dp),
            color = JejakColors.SurfaceContainer
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { changePwOpen = true }
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                IconBadge(
                    icon = Icons.Rounded.Key,
                    background = JejakColors.Surface,
                    tint = JejakColors.OnSurfaceVariantStrong
                )
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(1.dp)
                ) {
                    Text(
                        text = stringResource(R.string.settings_change_password),
                        fontSize = 13.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = JejakColors.OnSurface
                    )
                    Text(
                        text = stringResource(R.string.settings_change_password_summary),
                        fontSize = 11.5.sp,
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
        }

        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 4.dp),
            shape = RoundedCornerShape(24.dp),
            color = JejakColors.SurfaceContainer
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onLogout() }
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                IconBadge(
                    icon = Icons.AutoMirrored.Rounded.Logout,
                    background = JejakColors.DangerSoftBg,
                    tint = JejakColors.Error
                )
                Text(
                    text = stringResource(R.string.settings_logout),
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = JejakColors.Error,
                    modifier = Modifier.weight(1f)
                )
                Icon(
                    imageVector = Icons.Rounded.ChevronRight,
                    contentDescription = null,
                    tint = JejakColors.Error,
                    modifier = Modifier.size(18.dp)
                )
            }
        }

        Spacer(modifier = Modifier.height(8.dp))
    }

    if (editProfileOpen) {
        EditTeacherProfileDialog(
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
    }

    if (changePwOpen) {
        ChangePasswordDialog(
            repository = repository,
            onDismiss = { changePwOpen = false },
            onSuccess = { msg ->
                changePwOpen = false
                notice = msg
                onSettingsSaved()
            }
        )
    }
}

@Composable
private fun SectionLabel(text: String) {
    Text(
        text = text,
        fontSize = 11.5.sp,
        fontWeight = FontWeight.Bold,
        color = JejakColors.OnSurfaceVariantStrong,
        modifier = Modifier.padding(start = 4.dp, top = 4.dp)
    )
}

@Composable
private fun IconBadge(
    icon: ImageVector,
    background: Color,
    tint: Color
) {
    Box(
        modifier = Modifier
            .size(34.dp)
            .clip(RoundedCornerShape(10.dp))
            .background(background),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = tint,
            modifier = Modifier.size(17.dp)
        )
    }
}

@Composable
private fun AccountInfoRow(
    icon: ImageVector,
    iconBg: Color,
    iconTint: Color,
    label: String,
    value: String,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        IconBadge(icon = icon, background = iconBg, tint = iconTint)
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(1.dp)
        ) {
            Text(
                text = label,
                fontSize = 11.5.sp,
                fontWeight = FontWeight.Medium,
                color = JejakColors.OnSurfaceVariant
            )
            Text(
                text = value,
                fontSize = 13.5.sp,
                fontWeight = FontWeight.SemiBold,
                color = JejakColors.OnSurface,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
        }
        Icon(
            imageVector = Icons.Rounded.ChevronRight,
            contentDescription = null,
            tint = JejakColors.OnSurfaceVariant,
            modifier = Modifier.size(18.dp)
        )
    }
}

@Composable
private fun EditTeacherProfileDialog(
    teacher: TeacherProfile,
    saving: Boolean,
    errorMsg: String?,
    onClearError: () -> Unit,
    onDismiss: () -> Unit,
    onSave: (name: String, schoolName: String, phoneNumber: String) -> Unit
) {
    var name by remember(teacher.name) { mutableStateOf(teacher.name) }
    var schoolName by remember(teacher.schoolName) { mutableStateOf(teacher.schoolName) }
    var phoneNumber by remember(teacher.phoneNumber) { mutableStateOf(teacher.phoneNumber) }

    val normalizedPhone = WhatsAppHelper.normalizeIndonesianPhone(phoneNumber)
    val canSave = !saving && name.isNotBlank() && schoolName.isNotBlank()
    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedContainerColor = JejakColors.Surface,
        unfocusedContainerColor = JejakColors.Surface,
        focusedBorderColor = JejakColors.Primary,
        unfocusedBorderColor = JejakColors.OutlineStrong
    )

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
            border = BorderStroke(1.dp, JejakColors.OutlineVariant)
        ) {
            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Edit Profil Guru",
                            fontSize = 18.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = JejakColors.OnSurface
                        )
                        Text(
                            text = "Ditampilkan sebagai informasi kontak di aplikasi Wali Murid.",
                            fontSize = 12.sp,
                            color = JejakColors.OnSurfaceVariantStrong
                        )
                    }
                    IconButton(
                        onClick = onDismiss,
                        enabled = !saving,
                        modifier = Modifier.size(36.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Close,
                            contentDescription = "Tutup",
                            tint = JejakColors.OnSurfaceVariantStrong
                        )
                    }
                }

                if (!errorMsg.isNullOrBlank()) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(JejakColors.ErrorContainer)
                            .padding(12.dp)
                    ) {
                        Text(
                            text = errorMsg,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = JejakColors.OnErrorContainer
                        )
                    }
                }

                OutlinedTextField(
                    value = name,
                    onValueChange = {
                        name = it
                        onClearError()
                    },
                    label = { Text("Nama Lengkap Guru") },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    colors = fieldColors
                )
                OutlinedTextField(
                    value = schoolName,
                    onValueChange = {
                        schoolName = it
                        onClearError()
                    },
                    label = { Text("Nama Sekolah") },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    shape = RoundedCornerShape(12.dp),
                    colors = fieldColors
                )
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    OutlinedTextField(
                        value = phoneNumber,
                        onValueChange = {
                            phoneNumber = it
                            onClearError()
                        },
                        label = { Text("Nomor WhatsApp (opsional)") },
                        placeholder = { Text("Contoh: 081234567890") },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        colors = fieldColors
                    )
                    if (phoneNumber.isNotBlank() && normalizedPhone.isNotBlank()) {
                        Text(
                            text = "Format tersimpan: +$normalizedPhone",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Medium,
                            color = JejakColors.OnPrimaryContainer,
                            modifier = Modifier.padding(start = 4.dp)
                        )
                    }
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedButton(
                        onClick = onDismiss,
                        enabled = !saving,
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
                        onClick = { onSave(name.trim(), schoolName.trim(), phoneNumber.trim()) },
                        enabled = canSave,
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = JejakColors.Primary,
                            contentColor = Color.White,
                            disabledContainerColor = JejakColors.DisabledBg,
                            disabledContentColor = JejakColors.DisabledFg
                        ),
                        modifier = Modifier
                            .weight(1f)
                            .height(46.dp)
                    ) {
                        if (saving) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(16.dp),
                                strokeWidth = 2.dp,
                                color = JejakColors.DisabledFg
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(stringResource(R.string.action_saving), fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        } else {
                            Text(stringResource(R.string.action_save), fontWeight = FontWeight.Bold, fontSize = 13.5.sp)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ChangePasswordDialog(
    repository: AttendanceRepository,
    onDismiss: () -> Unit,
    onSuccess: (String) -> Unit
) {
    val scope = rememberCoroutineScope()
    val snackbarHost = LocalCouiSnackbarHost.current
    val bottomInset = LocalCouiBottomBarInset.current
    var currentPw by remember { mutableStateOf("") }
    var newPw by remember { mutableStateOf("") }
    var confirmPw by remember { mutableStateOf("") }
    var err by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }

    Dialog(
        onDismissRequest = { if (!saving) onDismiss() },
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
                    text = stringResource(R.string.settings_change_password),
                    fontSize = 18.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = JejakColors.OnSurface
                )
                OutlinedTextField(
                    value = currentPw,
                    onValueChange = { currentPw = it },
                    label = { Text("Kata Sandi Lama") },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = newPw,
                    onValueChange = { newPw = it },
                    label = { Text("Kata Sandi Baru (min 6 karakter)") },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = confirmPw,
                    onValueChange = { confirmPw = it },
                    label = { Text("Ulangi Kata Sandi Baru") },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                if (!err.isNullOrBlank()) {
                    Text(err!!, fontSize = 12.sp, color = JejakColors.Error, fontWeight = FontWeight.SemiBold)
                }
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedButton(
                        onClick = onDismiss,
                        enabled = !saving,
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
                            if (newPw.length < 6) {
                                err = "Kata sandi baru minimal 6 karakter."
                                return@Button
                            }
                            if (newPw != confirmPw) {
                                err = "Konfirmasi kata sandi tidak cocok."
                                return@Button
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
                        enabled = !saving && currentPw.isNotEmpty() && newPw.isNotEmpty(),
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary),
                        modifier = Modifier
                            .weight(1f)
                            .height(46.dp)
                    ) {
                        Text(
                            text = if (saving) {
                                stringResource(R.string.action_saving)
                            } else {
                                stringResource(R.string.action_save)
                            },
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }
    }
}
