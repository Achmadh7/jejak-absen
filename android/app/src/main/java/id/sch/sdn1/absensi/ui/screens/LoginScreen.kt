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
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.sch.sdn1.absensi.data.model.RegisterClassInput
import id.sch.sdn1.absensi.data.model.RegisterRequest
import id.sch.sdn1.absensi.data.model.TeacherClass
import id.sch.sdn1.absensi.data.model.TeacherProfile
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.ui.theme.JejakColors
import kotlinx.coroutines.launch

private data class SubjectClassDraft(
    val subjectName: String = "",
    val className: String = "",
    val gradeLevel: Int = 1
)

private fun inferGradeFromClassName(className: String, current: Int): Int {
    val digit = className.firstOrNull { it in '1'..'6' }?.digitToIntOrNull()
    return digit ?: current
}

@Composable
fun LoginScreen(
    repository: AttendanceRepository,
    initialBannerError: String?,
    onLoginSuccess: (TeacherProfile, List<TeacherClass>) -> Unit
) {
    val scope = rememberCoroutineScope()
    var isRegisterMode by remember { mutableStateOf(false) }

    // Shared & Login fields
    var username by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }

    // Registration fields
    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var registrationCode by remember { mutableStateOf("") }
    var roleCategory by remember { mutableStateOf("HOMEROOM") } // HOMEROOM | SUBJECT | BOTH
    var homeroomClassName by remember { mutableStateOf("") }
    var homeroomGrade by remember { mutableIntStateOf(1) }
    val subjectDrafts = remember { mutableStateListOf(SubjectClassDraft()) }

    var loading by remember { mutableStateOf(false) }
    var errorMsg by remember(initialBannerError) { mutableStateOf(initialBannerError) }

    fun submitLogin() {
        val cleanUser = username.trim()
        if (cleanUser.isEmpty() || password.isEmpty()) {
            errorMsg = "Masukkan username dan kata sandi dengan benar."
            return
        }
        scope.launch {
            loading = true
            errorMsg = null
            when (val res = repository.login(cleanUser, password)) {
                is RepoResult.Success -> {
                    val teacher = res.data.teacher
                    if (teacher == null) {
                        errorMsg = "Profil guru tidak ditemukan pada respons server."
                    } else {
                        onLoginSuccess(teacher, res.data.classes)
                    }
                }
                is RepoResult.Error -> errorMsg = res.message
            }
            loading = false
        }
    }

    fun submitRegister() {
        val cleanName = fullName.trim()
        val cleanEmail = email.trim()
        val cleanUser = username.trim().replace(Regex("\\s+"), " ")
        val cleanCode = registrationCode.trim()

        if (cleanName.length < 2) {
            errorMsg = "Nama lengkap guru minimal 2 karakter."
            return
        }
        if (!cleanEmail.contains("@") || !cleanEmail.contains(".")) {
            errorMsg = "Masukkan alamat email yang valid."
            return
        }
        if (cleanUser.contains("@") || cleanUser.length < 12) {
            errorMsg = "Username minimal 12 karakter, boleh ada spasi, dan tidak menggunakan @."
            return
        }
        if (password.length < 6) {
            errorMsg = "Kata sandi minimal 6 karakter."
            return
        }
        if (cleanCode.isEmpty()) {
            errorMsg = "Masukkan Kode Sekolah dari Admin."
            return
        }

        val homeroomPayload = if (roleCategory == "HOMEROOM" || roleCategory == "BOTH") {
            if (homeroomClassName.trim().isEmpty()) {
                errorMsg = "Isi nama kelas untuk Wali Kelas secara manual (contoh: 4A)."
                return
            }
            RegisterClassInput(
                className = homeroomClassName.trim(),
                gradeLevel = homeroomGrade
            )
        } else {
            null
        }

        val subjectPayloads = if (roleCategory == "SUBJECT" || roleCategory == "BOTH") {
            if (subjectDrafts.any { it.subjectName.trim().isEmpty() || it.className.trim().isEmpty() }) {
                errorMsg = "Isi mata pelajaran dan nama kelas untuk setiap baris Guru Bidang."
                return
            }
            subjectDrafts.map {
                RegisterClassInput(
                    className = it.className.trim(),
                    gradeLevel = it.gradeLevel,
                    subjectName = it.subjectName.trim()
                )
            }
        } else {
            emptyList()
        }

        scope.launch {
            loading = true
            errorMsg = null
            val request = RegisterRequest(
                name = cleanName,
                email = cleanEmail,
                username = cleanUser,
                password = password,
                roleCategory = roleCategory,
                registrationCode = cleanCode,
                homeroomClass = homeroomPayload,
                subjectClasses = subjectPayloads
            )
            when (val res = repository.registerTeacher(request)) {
                is RepoResult.Success -> {
                    val teacher = res.data.teacher
                    if (teacher == null) {
                        errorMsg = "Akun terdaftar, tetapi profil belum termuat."
                    } else {
                        onLoginSuccess(teacher, res.data.classes)
                    }
                }
                is RepoResult.Error -> errorMsg = res.message
            }
            loading = false
        }
    }

    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedBorderColor = JejakColors.Primary,
        unfocusedBorderColor = JejakColors.OutlineVariant
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface)
            .imePadding()
            .padding(20.dp),
        contentAlignment = Alignment.Center
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(24.dp)),
            shape = RoundedCornerShape(24.dp),
            color = JejakColors.SurfaceContainer,
            shadowElevation = 2.dp
        ) {
            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(22.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(44.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(JejakColors.PrimaryContainer),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.QrCodeScanner,
                            contentDescription = null,
                            tint = JejakColors.Primary
                        )
                    }
                    Column {
                        Text(
                            text = "JEJAK HADIR GURU",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 1.1.sp,
                            color = JejakColors.Primary
                        )
                        Text(
                            text = if (isRegisterMode) "Buat Akun Guru" else "Masuk Aplikasi Guru",
                            fontSize = 21.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = JejakColors.OnSurface
                        )
                    }
                }

                // Mode Switcher Pills: Masuk | Buat Akun
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(CircleShape)
                        .border(1.dp, JejakColors.OutlineVariant, CircleShape)
                        .background(JejakColors.Surface)
                        .padding(4.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    AuthModePill(
                        label = "Masuk",
                        selected = !isRegisterMode,
                        modifier = Modifier.weight(1f),
                        onClick = {
                            isRegisterMode = false
                            errorMsg = null
                        }
                    )
                    AuthModePill(
                        label = "Buat Akun",
                        selected = isRegisterMode,
                        modifier = Modifier.weight(1f),
                        onClick = {
                            isRegisterMode = true
                            errorMsg = null
                        }
                    )
                }

                Text(
                    text = if (isRegisterMode) {
                        "Daftar akun guru baru, isi Wali Kelas / Guru Bidang secara manual, dan data langsung tersinkron."
                    } else {
                        "Gunakan username dan kata sandi guru untuk mencatat kehadiran siswa."
                    },
                    fontSize = 12.5.sp,
                    lineHeight = 18.sp,
                    color = JejakColors.OnSurfaceVariant
                )

                if (!errorMsg.isNullOrBlank()) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(JejakColors.ErrorContainer)
                            .padding(horizontal = 14.dp, vertical = 10.dp)
                    ) {
                        Text(
                            text = errorMsg!!,
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = JejakColors.OnErrorContainer
                        )
                    }
                }

                if (isRegisterMode) {
                    OutlinedTextField(
                        value = fullName,
                        onValueChange = { fullName = it },
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text("Nama Lengkap Guru") },
                        placeholder = { Text("Contoh: Siti Rahma, S.Pd") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
                        colors = fieldColors
                    )

                    OutlinedTextField(
                        value = email,
                        onValueChange = { email = it },
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text("Email") },
                        placeholder = { Text("contoh@sekolah.sch.id") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Email,
                            imeAction = ImeAction.Next
                        ),
                        colors = fieldColors
                    )
                }

                OutlinedTextField(
                    value = username,
                    onValueChange = { username = it },
                    modifier = Modifier.fillMaxWidth(),
                    label = { Text("Username") },
                    placeholder = {
                        Text(
                            if (isRegisterMode) {
                                "Min 12 karakter, boleh spasi (contoh: Pak Budi 4A)"
                            } else {
                                "Username akun guru"
                            }
                        )
                    },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    keyboardOptions = KeyboardOptions(
                        keyboardType = KeyboardType.Text,
                        imeAction = ImeAction.Next
                    ),
                    colors = fieldColors
                )

                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    modifier = Modifier.fillMaxWidth(),
                    label = { Text("Kata Sandi") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    visualTransformation = if (showPassword) {
                        VisualTransformation.None
                    } else {
                        PasswordVisualTransformation()
                    },
                    trailingIcon = {
                        IconButton(onClick = { showPassword = !showPassword }) {
                            Icon(
                                imageVector = if (showPassword) {
                                    Icons.Rounded.VisibilityOff
                                } else {
                                    Icons.Rounded.Visibility
                                },
                                contentDescription = "Tampilkan sandi"
                            )
                        }
                    },
                    keyboardOptions = KeyboardOptions(
                        keyboardType = KeyboardType.Password,
                        imeAction = if (isRegisterMode) ImeAction.Next else ImeAction.Done
                    ),
                    keyboardActions = KeyboardActions(
                        onDone = { if (!isRegisterMode) submitLogin() }
                    ),
                    colors = fieldColors
                )

                if (isRegisterMode) {
                    OutlinedTextField(
                        value = registrationCode,
                        onValueChange = { registrationCode = it },
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text("Kode Sekolah") },
                        placeholder = { Text("Minta kode pendaftaran dari Admin") },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        colors = fieldColors
                    )

                    Text(
                        text = "Kategori Guru",
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = JejakColors.OnSurface
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        listOf(
                            "HOMEROOM" to "Wali Kelas",
                            "SUBJECT" to "Guru Bidang",
                            "BOTH" to "Keduanya"
                        ).forEach { (code, label) ->
                            FilterChip(
                                selected = roleCategory == code,
                                onClick = { roleCategory = code },
                                label = { Text(label, fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = JejakColors.PrimaryContainer,
                                    selectedLabelColor = JejakColors.OnPrimaryContainer
                                )
                            )
                        }
                    }

                    if (roleCategory == "HOMEROOM" || roleCategory == "BOTH") {
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp)),
                            shape = RoundedCornerShape(16.dp),
                            color = JejakColors.Surface
                        ) {
                            Column(
                                modifier = Modifier.padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Text(
                                    text = "Wali Kelas (Isi Manual)",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = JejakColors.Primary
                                )
                                OutlinedTextField(
                                    value = homeroomClassName,
                                    onValueChange = { next ->
                                        homeroomClassName = next
                                        homeroomGrade = inferGradeFromClassName(next, homeroomGrade)
                                    },
                                    modifier = Modifier.fillMaxWidth(),
                                    label = { Text("Nama Kelas Wali (contoh: 4A)") },
                                    singleLine = true,
                                    shape = RoundedCornerShape(12.dp),
                                    colors = fieldColors
                                )
                                Text(
                                    text = "Tingkat Kelas",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = JejakColors.OnSurfaceVariant
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                    (1..6).forEach { g ->
                                        FilterChip(
                                            selected = homeroomGrade == g,
                                            onClick = { homeroomGrade = g },
                                            label = { Text("$g", fontSize = 11.5.sp) }
                                        )
                                    }
                                }
                            }
                        }
                    }

                    if (roleCategory == "SUBJECT" || roleCategory == "BOTH") {
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp)),
                            shape = RoundedCornerShape(16.dp),
                            color = JejakColors.Surface
                        ) {
                            Column(
                                modifier = Modifier.padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Text(
                                    text = "Guru Bidang (Isi Manual)",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = JejakColors.Primary
                                )

                                subjectDrafts.forEachIndexed { idx, draft ->
                                    Column(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(JejakColors.SurfaceContainer)
                                            .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(12.dp))
                                            .padding(10.dp),
                                        verticalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Text(
                                                text = "Kelas Bidang #${idx + 1}",
                                                fontSize = 11.5.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = JejakColors.OnSurfaceVariant
                                            )
                                            if (subjectDrafts.size > 1) {
                                                IconButton(
                                                    onClick = { subjectDrafts.removeAt(idx) },
                                                    modifier = Modifier.size(28.dp)
                                                ) {
                                                    Icon(
                                                        Icons.Rounded.DeleteOutline,
                                                        contentDescription = "Hapus baris",
                                                        tint = JejakColors.Error,
                                                        modifier = Modifier.size(16.dp)
                                                    )
                                                }
                                            }
                                        }
                                        OutlinedTextField(
                                            value = draft.subjectName,
                                            onValueChange = { next ->
                                                subjectDrafts[idx] = draft.copy(subjectName = next)
                                            },
                                            modifier = Modifier.fillMaxWidth(),
                                            label = { Text("Mata Pelajaran (contoh: PJOK)") },
                                            singleLine = true,
                                            shape = RoundedCornerShape(12.dp),
                                            colors = fieldColors
                                        )
                                        OutlinedTextField(
                                            value = draft.className,
                                            onValueChange = { next ->
                                                subjectDrafts[idx] = draft.copy(
                                                    className = next,
                                                    gradeLevel = inferGradeFromClassName(next, draft.gradeLevel)
                                                )
                                            },
                                            modifier = Modifier.fillMaxWidth(),
                                            label = { Text("Nama Kelas (contoh: 4A)") },
                                            singleLine = true,
                                            shape = RoundedCornerShape(12.dp),
                                            colors = fieldColors
                                        )
                                        Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                            (1..6).forEach { g ->
                                                FilterChip(
                                                    selected = draft.gradeLevel == g,
                                                    onClick = {
                                                        subjectDrafts[idx] = draft.copy(gradeLevel = g)
                                                    },
                                                    label = { Text("$g", fontSize = 11.5.sp) }
                                                )
                                            }
                                        }
                                    }
                                }

                                OutlinedButton(
                                    onClick = {
                                        val lastSubject = subjectDrafts.lastOrNull()?.subjectName.orEmpty()
                                        subjectDrafts.add(SubjectClassDraft(subjectName = lastSubject))
                                    },
                                    shape = CircleShape,
                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                                    modifier = Modifier.height(36.dp)
                                ) {
                                    Icon(Icons.Rounded.Add, contentDescription = null, modifier = Modifier.size(15.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Tambah Kelas Bidang", fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold)
                                }
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(2.dp))

                Button(
                    onClick = { if (isRegisterMode) submitRegister() else submitLogin() },
                    enabled = !loading,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                    shape = CircleShape,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = JejakColors.Primary,
                        contentColor = JejakColors.OnPrimary
                    )
                ) {
                    if (loading) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(20.dp),
                            strokeWidth = 2.dp,
                            color = JejakColors.OnPrimary
                        )
                    } else {
                        Text(
                            text = if (isRegisterMode) "Buat Akun & Masuk" else "Masuk Sekarang",
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun AuthModePill(
    label: String,
    selected: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Box(
        modifier = modifier
            .clip(CircleShape)
            .background(if (selected) JejakColors.Primary else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(vertical = 9.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = label,
            fontSize = 12.5.sp,
            fontWeight = FontWeight.Bold,
            textAlign = TextAlign.Center,
            color = if (selected) JejakColors.OnPrimary else JejakColors.OnSurfaceVariant
        )
    }
}
