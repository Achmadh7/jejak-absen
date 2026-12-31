package id.sch.sdn1.absensi.ui.screens

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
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
import androidx.compose.runtime.DisposableEffect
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
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import id.sch.sdn1.absensi.R
import id.sch.sdn1.absensi.data.model.ParentLinkedStudent
import id.sch.sdn1.absensi.data.model.ParentProfile
import id.sch.sdn1.absensi.data.model.RegisterClassInput
import id.sch.sdn1.absensi.data.model.RegisterParentRequest
import id.sch.sdn1.absensi.data.model.RegisterRequest
import id.sch.sdn1.absensi.data.model.TeacherClass
import id.sch.sdn1.absensi.data.model.TeacherProfile
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.ui.components.LoginHero3D
import id.sch.sdn1.absensi.ui.theme.InterFontFamily
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.ui.theme.couiScreenTransition
import io.github.suqi8.coui.kmp.basic.Checkbox as CouiCheckbox
import io.github.suqi8.coui.kmp.basic.SegmentButton
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private val A02CanvasColor = Color(0xFFF8F6F5)
private val FormCanvasColor: Color get() = JejakColors.Surface
private val SubtleLineColor: Color get() = JejakColors.OutlineVariant
private val LabelTextColor: Color get() = JejakColors.OnSurfaceVariantStrong
private val SectionTitleColor: Color get() = JejakColors.OnSurfaceVariant

