package id.sch.sdn1.absensi.ui.screens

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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Key
import androidx.compose.material.icons.rounded.Save
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.sch.sdn1.absensi.data.model.PrivateSettingsSummary
import id.sch.sdn1.absensi.data.model.TeacherProfile
import id.sch.sdn1.absensi.data.model.UpdateSettingsRequest
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.ui.theme.JejakColors
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(
    repository: AttendanceRepository,
    teacher: TeacherProfile,
    privateSettings: PrivateSettingsSummary,
    onBack: () -> Unit,
    onSettingsSaved: () -> Unit,
    onLogout: () -> Unit,
    showTopBar: Boolean = true
) {
    val scope = rememberCoroutineScope()

    var name by remember(teacher.name) { mutableStateOf(teacher.name) }
    var schoolName by remember(teacher.schoolName) { mutableStateOf(teacher.schoolName) }
    var phoneNumber by remember(teacher.phoneNumber) { mutableStateOf(teacher.phoneNumber) }
    // Normalize DB default "WA_INTENT" to "WA_LINK" so the active segment lights up cleanly
    val normalizedWaMode = if (teacher.waMode == "GATEWAY") "GATEWAY" else "OFF"
    var waMode by remember(normalizedWaMode) { mutableStateOf(normalizedWaMode) }
    var gatewayUrl by remember(privateSettings.waGatewayUrl) {
        mutableStateOf(privateSettings.waGatewayUrl)
    }
    var gatewayToken by remember { mutableStateOf("") }

    var saving by remember { mutableStateOf(false) }
    var notice by remember { mutableStateOf<String?>(null) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    var changePwOpen by remember { mutableStateOf(false) }

    val content: @Composable (androidx.compose.foundation.layout.PaddingValues) -> Unit = { padding ->
        val fieldColors = OutlinedTextFieldDefaults.colors(
            focusedContainerColor = JejakColors.Surface,
            unfocusedContainerColor = JejakColors.Surface,
            focusedBorderColor = JejakColors.Primary,
            unfocusedBorderColor = JejakColors.OutlineVariant
        )

        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(JejakColors.Surface)
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            if (!notice.isNullOrBlank()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(JejakColors.PrimaryContainer)
                        .border(1.dp, Color(0xFFD6E4FF), RoundedCornerShape(14.dp))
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

            // Group 1: Profil Guru (Konsep C1)
            Text(
                text = "PROFIL GURU",
                fontSize = 10.5.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.8.sp,
                color = JejakColors.OnSurfaceVariant,
                modifier = Modifier.padding(start = 4.dp)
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
                    OutlinedTextField(
                        value = name,
                        onValueChange = { name = it },
                        label = { Text("Nama Lengkap Guru") },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        colors = fieldColors
                    )
                    OutlinedTextField(
                        value = schoolName,
                        onValueChange = { schoolName = it },
                        label = { Text("Nama Sekolah") },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        colors = fieldColors
                    )
                    OutlinedTextField(
                        value = phoneNumber,
                        onValueChange = { phoneNumber = it },
                        label = { Text("Nomor WhatsApp Guru (opsional)") },
                        placeholder = { Text("Contoh: 081234567890") },
                        supportingText = {
                            Text(
                                "Ditampilkan sebagai tombol kontak cepat di aplikasi Wali Murid.",
                                fontSize = 11.sp
                            )
                        },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        colors = fieldColors
                    )
                }
            }

            // Group 2: Notifikasi WhatsApp (Konsep C1 Segmented Control)
            Text(
                text = "NOTIFIKASI WHATSAPP",
                fontSize = 10.5.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.8.sp,
                color = JejakColors.OnSurfaceVariant,
                modifier = Modifier.padding(start = 4.dp, top = 4.dp)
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
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(JejakColors.Surface)
                            .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(12.dp))
                            .padding(4.dp),
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        listOf(
                            "GATEWAY" to "Gateway",
                            "OFF" to "Nonaktif"
                        ).forEach { (code, label) ->
                            val active = waMode == code
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(36.dp)
                                    .clip(RoundedCornerShape(9.dp))
                                    .background(if (active) JejakColors.Primary else Color.Transparent)
                                    .clickable { waMode = code },
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = label,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = if (active) JejakColors.OnPrimary else JejakColors.OnSurfaceVariant
                                )
                            }
                        }
                    }

                    if (waMode == "GATEWAY") {
                        OutlinedTextField(
                            value = gatewayUrl,
                            onValueChange = { gatewayUrl = it },
                            label = { Text("URL WA Gateway HTTPS") },
                            placeholder = { Text("https://api.fonnte.com/send") },
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true,
                            shape = RoundedCornerShape(12.dp),
                            colors = fieldColors
                        )
                        OutlinedTextField(
                            value = gatewayToken,
                            onValueChange = { gatewayToken = it },
                            label = {
                                Text(
                                    if (privateSettings.hasGatewayToken) {
                                        "Token Gateway (kosongkan jika tidak diubah)"
                                    } else {
                                        "Token WA Gateway"
                                    }
                                )
                            },
                            visualTransformation = PasswordVisualTransformation(),
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true,
                            shape = RoundedCornerShape(12.dp),
                            colors = fieldColors
                        )
                    }

                    Button(
                        onClick = {
                            scope.launch {
                                saving = true
                                errorMsg = null
                                notice = null
                                val res = repository.updateSettings(
                                    UpdateSettingsRequest(
                                        name = name.trim(),
                                        schoolName = schoolName.trim(),
                                        phoneNumber = phoneNumber.trim(),
                                        waMode = waMode,
                                        waGatewayUrl = gatewayUrl.trim(),
                                        waGatewayToken = gatewayToken.trim()
                                    )
                                )
                                when (res) {
                                    is RepoResult.Success -> {
                                        gatewayToken = ""
                                        notice = "Setelan guru & integrasi WhatsApp berhasil disimpan."
                                        onSettingsSaved()
                                    }
                                    is RepoResult.Error -> errorMsg = res.message
                                }
                                saving = false
                            }
                        },
                        enabled = !saving && name.isNotBlank() && schoolName.isNotBlank(),
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(46.dp)
                    ) {
                        Icon(Icons.Rounded.Save, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = if (saving) "Menyimpan..." else "Simpan Pengaturan",
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }

            // Group 3: Keamanan & Versi (Konsep C1 Grouped Rows)
            Text(
                text = "KEAMANAN · @${teacher.emailPrefix.uppercase()} · V${id.sch.sdn1.absensi.BuildConfig.VERSION_NAME}",
                fontSize = 10.5.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.8.sp,
                color = JejakColors.OnSurfaceVariant,
                modifier = Modifier.padding(start = 4.dp, top = 4.dp)
            )
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(18.dp)),
                shape = RoundedCornerShape(18.dp),
                color = JejakColors.SurfaceContainer
            ) {
                Column {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { changePwOpen = true }
                            .padding(horizontal = 16.dp, vertical = 14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Icon(
                                Icons.Rounded.Key,
                                contentDescription = null,
                                tint = JejakColors.OnSurfaceVariant,
                                modifier = Modifier.size(18.dp)
                            )
                            Text(
                                "Ubah Kata Sandi",
                                fontSize = 13.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = JejakColors.OnSurface
                            )
                        }
                        Icon(
                            Icons.Rounded.ChevronRight,
                            contentDescription = null,
                            tint = JejakColors.OnSurfaceVariant,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                    HorizontalDivider(color = JejakColors.OutlineVariant)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onLogout() }
                            .padding(horizontal = 16.dp, vertical = 14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(
                            Icons.AutoMirrored.Rounded.Logout,
                            contentDescription = null,
                            tint = JejakColors.Error,
                            modifier = Modifier.size(18.dp)
                        )
                        Text(
                            "Keluar dari Akun",
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = JejakColors.Error
                        )
                    }
                }
            }
            Spacer(modifier = Modifier.height(12.dp))
        }
    }

    if (showTopBar) {
        Scaffold(
            containerColor = JejakColors.Surface,
            topBar = {
                Column(modifier = Modifier.background(JejakColors.SurfaceContainer)) {
                    TopAppBar(
                        title = { Text("Pengaturan", fontWeight = FontWeight.ExtraBold, fontSize = 18.sp) },
                        navigationIcon = {
                            IconButton(onClick = onBack) {
                                Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Kembali")
                            }
                        },
                        colors = TopAppBarDefaults.topAppBarColors(
                            containerColor = JejakColors.SurfaceContainer
                        )
                    )
                    HorizontalDivider(color = JejakColors.OutlineVariant)
                }
            },
            content = content
        )
    } else {
        content(androidx.compose.foundation.layout.PaddingValues())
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
fun ChangePasswordDialog(
    repository: AttendanceRepository,
    onDismiss: () -> Unit,
    onSuccess: (String) -> Unit
) {
    val scope = rememberCoroutineScope()
    var currentPw by remember { mutableStateOf("") }
    var newPw by remember { mutableStateOf("") }
    var confirmPw by remember { mutableStateOf("") }
    var err by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Ubah Kata Sandi", fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = currentPw,
                    onValueChange = { currentPw = it },
                    label = { Text("Kata Sandi Lama") },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true
                )
                OutlinedTextField(
                    value = newPw,
                    onValueChange = { newPw = it },
                    label = { Text("Kata Sandi Baru (min 6 karakter)") },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true
                )
                OutlinedTextField(
                    value = confirmPw,
                    onValueChange = { confirmPw = it },
                    label = { Text("Ulangi Kata Sandi Baru") },
                    visualTransformation = PasswordVisualTransformation(),
                    singleLine = true
                )
                if (!err.isNullOrBlank()) {
                    Text(err!!, fontSize = 12.sp, color = JejakColors.Error, fontWeight = FontWeight.SemiBold)
                }
            }
        },
        confirmButton = {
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
                colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary)
            ) {
                Text(if (saving) "Menyimpan..." else "Simpan")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Batal") }
        }
    )
}
