package id.sch.sdn1.absensi.ui.screens

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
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
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.FamilyRestroom
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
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
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.sch.sdn1.absensi.data.model.ParentLinkedStudent
import id.sch.sdn1.absensi.data.model.ParentProfile
import id.sch.sdn1.absensi.data.model.RegisterClassInput
import id.sch.sdn1.absensi.data.model.RegisterParentRequest
import id.sch.sdn1.absensi.data.model.RegisterRequest
import id.sch.sdn1.absensi.data.model.TeacherClass
import id.sch.sdn1.absensi.data.model.TeacherProfile
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.ui.theme.JejakColors
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private val InputFillColor = Color(0xFFF3F4F6)
private val MintDotColor = Color(0xFF2DD4BF)
private val SubtleLineColor = Color(0xFFE5E7EB)

private data class SubjectClassDraft(
    val subjectName: String = "",
    val className: String = "",
    val gradeLevel: Int = 1
)

private fun inferGradeFromClassName(className: String, current: Int): Int {
    val digit = className.firstOrNull { it in '1'..'6' }?.digitToIntOrNull()
    return digit ?: current
}

private enum class LoginPortalRole {
    NONE,
    TEACHER,
    PARENT
}

@Composable
fun LoginScreen(
    repository: AttendanceRepository,
    initialBannerError: String?,
    onLoginSuccess: (TeacherProfile, List<TeacherClass>) -> Unit,
    onParentLoginSuccess: (ParentProfile, ParentLinkedStudent) -> Unit
) {
    val scope = rememberCoroutineScope()
    var selectedRole by remember { mutableStateOf(LoginPortalRole.NONE) }
    var isRegisterMode by remember { mutableStateOf(false) }

    // 01: Scale + Fade splash-to-login animation
    var showSplashOverlay by remember { mutableStateOf(true) }
    val logoScale = remember { Animatable(0.55f) }
    val logoAlpha = remember { Animatable(0f) }
    val backdropAlpha = remember { Animatable(1f) }

    LaunchedEffect(Unit) {
        launch { logoAlpha.animateTo(1f, tween(340, easing = FastOutSlowInEasing)) }
        logoScale.animateTo(1.06f, tween(380, easing = FastOutSlowInEasing))
        logoScale.animateTo(1f, tween(180, easing = FastOutSlowInEasing))
        delay(120L)
        launch { logoScale.animateTo(2.8f, tween(520, easing = FastOutSlowInEasing)) }
        launch { logoAlpha.animateTo(0f, tween(460, easing = FastOutSlowInEasing)) }
        backdropAlpha.animateTo(0f, tween(540, easing = FastOutSlowInEasing))
        showSplashOverlay = false
    }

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

    // Parent registration fields
    var parentNis by remember { mutableStateOf("") }
    var parentWaNumber by remember { mutableStateOf("") }

    var loading by remember { mutableStateOf(false) }
    var errorMsg by remember(initialBannerError) { mutableStateOf(initialBannerError) }

    fun submitLogin() {
        val cleanUser = username.trim()
        if (cleanUser.isEmpty() || password.isEmpty()) {
            errorMsg = "Masukkan username dan kata sandi dengan benar."
            return
        }
        val expectedRole = if (selectedRole == LoginPortalRole.PARENT) "PARENT" else "TEACHER"
        scope.launch {
            loading = true
            errorMsg = null
            when (val res = repository.login(cleanUser, password, expectedRole = expectedRole)) {
                is RepoResult.Success -> {
                    if (res.data.accountType == "PARENT") {
                        val parent = res.data.parent
                        val student = res.data.student
                        if (parent == null || student == null) {
                            errorMsg = "Data anak untuk akun Wali Murid tidak ditemukan."
                        } else {
                            onParentLoginSuccess(parent, student)
                        }
                    } else {
                        val teacher = res.data.teacher
                        if (teacher == null) {
                            errorMsg = "Profil guru tidak ditemukan pada respons server."
                        } else {
                            onLoginSuccess(teacher, res.data.classes)
                        }
                    }
                }
                is RepoResult.Error -> errorMsg = res.message
            }
            loading = false
        }
    }

    fun submitParentRegister() {
        val cleanNis = parentNis.trim()
        val cleanWa = parentWaNumber.trim()
        val cleanName = fullName.trim()
        val cleanEmail = email.trim()
        val cleanUser = username.trim().replace(Regex("\\s+"), " ")

        if (cleanNis.length < 3 || cleanNis.contains(" ")) {
            errorMsg = "Masukkan NIS siswa yang valid (minimal 3 karakter tanpa spasi)."
            return
        }
        if (cleanWa.length < 9) {
            errorMsg = "Masukkan nomor WhatsApp wali yang terdaftar di sekolah."
            return
        }
        if (cleanName.length < 2) {
            errorMsg = "Nama lengkap wali murid minimal 2 karakter."
            return
        }
        if (!cleanEmail.contains("@") || !cleanEmail.contains(".")) {
            errorMsg = "Masukkan alamat email yang valid."
            return
        }
        if (cleanUser.contains("@") || cleanUser.length < 4) {
            errorMsg = "Username minimal 4 karakter, boleh spasi, dan tanpa tanda @."
            return
        }
        if (password.length < 6) {
            errorMsg = "Kata sandi minimal 6 karakter."
            return
        }

        scope.launch {
            loading = true
            errorMsg = null
            val request = RegisterParentRequest(
                nis = cleanNis,
                parentWaNumber = cleanWa,
                fullName = cleanName,
                email = cleanEmail,
                username = cleanUser,
                password = password
            )
            when (val res = repository.registerParent(request)) {
                is RepoResult.Success -> {
                    val parent = res.data.parent
                    val student = res.data.student
                    if (parent == null || student == null) {
                        errorMsg = "Akun diaktivasi, tetapi data anak belum termuat."
                    } else {
                        onParentLoginSuccess(parent, student)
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

    val fieldColors = TextFieldDefaults.colors(
        focusedContainerColor = InputFillColor,
        unfocusedContainerColor = InputFillColor,
        disabledContainerColor = InputFillColor,
        focusedIndicatorColor = Color.Transparent,
        unfocusedIndicatorColor = Color.Transparent,
        disabledIndicatorColor = Color.Transparent,
        cursorColor = JejakColors.Primary
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.White)
    ) {
        // Minimalist White Login / Register Screen
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 24.dp, vertical = 28.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // Left-Aligned Brand Header
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    BrandBadge(size = 46.dp, textSize = 18.sp)
                    Column {
                        Text(
                            text = "Jejak Absen",
                            fontSize = 19.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = Color(0xFF0F172A)
                        )
                        Text(
                            text = "SISTEM KEHADIRAN SD",
                            fontSize = 9.5.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 1.sp,
                            color = Color(0xFF94A3B8)
                        )
                    }
                }

                Spacer(modifier = Modifier.height(14.dp))

                if (selectedRole == LoginPortalRole.NONE) {
                    // Role Picker Home Screen (Android App Only)
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            text = "Pilih cara masuk",
                            fontSize = 27.sp,
                            fontWeight = FontWeight.ExtraBold,
                            letterSpacing = (-0.5).sp,
                            color = Color(0xFF0F172A)
                        )
                        Text(
                            text = "Silakan pilih peran Anda untuk mengakses fitur yang sesuai di aplikasi Jejak Absen.",
                            fontSize = 13.5.sp,
                            lineHeight = 19.sp,
                            color = Color(0xFF64748B)
                        )
                    }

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

                    Spacer(modifier = Modifier.height(8.dp))

                    RoleOptionCard(
                        title = "Masuk sebagai Guru",
                        subtitle = "Scan kartu siswa, input absensi kelas, rekap bulanan, dan kelola pengajuan izin.",
                        icon = Icons.Rounded.School,
                        accentBg = JejakColors.PrimaryContainer,
                        accentColor = JejakColors.Primary,
                        onClick = {
                            selectedRole = LoginPortalRole.TEACHER
                            isRegisterMode = false
                            errorMsg = null
                        }
                    )

                    RoleOptionCard(
                        title = "Masuk sebagai Wali Murid",
                        subtitle = "Pantau kehadiran anak hari ini, lihat rekap bulanan, ajukan izin/sakit, dan info sekolah.",
                        icon = Icons.Rounded.FamilyRestroom,
                        accentBg = Color(0xFFE0F2FE),
                        accentColor = Color(0xFF0369A1),
                        onClick = {
                            selectedRole = LoginPortalRole.PARENT
                            isRegisterMode = false
                            errorMsg = null
                        }
                    )
                } else {
                // Back to role picker
                Row(
                    modifier = Modifier
                        .clip(CircleShape)
                        .clickable {
                            selectedRole = LoginPortalRole.NONE
                            isRegisterMode = false
                            errorMsg = null
                        }
                        .padding(vertical = 4.dp, horizontal = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                        contentDescription = "Ganti peran",
                        tint = if (selectedRole == LoginPortalRole.PARENT) Color(0xFF0369A1) else JejakColors.Primary,
                        modifier = Modifier.size(16.dp)
                    )
                    Text(
                        text = "Ganti pilihan peran",
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (selectedRole == LoginPortalRole.PARENT) Color(0xFF0369A1) else JejakColors.Primary
                    )
                }

                // Heading Block
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    val isParent = selectedRole == LoginPortalRole.PARENT
                    Text(
                        text = when {
                            isParent && isRegisterMode -> "Aktivasi akun wali murid"
                            isParent -> "Portal Wali Murid"
                            isRegisterMode -> "Buat akun guru"
                            else -> "Masuk sebagai Guru"
                        },
                        fontSize = 26.sp,
                        fontWeight = FontWeight.ExtraBold,
                        letterSpacing = (-0.5).sp,
                        color = Color(0xFF0F172A)
                    )
                    Text(
                        text = when {
                            isParent && isRegisterMode -> "Verifikasi menggunakan NIS dan nomor WhatsApp wali yang terdaftar di sekolah."
                            isParent -> "Pantau kehadiran anak dan ajukan izin langsung dari aplikasi."
                            isRegisterMode -> "Isi data akun & kelas mengajar secara manual, langsung tersinkron."
                            else -> "Masuk dengan akun guru untuk melanjutkan"
                        },
                        fontSize = 13.5.sp,
                        lineHeight = 19.sp,
                        color = Color(0xFF64748B)
                    )
                }

                Spacer(modifier = Modifier.height(6.dp))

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

                if (isRegisterMode && selectedRole == LoginPortalRole.PARENT) {
                    TextField(
                        value = parentNis,
                        onValueChange = { parentNis = it },
                        modifier = Modifier.fillMaxWidth(),
                        placeholder = { Text("NIS Anak (contoh: 20260101)", fontSize = 13.5.sp) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Number,
                            imeAction = ImeAction.Next
                        ),
                        colors = fieldColors
                    )

                    TextField(
                        value = parentWaNumber,
                        onValueChange = { parentWaNumber = it },
                        modifier = Modifier.fillMaxWidth(),
                        placeholder = { Text("Nomor WA Wali Terdaftar (0812...)", fontSize = 13.5.sp) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Phone,
                            imeAction = ImeAction.Next
                        ),
                        colors = fieldColors
                    )

                    TextField(
                        value = fullName,
                        onValueChange = { fullName = it },
                        modifier = Modifier.fillMaxWidth(),
                        placeholder = { Text("Nama Lengkap Wali Murid", fontSize = 13.5.sp) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
                        colors = fieldColors
                    )

                    TextField(
                        value = email,
                        onValueChange = { email = it },
                        modifier = Modifier.fillMaxWidth(),
                        placeholder = { Text("Email (untuk pemulihan akun)", fontSize = 13.5.sp) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Email,
                            imeAction = ImeAction.Next
                        ),
                        colors = fieldColors
                    )
                }

                if (isRegisterMode && selectedRole == LoginPortalRole.TEACHER) {
                    TextField(
                        value = fullName,
                        onValueChange = { fullName = it },
                        modifier = Modifier.fillMaxWidth(),
                        placeholder = { Text("Nama Lengkap Guru (contoh: Siti Rahma, S.Pd)", fontSize = 13.5.sp) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
                        colors = fieldColors
                    )

                    TextField(
                        value = email,
                        onValueChange = { email = it },
                        modifier = Modifier.fillMaxWidth(),
                        placeholder = { Text("Email (contoh@sekolah.sch.id)", fontSize = 13.5.sp) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Email,
                            imeAction = ImeAction.Next
                        ),
                        colors = fieldColors
                    )
                }

                TextField(
                    value = username,
                    onValueChange = { username = it },
                    modifier = Modifier.fillMaxWidth(),
                    placeholder = {
                        Text(
                            text = when {
                                isRegisterMode && selectedRole == LoginPortalRole.PARENT -> "Username Wali (min 4 karakter)"
                                isRegisterMode -> "Username (min 12 karakter, boleh spasi)"
                                else -> "Username atau Email"
                            },
                            fontSize = 13.5.sp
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

                TextField(
                    value = password,
                    onValueChange = { password = it },
                    modifier = Modifier.fillMaxWidth(),
                    placeholder = { Text("Kata Sandi", fontSize = 13.5.sp) },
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
                                contentDescription = "Tampilkan sandi",
                                tint = Color(0xFF64748B)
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

                if (!isRegisterMode) {
                    Text(
                        text = "Lupa kata sandi? Hubungi Admin",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = JejakColors.Primary,
                        textAlign = TextAlign.End,
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                if (isRegisterMode && selectedRole == LoginPortalRole.TEACHER) {
                    TextField(
                        value = registrationCode,
                        onValueChange = { registrationCode = it },
                        modifier = Modifier.fillMaxWidth(),
                        placeholder = { Text("Kode Sekolah (dari Admin)", fontSize = 13.5.sp) },
                        singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        colors = fieldColors
                    )

                    Text(
                        text = "Kategori Guru",
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFF0F172A)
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
                                .border(1.dp, SubtleLineColor, RoundedCornerShape(16.dp)),
                            shape = RoundedCornerShape(16.dp),
                            color = Color(0xFFF9FAFB)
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
                                TextField(
                                    value = homeroomClassName,
                                    onValueChange = { next ->
                                        homeroomClassName = next
                                        homeroomGrade = inferGradeFromClassName(next, homeroomGrade)
                                    },
                                    modifier = Modifier.fillMaxWidth(),
                                    placeholder = { Text("Nama Kelas Wali (contoh: 4A)", fontSize = 13.sp) },
                                    singleLine = true,
                                    shape = RoundedCornerShape(12.dp),
                                    colors = fieldColors
                                )
                                Text(
                                    text = "Tingkat Kelas",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = Color(0xFF64748B)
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
                                .border(1.dp, SubtleLineColor, RoundedCornerShape(16.dp)),
                            shape = RoundedCornerShape(16.dp),
                            color = Color(0xFFF9FAFB)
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
                                            .background(Color.White)
                                            .border(1.dp, SubtleLineColor, RoundedCornerShape(12.dp))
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
                                                color = Color(0xFF64748B)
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
                                        TextField(
                                            value = draft.subjectName,
                                            onValueChange = { next ->
                                                subjectDrafts[idx] = draft.copy(subjectName = next)
                                            },
                                            modifier = Modifier.fillMaxWidth(),
                                            placeholder = { Text("Mata Pelajaran (contoh: PJOK)", fontSize = 13.sp) },
                                            singleLine = true,
                                            shape = RoundedCornerShape(12.dp),
                                            colors = fieldColors
                                        )
                                        TextField(
                                            value = draft.className,
                                            onValueChange = { next ->
                                                subjectDrafts[idx] = draft.copy(
                                                    className = next,
                                                    gradeLevel = inferGradeFromClassName(next, draft.gradeLevel)
                                                )
                                            },
                                            modifier = Modifier.fillMaxWidth(),
                                            placeholder = { Text("Nama Kelas (contoh: 4A)", fontSize = 13.sp) },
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

                Spacer(modifier = Modifier.height(6.dp))

                Button(
                    onClick = {
                        when {
                            isRegisterMode && selectedRole == LoginPortalRole.PARENT -> submitParentRegister()
                            isRegisterMode -> submitRegister()
                            else -> submitLogin()
                        }
                    },
                    enabled = !loading,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp),
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (selectedRole == LoginPortalRole.PARENT) Color(0xFF0369A1) else JejakColors.Primary,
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
                            text = when {
                                isRegisterMode && selectedRole == LoginPortalRole.PARENT -> "Aktivasi & Masuk"
                                isRegisterMode -> "Buat Akun & Masuk"
                                else -> "Masuk Sekarang"
                            },
                            fontSize = 14.5.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
                }
            }

            // Minimal Footer Mode Switch
            if (selectedRole != LoginPortalRole.NONE) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 28.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        HorizontalDivider(modifier = Modifier.weight(1f), color = SubtleLineColor)
                        Text(text = "atau", fontSize = 11.5.sp, color = Color(0xFF94A3B8))
                        HorizontalDivider(modifier = Modifier.weight(1f), color = SubtleLineColor)
                    }

                    Row(
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        val isParent = selectedRole == LoginPortalRole.PARENT
                        Text(
                            text = when {
                                isRegisterMode -> "Sudah punya akun? "
                                isParent -> "Belum aktivasi akun wali? "
                                else -> "Belum punya akun guru? "
                            },
                            fontSize = 13.sp,
                            color = Color(0xFF64748B)
                        )
                        Text(
                            text = when {
                                isRegisterMode -> "Masuk di sini"
                                isParent -> "Aktivasi sekarang"
                                else -> "Buat akun baru"
                            },
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (isParent) Color(0xFF0369A1) else JejakColors.Primary,
                            modifier = Modifier.clickable {
                                isRegisterMode = !isRegisterMode
                                errorMsg = null
                            }
                        )
                    }
                }
            } else {
                Text(
                    text = "Portal Admin sekolah hanya tersedia melalui browser web.",
                    fontSize = 11.5.sp,
                    color = Color(0xFF94A3B8),
                    textAlign = TextAlign.Center,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 24.dp)
                )
            }
        }

        // Animation #01 Overlay: Scale + Fade
        if (showSplashOverlay) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .graphicsLayer { alpha = backdropAlpha.value }
                    .background(Color.White),
                contentAlignment = Alignment.Center
            ) {
                Column(
                    modifier = Modifier.graphicsLayer {
                        scaleX = logoScale.value
                        scaleY = logoScale.value
                        alpha = logoAlpha.value
                    },
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    BrandBadge(size = 72.dp, textSize = 27.sp)
                    Text(
                        text = "Jejak Absen",
                        fontSize = 20.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = Color(0xFF0F172A)
                    )
                }
            }
        }
    }
}

@Composable
private fun RoleOptionCard(
    title: String,
    subtitle: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    accentBg: Color,
    accentColor: Color,
    onClick: () -> Unit
) {
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .border(1.2.dp, SubtleLineColor, RoundedCornerShape(18.dp))
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(18.dp),
        color = Color(0xFFFCFCFD)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 18.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(accentBg),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = accentColor,
                    modifier = Modifier.size(25.dp)
                )
            }
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                Text(
                    text = title,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = Color(0xFF0F172A)
                )
                Text(
                    text = subtitle,
                    fontSize = 12.sp,
                    lineHeight = 16.5.sp,
                    color = Color(0xFF64748B)
                )
            }
            Icon(
                imageVector = Icons.AutoMirrored.Rounded.ArrowForward,
                contentDescription = null,
                tint = accentColor,
                modifier = Modifier.size(18.dp)
            )
        }
    }
}

@Composable
private fun BrandBadge(
    size: androidx.compose.ui.unit.Dp,
    textSize: androidx.compose.ui.unit.TextUnit
) {
    Box(
        modifier = Modifier
            .size(size)
            .clip(RoundedCornerShape(size * 0.28f))
            .background(JejakColors.Primary),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = "JA",
            fontSize = textSize,
            fontWeight = FontWeight.Black,
            color = Color.White,
            letterSpacing = (-0.5).sp
        )
        Box(
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(top = size * 0.16f, end = size * 0.16f)
                .size(size * 0.14f)
                .clip(CircleShape)
                .background(MintDotColor)
        )
    }
}