private tailrec fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}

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

    var username by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var keepLoggedIn by remember { mutableStateOf(true) }

    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var registrationCode by remember { mutableStateOf("") }
    var roleCategory by remember { mutableStateOf("HOMEROOM") } // HOMEROOM | SUBJECT | BOTH
    var homeroomClassName by remember { mutableStateOf("") }
    var homeroomGrade by remember { mutableIntStateOf(1) }
    val subjectDrafts = remember { mutableStateListOf(SubjectClassDraft()) }

    var parentNis by remember { mutableStateOf("") }
    var parentWaNumber by remember { mutableStateOf("") }

    var loading by remember { mutableStateOf(false) }
    var errorMsg by remember(initialBannerError) { mutableStateOf(initialBannerError) }

    BackHandler(enabled = selectedRole != LoginPortalRole.NONE) {
        if (isRegisterMode) {
            isRegisterMode = false
        } else {
            selectedRole = LoginPortalRole.NONE
        }
        errorMsg = null
    }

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
            when (
                val res = repository.login(
                    cleanUser,
                    password,
                    expectedRole = expectedRole,
                    keepLoggedIn = keepLoggedIn
                )
            ) {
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
        if (cleanUser.contains("@") || cleanUser.length < 4) {
            errorMsg = "Username minimal 4 karakter, boleh ada spasi, dan tidak menggunakan @."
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

    // Step ordering drives directional slide animation: 0 (Role) <-> 1 (Login) <-> 2 (Register)
    val screenStep = when {
        selectedRole == LoginPortalRole.NONE -> 0
        !isRegisterMode -> 1
        else -> 2
    }

    val context = LocalContext.current
    val view = LocalView.current
    val isImeVisible = WindowInsets.ime.getBottom(LocalDensity.current) > 0

    LaunchedEffect(screenStep) {
        val window = context.findActivity()?.window ?: return@LaunchedEffect
        val controller = WindowCompat.getInsetsController(window, view)
        controller.isAppearanceLightStatusBars = true
        controller.isAppearanceLightNavigationBars = true
    }

    DisposableEffect(Unit) {
        onDispose {
            val window = context.findActivity()?.window ?: return@onDispose
            val controller = WindowCompat.getInsetsController(window, view)
            controller.isAppearanceLightStatusBars = true
            controller.isAppearanceLightNavigationBars = true
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(A02CanvasColor)
    ) {
        AnimatedContent(
            targetState = screenStep,
            transitionSpec = { couiScreenTransition(forward = targetState > initialState) },
            modifier = Modifier.fillMaxSize(),
            label = "login_step_transition"
        ) { step ->
            val scrollState = rememberScrollState()

            when (step) {
                0 -> {
                    BoxWithConstraints(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(A02CanvasColor)
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .verticalScroll(scrollState)
                                .heightIn(min = maxHeight)
                                .statusBarsPadding()
                                .navigationBarsPadding()
                                .padding(horizontal = 24.dp)
                                .padding(top = 24.dp, bottom = 52.dp),
                            verticalArrangement = Arrangement.Center,
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            LoginHero3D(compact = false)

                            Spacer(modifier = Modifier.height(14.dp))

                            Text(
                                text = "SDS KUSUMA BANGSA II",
                                fontSize = 20.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = JejakColors.OnSurface,
                                textAlign = TextAlign.Center
                            )

                            Spacer(modifier = Modifier.height(28.dp))

                            if (!errorMsg.isNullOrBlank()) {
                                ErrorBanner(message = errorMsg!!)
                                Spacer(modifier = Modifier.height(14.dp))
                            }

                            Button(
                                onClick = {
                                    selectedRole = LoginPortalRole.TEACHER
                                    isRegisterMode = false
                                    errorMsg = null
                                },
                                shape = CircleShape,
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = JejakColors.Primary,
                                    contentColor = JejakColors.OnPrimary
                                ),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(52.dp)
                            ) {
                                Text(
                                    text = "Masuk sebagai Guru",
                                    fontSize = 14.5.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }

                            Spacer(modifier = Modifier.height(12.dp))

                            OutlinedButton(
                                onClick = {
                                    selectedRole = LoginPortalRole.PARENT
                                    isRegisterMode = false
                                    errorMsg = null
                                },
                                shape = CircleShape,
                                border = BorderStroke(1.dp, JejakColors.Primary),
                                colors = ButtonDefaults.outlinedButtonColors(
                                    containerColor = Color.White,
                                    contentColor = JejakColors.OnPrimaryContainer
                                ),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(52.dp)
                            ) {
                                Text(
                                    text = "Masuk sebagai Wali Murid",
                                    fontSize = 14.5.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }
                }

                1 -> {
                    val isParent = selectedRole == LoginPortalRole.PARENT
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(A02CanvasColor)
                            .statusBarsPadding()
                            .navigationBarsPadding()
                            .imePadding()
                            .verticalScroll(scrollState)
                    ) {
                        LightStepTopBar(
                            backLabel = "Kembali",
                            badgeLabel = if (isParent) "Wali Murid" else "Guru",
                            onBack = {
                                selectedRole = LoginPortalRole.NONE
                                isRegisterMode = false
                                errorMsg = null
                            }
                        )

                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 24.dp)
                                .padding(top = 6.dp, bottom = 24.dp),
                            verticalArrangement = Arrangement.spacedBy(14.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            AnimatedVisibility(
                                visible = !isImeVisible,
                                enter = expandVertically() + fadeIn(),
                                exit = shrinkVertically() + fadeOut()
                            ) {
                                LoginHero3D(compact = true)
                            }

                            Text(
                                text = if (isParent) "Masuk Wali Murid" else "Masuk Guru",
                                fontSize = 20.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = JejakColors.OnSurface,
                                textAlign = TextAlign.Center
                            )

                            if (!errorMsg.isNullOrBlank()) {
                                ErrorBanner(message = errorMsg!!)
                            }

                            Surface(
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(24.dp),
                                color = JejakColors.SurfaceContainer
                            ) {
                                Column(
                                    modifier = Modifier.padding(16.dp),
                                    verticalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    LabeledField(
                                        label = "Username atau Email",
                                        value = username,
                                        onValueChange = { username = it },
                                        placeholder = if (isParent) "wali_budi" else "kentung",
                                        surfaceColor = FormCanvasColor,
                                        imeAction = ImeAction.Next
                                    )
                                    LabeledField(
                                        label = "Kata Sandi",
                                        value = password,
                                        onValueChange = { password = it },
                                        placeholder = "Masukkan kata sandi",
                                        surfaceColor = FormCanvasColor,
                                        keyboardType = KeyboardType.Password,
                                        imeAction = ImeAction.Done,
                                        onDone = { submitLogin() },
                                        isPassword = true,
                                        showPassword = showPassword,
                                        onTogglePassword = { showPassword = !showPassword }
                                    )
                                }
                            }

                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 2.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Row(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(10.dp))
                                        .clickable(role = Role.Checkbox) { keepLoggedIn = !keepLoggedIn }
                                        .padding(end = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    CouiCheckbox(
                                        state = if (keepLoggedIn) ToggleableState.On else ToggleableState.Off,
                                        onClick = { keepLoggedIn = !keepLoggedIn },
                                        modifier = Modifier.padding(end = 8.dp)
                                    )
                                    Text(
                                        text = "Tetap login",
                                        fontSize = 12.5.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = LabelTextColor
                                    )
                                }
                                Text(
                                    text = "Lupa sandi? Hubungi Admin",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = JejakColors.Primary,
                                    textAlign = TextAlign.End
                                )
                            }

                            PrimaryAuthButton(
                                label = "Masuk Sekarang",
                                loading = loading,
                                onClick = { submitLogin() }
                            )

                            ModeSwitchLink(
                                prefix = if (isParent) "Belum aktivasi akun? " else "Belum punya akun guru? ",
                                actionLabel = if (isParent) "Aktivasi Wali" else "Daftar",
                                onClick = {
                                    isRegisterMode = true
                                    errorMsg = null
                                }
                            )
                        }
                    }
                }

                else -> {
                    val isParent = selectedRole == LoginPortalRole.PARENT
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(A02CanvasColor)
                            .statusBarsPadding()
                            .navigationBarsPadding()
                            .imePadding()
                            .verticalScroll(scrollState)
                    ) {
                        LightStepTopBar(
                            backLabel = "Kembali",
                            badgeLabel = if (isParent) "Akun Wali" else "Akun Guru",
                            onBack = {
                                isRegisterMode = false
                                errorMsg = null
                            }
                        )
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 20.dp)
                                .padding(top = 4.dp, bottom = 18.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                Text(
                                    text = if (isParent) "Aktivasi Wali Murid" else "Buat Akun Guru",
                                    fontSize = 22.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = JejakColors.OnSurface
                                )
                                Text(
                                    text = if (isParent) {
                                        "Cocokkan NIS dan nomor WA anak yang terdaftar."
                                    } else {
                                        "Lengkapi profil, akun login, dan kelas yang diampu."
                                    },
                                    fontSize = 13.sp,
                                    lineHeight = 18.sp,
                                    color = SectionTitleColor
                                )
                            }

                        if (!errorMsg.isNullOrBlank()) {
                            ErrorBanner(message = errorMsg!!)
                        }

                        if (isParent) {
                            FormGroupCard(title = "Verifikasi Anak") {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    LabeledField(
                                        label = "NIS Anak",
                                        value = parentNis,
                                        onValueChange = { parentNis = it },
                                        placeholder = "20260101",
                                        modifier = Modifier.weight(1f),
                                        keyboardType = KeyboardType.Number,
                                        imeAction = ImeAction.Next
                                    )
                                    LabeledField(
                                        label = "No. WA Wali",
                                        value = parentWaNumber,
                                        onValueChange = { parentWaNumber = it },
                                        placeholder = "0812...",
                                        modifier = Modifier.weight(1f),
                                        keyboardType = KeyboardType.Phone,
                                        imeAction = ImeAction.Next
                                    )
                                }
                            }

                            FormGroupCard(title = "Data & Akun Wali") {
                                LabeledField(
                                    label = "Nama Lengkap Wali",
                                    value = fullName,
                                    onValueChange = { fullName = it },
                                    placeholder = "Nama sesuai data sekolah",
                                    imeAction = ImeAction.Next
                                )
                                LabeledField(
                                    label = "Email Pemulihan",
                                    value = email,
                                    onValueChange = { email = it },
                                    placeholder = "nama@email.com",
                                    keyboardType = KeyboardType.Email,
                                    imeAction = ImeAction.Next
                                )
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    LabeledField(
                                        label = "Username",
                                        value = username,
                                        onValueChange = { username = it },
                                        placeholder = "Min 4 karakter",
                                        modifier = Modifier.weight(1f),
                                        imeAction = ImeAction.Next
                                    )
                                    LabeledField(
                                        label = "Kata Sandi",
                                        value = password,
                                        onValueChange = { password = it },
                                        placeholder = "Min 6 karakter",
                                        modifier = Modifier.weight(1f),
                                        keyboardType = KeyboardType.Password,
                                        imeAction = ImeAction.Done,
                                        onDone = { submitParentRegister() },
                                        isPassword = true,
                                        showPassword = showPassword,
                                        onTogglePassword = { showPassword = !showPassword }
                                    )
                                }
                            }
                        } else {
                            FormGroupCard(title = "Data & Akun Guru") {
                                LabeledField(
                                    label = "Nama Lengkap",
                                    value = fullName,
                                    onValueChange = { fullName = it },
                                    placeholder = "Siti Rahma, S.Pd",
                                    imeAction = ImeAction.Next
                                )
                                LabeledField(
                                    label = "Email",
                                    value = email,
                                    onValueChange = { email = it },
                                    placeholder = "nama@sekolah.sch.id",
                                    keyboardType = KeyboardType.Email,
                                    imeAction = ImeAction.Next
                                )
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    LabeledField(
                                        label = "Username",
                                        value = username,
                                        onValueChange = { username = it },
                                        placeholder = "Min 4 karakter",
                                        modifier = Modifier.weight(1f),
                                        imeAction = ImeAction.Next
                                    )
                                    LabeledField(
                                        label = "Kata Sandi",
                                        value = password,
                                        onValueChange = { password = it },
                                        placeholder = "Min 6 karakter",
                                        modifier = Modifier.weight(1f),
                                        keyboardType = KeyboardType.Password,
                                        imeAction = ImeAction.Next,
                                        isPassword = true,
                                        showPassword = showPassword,
                                        onTogglePassword = { showPassword = !showPassword }
                                    )
                                }
                                LabeledField(
                                    label = "Kode Sekolah (dari Admin)",
                                    value = registrationCode,
                                    onValueChange = { registrationCode = it },
                                    placeholder = "Masukkan kode sekolah",
                                    imeAction = ImeAction.Next
                                )
                            }

                            FormGroupCard(title = "Kelas Mengajar") {
                                CouiSegmentedRow(
                                    options = listOf(
                                        "HOMEROOM" to "Wali Kelas",
                                        "SUBJECT" to "Bidang",
                                        "BOTH" to "Keduanya"
                                    ),
                                    selectedKey = roleCategory,
                                    onSelect = { roleCategory = it }
                                )

                                if (roleCategory == "HOMEROOM" || roleCategory == "BOTH") {
                                    if (roleCategory == "BOTH") {
                                        Text(
                                            text = "Wali Kelas",
                                            fontSize = 11.5.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = JejakColors.Primary
                                        )
                                    }
                                    LabeledField(
                                        label = "Nama Kelas Wali",
                                        value = homeroomClassName,
                                        onValueChange = { next ->
                                            homeroomClassName = next
                                            homeroomGrade = inferGradeFromClassName(next, homeroomGrade)
                                        },
                                        placeholder = "Contoh: 4A",
                                        imeAction = ImeAction.Next
                                    )
                                    Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                        Text(
                                            text = "Tingkat Kelas (1–6)",
                                            fontSize = 11.5.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = LabelTextColor
                                        )
                                        GradeSelectorRow(
                                            selectedGrade = homeroomGrade,
                                            onSelect = { homeroomGrade = it }
                                        )
                                    }
                                }

                                if (roleCategory == "BOTH") {
                                    HorizontalDivider(color = SubtleLineColor)
                                }

                                if (roleCategory == "SUBJECT" || roleCategory == "BOTH") {
                                    Text(
                                        text = "Kelas Guru Bidang",
                                        fontSize = 11.5.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = JejakColors.Primary
                                    )

                                    subjectDrafts.forEachIndexed { idx, draft ->
                                        Column(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .clip(RoundedCornerShape(16.dp))
                                                .background(FormCanvasColor)
                                                .border(1.dp, SubtleLineColor, RoundedCornerShape(16.dp))
                                                .padding(10.dp),
                                            verticalArrangement = Arrangement.spacedBy(8.dp)
                                        ) {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Text(
                                                    text = "Kelas Bidang #${idx + 1}",
                                                    fontSize = 11.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    color = SectionTitleColor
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
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                                            ) {
                                                LabeledField(
                                                    label = "Mata Pelajaran",
                                                    value = draft.subjectName,
                                                    onValueChange = { next ->
                                                        subjectDrafts[idx] = draft.copy(subjectName = next)
                                                    },
                                                    placeholder = "PJOK",
                                                    modifier = Modifier.weight(1.2f),
                                                    surfaceColor = Color.White,
                                                    imeAction = ImeAction.Next
                                                )
                                                LabeledField(
                                                    label = "Kelas",
                                                    value = draft.className,
                                                    onValueChange = { next ->
                                                        subjectDrafts[idx] = draft.copy(
                                                            className = next,
                                                            gradeLevel = inferGradeFromClassName(next, draft.gradeLevel)
                                                        )
                                                    },
                                                    placeholder = "4A",
                                                    modifier = Modifier.weight(0.8f),
                                                    surfaceColor = Color.White,
                                                    imeAction = ImeAction.Next
                                                )
                                            }
                                            GradeSelectorRow(
                                                selectedGrade = draft.gradeLevel,
                                                onSelect = { subjectDrafts[idx] = draft.copy(gradeLevel = it) }
                                            )
                                        }
                                    }

                                    OutlinedButton(
                                        onClick = {
                                            val lastSubject = subjectDrafts.lastOrNull()?.subjectName.orEmpty()
                                            subjectDrafts.add(SubjectClassDraft(subjectName = lastSubject))
                                        },
                                        shape = CircleShape,
                                        border = androidx.compose.foundation.BorderStroke(1.dp, SubtleLineColor),
                                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 0.dp),
                                        modifier = Modifier.height(44.dp)
                                    ) {
                                        Icon(
                                            Icons.Rounded.Add,
                                            contentDescription = null,
                                            tint = JejakColors.Primary,
                                            modifier = Modifier.size(15.dp)
                                        )
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(
                                            "Tambah Kelas Bidang",
                                            fontSize = 11.5.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = JejakColors.Primary
                                        )
                                    }
                                }
                            }
                        }

                        Spacer(modifier = Modifier.height(2.dp))

                        PrimaryAuthButton(
                            label = if (isParent) "Aktivasi & Masuk" else "Buat Akun & Masuk",
                            loading = loading,
                            onClick = { if (isParent) submitParentRegister() else submitRegister() }
                        )

                        ModeSwitchLink(
                            prefix = if (isParent) "Sudah aktivasi? " else "Sudah punya akun? ",
                            actionLabel = "Masuk",
                            onClick = {
                                isRegisterMode = false
                                errorMsg = null
                            }
                        )
                        }
                    }
                }
            }
        }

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
                    Image(
                        painter = painterResource(id = R.drawable.school_logo),
                        contentDescription = "Logo SDS KUSUMA BANGSA II",
                        contentScale = ContentScale.Fit,
                        modifier = Modifier.size(92.dp)
                    )
                    Text(
                        text = "Jejak Absen",
                        fontSize = 20.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = JejakColors.OnSurface
                    )
                    Text(
                        text = "SDS KUSUMA BANGSA II",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = JejakColors.Primary
                    )
                }
            }
        }
    }
}

@Composable
private fun LightStepTopBar(
    backLabel: String,
    badgeLabel: String,
    onBack: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(
            modifier = Modifier
                .clip(CircleShape)
                .clickable(onClick = onBack)
                .padding(horizontal = 8.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Icon(
                imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                contentDescription = backLabel,
                tint = JejakColors.OnSurfaceVariantStrong,
                modifier = Modifier.size(18.dp)
            )
            Text(
                text = backLabel,
                fontSize = 13.5.sp,
                fontWeight = FontWeight.SemiBold,
                color = JejakColors.OnSurfaceVariantStrong
            )
        }
        Box(
            modifier = Modifier
                .clip(CircleShape)
                .background(JejakColors.PrimaryContainer)
                .padding(horizontal = 12.dp, vertical = 5.dp)
        ) {
            Text(
                text = badgeLabel,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                color = JejakColors.OnPrimaryContainer
            )
        }
    }
}

@Composable
private fun ErrorBanner(message: String) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(JejakColors.ErrorContainer)
            .padding(horizontal = 14.dp, vertical = 10.dp)
    ) {
        Text(
            text = message,
            fontSize = 12.5.sp,
            fontWeight = FontWeight.SemiBold,
            color = JejakColors.OnErrorContainer
        )
    }
}

@Composable
private fun PrimaryAuthButton(
    label: String,
    loading: Boolean,
    onClick: () -> Unit
) {
    Button(
        onClick = onClick,
        enabled = !loading,
        modifier = Modifier
            .fillMaxWidth()
            .height(50.dp),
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
                text = label,
                fontSize = 14.5.sp,
                fontWeight = FontWeight.Bold
            )
        }
    }
}

@Composable
private fun ModeSwitchLink(
    prefix: String,
    actionLabel: String,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = prefix,
            fontSize = 13.sp,
            color = SectionTitleColor
        )
        Text(
            text = actionLabel,
            fontSize = 13.sp,
            fontWeight = FontWeight.Bold,
            color = JejakColors.Primary,
            modifier = Modifier
                .clip(RoundedCornerShape(6.dp))
                .clickable(onClick = onClick)
                .padding(horizontal = 4.dp, vertical = 2.dp)
        )
    }
}

@Composable
private fun FormGroupCard(
    title: String,
    content: @Composable ColumnScope.() -> Unit
) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(24.dp),
        color = JejakColors.SurfaceContainer,
        tonalElevation = 0.dp
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(
                text = title,
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
                color = SectionTitleColor
            )
            content()
        }
    }
}

@Composable
private fun LabeledField(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    modifier: Modifier = Modifier,
    surfaceColor: Color = JejakColors.Surface,
    keyboardType: KeyboardType = KeyboardType.Text,
    imeAction: ImeAction = ImeAction.Next,
    onDone: (() -> Unit)? = null,
    isPassword: Boolean = false,
    showPassword: Boolean = false,
    onTogglePassword: (() -> Unit)? = null
) {
    var isFocused by remember { mutableStateOf(false) }
    val borderColor = if (isFocused) JejakColors.Primary else SubtleLineColor

    Column(
        modifier = modifier,
        verticalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Text(
            text = label,
            fontSize = 11.5.sp,
            fontWeight = FontWeight.Bold,
            color = LabelTextColor
        )
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(surfaceColor)
                .border(if (isFocused) 1.5.dp else 1.dp, borderColor, RoundedCornerShape(14.dp))
                .padding(horizontal = 12.dp),
            contentAlignment = Alignment.CenterStart
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(modifier = Modifier.weight(1f)) {
                    if (value.isEmpty()) {
                        Text(
                            text = placeholder,
                            fontSize = 12.5.sp,
                            color = JejakColors.OnSurfaceVariant,
                            maxLines = 1
                        )
                    }
                    BasicTextField(
                        value = value,
                        onValueChange = onValueChange,
                        singleLine = true,
                        textStyle = TextStyle(
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Medium,
                            fontFamily = InterFontFamily,
                            color = JejakColors.OnSurface
                        ),
                        cursorBrush = SolidColor(JejakColors.Primary),
                        visualTransformation = if (isPassword && !showPassword) {
                            PasswordVisualTransformation()
                        } else {
                            VisualTransformation.None
                        },
                        keyboardOptions = KeyboardOptions(
                            keyboardType = keyboardType,
                            imeAction = imeAction
                        ),
                        keyboardActions = KeyboardActions(
                            onDone = { onDone?.invoke() }
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .onFocusChanged { isFocused = it.isFocused }
                    )
                }
                if (isPassword && onTogglePassword != null) {
                    IconButton(
                        onClick = onTogglePassword,
                        modifier = Modifier.size(32.dp)
                    ) {
                        Icon(
                            imageVector = if (showPassword) {
                                Icons.Rounded.VisibilityOff
                            } else {
                                Icons.Rounded.Visibility
                            },
                            contentDescription = "Tampilkan sandi",
                            tint = SectionTitleColor,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun CouiSegmentedRow(
    options: List<Pair<String, String>>,
    selectedKey: String,
    onSelect: (String) -> Unit
) {
    val selectedIdx = options.indexOfFirst { it.first == selectedKey }.coerceAtLeast(0)
    SegmentButton(
        items = options.map { it.second },
        selectedIndex = selectedIdx,
        onSelectedIndexChange = { idx -> options.getOrNull(idx)?.let { onSelect(it.first) } },
        responsiveWidthEnabled = false,
        modifier = Modifier.fillMaxWidth()
    )
}

@Composable
private fun GradeSelectorRow(
    selectedGrade: Int,
    onSelect: (Int) -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        (1..6).forEach { grade ->
            val active = selectedGrade == grade
            Box(
                modifier = Modifier
                    .weight(1f)
                    .height(44.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(if (active) JejakColors.Primary else Color.White)
                    .border(
                        width = 1.dp,
                        color = if (active) JejakColors.Primary else SubtleLineColor,
                        shape = RoundedCornerShape(12.dp)
                    )
                    .clickable { onSelect(grade) },
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = "$grade",
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = if (active) Color.White else LabelTextColor
                )
            }
        }
    }
}
