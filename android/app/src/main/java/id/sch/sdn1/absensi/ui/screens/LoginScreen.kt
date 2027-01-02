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
import androidx.compose.foundation.layout.offset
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
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.QrCodeScanner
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
import androidx.compose.ui.graphics.Shape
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
import androidx.compose.ui.unit.Dp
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
import id.sch.sdn1.absensi.ui.theme.InterFontFamily
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.ui.theme.couiScreenTransition
import io.github.suqi8.coui.kmp.basic.Checkbox as CouiCheckbox
import io.github.suqi8.coui.kmp.basic.SegmentButton
import io.github.suqi8.coui.kmp.layout.DialogButtonBar
import io.github.suqi8.coui.kmp.layout.DialogButtonBarAction
import io.github.suqi8.coui.kmp.overlay.OverlayDialog
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private val A02CanvasColor = Color(0xFFF7F5F4)
private val ArcCrimson = Color(0xFFB91C1C)
private val ArcCrimsonDarkText = Color(0xFF991B1B)
private val ArcSubtitleOnCrimson = Color(0xFFFEE2E2)
private val ArcInputFill = Color(0xFFF3F4F6)
private val ArcSoftButtonBg = Color(0xFFFEF2F2)
private val ArcLabelColor = Color(0xFF374151)
private val ArcMutedColor = Color(0xFF4B5563)
private val BentoBorderColor = Color(0xFFEAE5E3)
private val BentoDividerColor = Color(0xFFEFEAE8)
private val BentoPlaceholderColor = Color(0xFF526071)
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
        launch { logoAlpha.animateTo(1f, tween(220, easing = FastOutSlowInEasing)) }
        logoScale.animateTo(1.06f, tween(260, easing = FastOutSlowInEasing))
        logoScale.animateTo(1f, tween(120, easing = FastOutSlowInEasing))
        delay(80L)
        launch { logoScale.animateTo(2.8f, tween(320, easing = FastOutSlowInEasing)) }
        launch { logoAlpha.animateTo(0f, tween(280, easing = FastOutSlowInEasing)) }
        backdropAlpha.animateTo(0f, tween(340, easing = FastOutSlowInEasing))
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
    var forgotPwOpen by remember { mutableStateOf(false) }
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
        // White status bar icons over the curved crimson header on steps 0 and 1.
        controller.isAppearanceLightStatusBars = screenStep == 2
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
                                .navigationBarsPadding(),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(bottomStart = 42.dp, bottomEnd = 42.dp))
                                    .background(ArcCrimson)
                                    .statusBarsPadding()
                                    .padding(start = 24.dp, end = 24.dp, top = 48.dp, bottom = 68.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(108.dp)
                                        .clip(CircleShape)
                                        .background(Color.White)
                                        .padding(10.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Image(
                                        painter = painterResource(id = R.drawable.school_logo),
                                        contentDescription = "Logo SDS Kusuma Bangsa II",
                                        contentScale = ContentScale.Fit,
                                        modifier = Modifier.fillMaxSize()
                                    )
                                }

                                Spacer(modifier = Modifier.height(20.dp))

                                Text(
                                    text = "Jejak Absen",
                                    fontSize = 31.sp,
                                    lineHeight = 36.sp,
                                    fontWeight = FontWeight.Bold,
                                    letterSpacing = (-0.5).sp,
                                    color = Color.White,
                                    textAlign = TextAlign.Center
                                )

                                Spacer(modifier = Modifier.height(5.dp))

                                Text(
                                    text = "SDS Kusuma Bangsa II Tangerang",
                                    fontSize = 13.5.sp,
                                    lineHeight = 19.sp,
                                    fontWeight = FontWeight.Normal,
                                    color = ArcSubtitleOnCrimson,
                                    textAlign = TextAlign.Center
                                )
                            }

                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .offset(y = (-32).dp)
                                    .padding(horizontal = 20.dp),
                                verticalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                if (!errorMsg.isNullOrBlank()) {
                                    ErrorBanner(message = errorMsg!!)
                                }

                                ArcRoleCard(
                                    icon = Icons.Rounded.QrCodeScanner,
                                    iconContainerColor = Color(0xFFFEE2E2),
                                    iconTint = ArcCrimsonDarkText,
                                    title = "Masuk Guru",
                                    subtitle = "Scan kartu dan presensi kelas",
                                    onClick = {
                                        selectedRole = LoginPortalRole.TEACHER
                                        isRegisterMode = false
                                        errorMsg = null
                                    }
                                )

                                ArcRoleCard(
                                    icon = Icons.Outlined.Person,
                                    iconContainerColor = ArcInputFill,
                                    iconTint = Color(0xFF1F2937),
                                    title = "Masuk Wali Murid",
                                    subtitle = "Cek hadir dan ajukan izin anak",
                                    onClick = {
                                        selectedRole = LoginPortalRole.PARENT
                                        isRegisterMode = false
                                        errorMsg = null
                                    }
                                )
                            }

                            Spacer(modifier = Modifier.weight(1f))

                            Text(
                                text = "Pilih peran sesuai akun sekolah Anda.",
                                fontSize = 12.5.sp,
                                lineHeight = 18.sp,
                                color = ArcMutedColor,
                                textAlign = TextAlign.Center,
                                modifier = Modifier.padding(horizontal = 24.dp, vertical = 22.dp)
                            )
                        }
                    }
                }

                1 -> {
                    val isParent = selectedRole == LoginPortalRole.PARENT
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
                                .navigationBarsPadding()
                                .imePadding()
                        ) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(bottomStart = 34.dp, bottomEnd = 34.dp))
                                    .background(ArcCrimson)
                                    .statusBarsPadding()
                                    .padding(start = 18.dp, end = 22.dp, top = 8.dp, bottom = 46.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(44.dp)
                                        .clip(CircleShape)
                                        .background(Color.White.copy(alpha = 0.18f))
                                        .clickable {
                                            selectedRole = LoginPortalRole.NONE
                                            isRegisterMode = false
                                            errorMsg = null
                                        },
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                                        contentDescription = "Kembali",
                                        tint = Color.White,
                                        modifier = Modifier.size(20.dp)
                                    )
                                }

                                AnimatedVisibility(
                                    visible = !isImeVisible,
                                    enter = expandVertically() + fadeIn(),
                                    exit = shrinkVertically() + fadeOut()
                                ) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(start = 4.dp, top = 16.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(14.dp)
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .size(56.dp)
                                                .clip(CircleShape)
                                                .background(Color.White)
                                                .padding(6.dp),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Image(
                                                painter = painterResource(id = R.drawable.school_logo),
                                                contentDescription = "Logo SDS Kusuma Bangsa II",
                                                contentScale = ContentScale.Fit,
                                                modifier = Modifier.fillMaxSize()
                                            )
                                        }
                                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                            Text(
                                                text = if (isParent) "Masuk Wali Murid" else "Masuk Guru",
                                                fontSize = 24.sp,
                                                lineHeight = 29.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = Color.White
                                            )
                                            Text(
                                                text = "SDS Kusuma Bangsa II",
                                                fontSize = 13.sp,
                                                lineHeight = 18.sp,
                                                color = ArcSubtitleOnCrimson
                                            )
                                        }
                                    }
                                }
                            }

                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .offset(y = (-26).dp)
                                    .padding(horizontal = 18.dp),
                                verticalArrangement = Arrangement.spacedBy(14.dp)
                            ) {
                                Surface(
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(24.dp),
                                    color = Color.White,
                                    shadowElevation = 4.dp,
                                    tonalElevation = 0.dp
                                ) {
                                    Column(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(horizontal = 20.dp, vertical = 22.dp),
                                        verticalArrangement = Arrangement.spacedBy(15.dp)
                                    ) {
                                        if (!errorMsg.isNullOrBlank()) {
                                            ErrorBanner(message = errorMsg!!)
                                        }

                                        ArcAuthField(
                                            label = "Username atau Email",
                                            leadingIcon = Icons.Outlined.Person,
                                            value = username,
                                            onValueChange = { username = it },
                                            placeholder = "Masukkan username atau email",
                                            imeAction = ImeAction.Next
                                        )

                                        ArcAuthField(
                                            label = "Kata Sandi",
                                            leadingIcon = Icons.Outlined.Lock,
                                            value = password,
                                            onValueChange = { password = it },
                                            placeholder = "Masukkan kata sandi",
                                            keyboardType = KeyboardType.Password,
                                            imeAction = ImeAction.Done,
                                            onDone = { submitLogin() },
                                            isPassword = true,
                                            showPassword = showPassword,
                                            onTogglePassword = { showPassword = !showPassword }
                                        )

                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .heightIn(min = 44.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.SpaceBetween
                                        ) {
                                            Row(
                                                modifier = Modifier
                                                    .heightIn(min = 44.dp)
                                                    .clip(RoundedCornerShape(10.dp))
                                                    .clickable(role = Role.Checkbox) { keepLoggedIn = !keepLoggedIn }
                                                    .padding(vertical = 4.dp, horizontal = 2.dp),
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                CouiCheckbox(
                                                    state = if (keepLoggedIn) ToggleableState.On else ToggleableState.Off,
                                                    onClick = { keepLoggedIn = !keepLoggedIn },
                                                    modifier = Modifier.padding(end = 8.dp)
                                                )
                                                Text(
                                                    text = "Tetap login",
                                                    fontSize = 13.sp,
                                                    fontWeight = FontWeight.Medium,
                                                    color = ArcLabelColor
                                                )
                                            }
                                            Box(
                                                modifier = Modifier
                                                    .heightIn(min = 44.dp)
                                                    .clip(RoundedCornerShape(10.dp))
                                                    .clickable { forgotPwOpen = true }
                                                    .padding(horizontal = 6.dp),
                                                contentAlignment = Alignment.CenterEnd
                                            ) {
                                                Text(
                                                    text = "Lupa sandi?",
                                                    fontSize = 13.sp,
                                                    fontWeight = FontWeight.SemiBold,
                                                    color = ArcCrimsonDarkText,
                                                    textAlign = TextAlign.End
                                                )
                                            }
                                        }

                                        PrimaryAuthButton(
                                            label = "Masuk Sekarang",
                                            loading = loading,
                                            onClick = { submitLogin() },
                                            shape = RoundedCornerShape(14.dp),
                                            containerColor = ArcCrimson,
                                            contentColor = Color.White,
                                            height = 52.dp
                                        )

                                        Button(
                                            onClick = {
                                                isRegisterMode = true
                                                errorMsg = null
                                            },
                                            enabled = !loading,
                                            shape = RoundedCornerShape(14.dp),
                                            elevation = ButtonDefaults.buttonElevation(
                                                defaultElevation = 0.dp,
                                                pressedElevation = 0.dp
                                            ),
                                            colors = ButtonDefaults.buttonColors(
                                                containerColor = ArcSoftButtonBg,
                                                contentColor = ArcCrimsonDarkText
                                            ),
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .height(48.dp)
                                        ) {
                                            Text(
                                                text = if (isParent) "Aktivasi Akun Wali" else "Daftar Akun Guru",
                                                fontSize = 14.sp,
                                                fontWeight = FontWeight.SemiBold
                                            )
                                        }
                                    }
                                }
                            }

                            Spacer(modifier = Modifier.weight(1f))

                            Text(
                                text = if (isParent) {
                                    "Aktivasi akun Wali memakai NIS dan nomor WA terdaftar."
                                } else {
                                    "Akun baru Guru memerlukan Kode Sekolah dari Admin."
                                },
                                fontSize = 12.sp,
                                lineHeight = 17.sp,
                                color = ArcMutedColor,
                                textAlign = TextAlign.Center,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 24.dp, vertical = 22.dp)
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
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 24.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(44.dp)
                                    .clip(CircleShape)
                                    .background(Color.White)
                                    .border(1.dp, BentoBorderColor, CircleShape)
                                    .clickable {
                                        isRegisterMode = false
                                        errorMsg = null
                                    },
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                                    contentDescription = "Kembali",
                                    tint = Color(0xFF161618),
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 24.dp)
                                .padding(top = 4.dp, bottom = 24.dp),
                            verticalArrangement = Arrangement.spacedBy(14.dp)
                        ) {
                            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text(
                                    text = if (isParent) "Aktivasi Wali Murid" else "Buat Akun Guru",
                                    fontSize = 24.sp,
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
                                LabeledField(
                                    label = "Username",
                                    value = username,
                                    onValueChange = { username = it },
                                    placeholder = "Min 4 karakter",
                                    surfaceColor = A02CanvasColor,
                                    imeAction = ImeAction.Next
                                )
                                LabeledField(
                                    label = "Kata Sandi",
                                    value = password,
                                    onValueChange = { password = it },
                                    placeholder = "Min 6 karakter",
                                    surfaceColor = A02CanvasColor,
                                    keyboardType = KeyboardType.Password,
                                    imeAction = ImeAction.Done,
                                    onDone = { submitParentRegister() },
                                    isPassword = true,
                                    showPassword = showPassword,
                                    onTogglePassword = { showPassword = !showPassword }
                                )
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
                                LabeledField(
                                    label = "Username",
                                    value = username,
                                    onValueChange = { username = it },
                                    placeholder = "Min 4 karakter",
                                    surfaceColor = A02CanvasColor,
                                    imeAction = ImeAction.Next
                                )
                                LabeledField(
                                    label = "Kata Sandi",
                                    value = password,
                                    onValueChange = { password = it },
                                    placeholder = "Min 6 karakter",
                                    surfaceColor = A02CanvasColor,
                                    keyboardType = KeyboardType.Password,
                                    imeAction = ImeAction.Next,
                                    isPassword = true,
                                    showPassword = showPassword,
                                    onTogglePassword = { showPassword = !showPassword }
                                )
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
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = JejakColors.OnPrimaryContainer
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
                                        surfaceColor = A02CanvasColor,
                                        imeAction = ImeAction.Next
                                    )
                                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                        Text(
                                            text = "Tingkat Kelas (1 sampai 6)",
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = LabelTextColor
                                        )
                                        GradeSelectorRow(
                                            selectedGrade = homeroomGrade,
                                            onSelect = { homeroomGrade = it }
                                        )
                                    }
                                }

                                if (roleCategory == "BOTH") {
                                    HorizontalDivider(color = BentoDividerColor)
                                }

                                if (roleCategory == "SUBJECT" || roleCategory == "BOTH") {
                                    Text(
                                        text = "Kelas Guru Bidang",
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = JejakColors.OnPrimaryContainer
                                    )

                                    subjectDrafts.forEachIndexed { idx, draft ->
                                        if (idx > 0) {
                                            HorizontalDivider(color = BentoDividerColor)
                                        }
                                        Column(
                                            modifier = Modifier.fillMaxWidth(),
                                            verticalArrangement = Arrangement.spacedBy(10.dp)
                                        ) {
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.SpaceBetween,
                                                verticalAlignment = Alignment.CenterVertically
                                            ) {
                                                Text(
                                                    text = "Kelas Bidang #${idx + 1}",
                                                    fontSize = 12.sp,
                                                    fontWeight = FontWeight.SemiBold,
                                                    color = SectionTitleColor
                                                )
                                                if (subjectDrafts.size > 1) {
                                                    IconButton(
                                                        onClick = { subjectDrafts.removeAt(idx) },
                                                        modifier = Modifier.size(44.dp)
                                                    ) {
                                                        Icon(
                                                            Icons.Rounded.DeleteOutline,
                                                            contentDescription = "Hapus baris",
                                                            tint = JejakColors.Error,
                                                            modifier = Modifier.size(18.dp)
                                                        )
                                                    }
                                                }
                                            }
                                            Row(
                                                modifier = Modifier.fillMaxWidth(),
                                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                                            ) {
                                                LabeledField(
                                                    label = "Mata Pelajaran",
                                                    value = draft.subjectName,
                                                    onValueChange = { next ->
                                                        subjectDrafts[idx] = draft.copy(subjectName = next)
                                                    },
                                                    placeholder = "PJOK",
                                                    modifier = Modifier.weight(1.2f),
                                                    surfaceColor = A02CanvasColor,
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
                                                    surfaceColor = A02CanvasColor,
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
                                        border = BorderStroke(1.dp, BentoBorderColor),
                                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 0.dp),
                                        modifier = Modifier.height(44.dp)
                                    ) {
                                        Icon(
                                            Icons.Rounded.Add,
                                            contentDescription = null,
                                            tint = JejakColors.OnPrimaryContainer,
                                            modifier = Modifier.size(16.dp)
                                        )
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text(
                                            "Tambah Kelas Bidang",
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = JejakColors.OnPrimaryContainer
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
                        modifier = Modifier.size(104.dp)
                    )
                    Text(
                        text = "Jejak Absen",
                        fontSize = 24.sp,
                        fontWeight = FontWeight.Bold,
                        color = JejakColors.OnSurface
                    )
                    Text(
                        text = "SDS Kusuma Bangsa II Tangerang",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = JejakColors.OnPrimaryContainer
                    )
                }
            }
        }

        OverlayDialog(
            show = forgotPwOpen,
            title = "Reset Kata Sandi",
            summary = "Hubungi admin sekolah SDS Kusuma Bangsa II untuk mereset kata sandi akun Anda.",
            onDismissRequest = { forgotPwOpen = false }
        ) {
            DialogButtonBar(
                modifier = Modifier.padding(horizontal = 24.dp),
                negative = null,
                positive = DialogButtonBarAction(
                    text = "Mengerti",
                    recommended = true,
                    onClick = { forgotPwOpen = false }
                )
            )
        }
    }
}

@Composable
private fun ArcRoleCard(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    iconContainerColor: Color,
    iconTint: Color,
    title: String,
    subtitle: String,
    onClick: () -> Unit
) {
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 84.dp),
        shape = RoundedCornerShape(20.dp),
        color = Color.White,
        shadowElevation = 3.dp,
        tonalElevation = 0.dp,
        onClick = onClick
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 18.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(46.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(iconContainerColor),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = iconTint,
                    modifier = Modifier.size(21.dp)
                )
            }
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Text(
                    text = title,
                    fontSize = 15.5.sp,
                    lineHeight = 21.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color(0xFF161618)
                )
                Text(
                    text = subtitle,
                    fontSize = 12.5.sp,
                    lineHeight = 17.sp,
                    color = ArcMutedColor,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Icon(
                imageVector = Icons.Rounded.ChevronRight,
                contentDescription = null,
                tint = Color(0xFF6B7280),
                modifier = Modifier.size(20.dp)
            )
        }
    }
}

@Composable
private fun ArcAuthField(
    label: String,
    leadingIcon: androidx.compose.ui.graphics.vector.ImageVector,
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    keyboardType: KeyboardType = KeyboardType.Text,
    imeAction: ImeAction = ImeAction.Next,
    onDone: (() -> Unit)? = null,
    isPassword: Boolean = false,
    showPassword: Boolean = false,
    onTogglePassword: (() -> Unit)? = null
) {
    var isFocused by remember { mutableStateOf(false) }

    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(
            text = label,
            fontSize = 12.5.sp,
            lineHeight = 16.sp,
            fontWeight = FontWeight.SemiBold,
            color = if (isFocused) ArcCrimsonDarkText else ArcLabelColor
        )
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(if (isFocused) Color.White else ArcInputFill)
                .then(
                    if (isFocused) {
                        Modifier.border(1.5.dp, ArcCrimson, RoundedCornerShape(12.dp))
                    } else {
                        Modifier
                    }
                )
                .padding(start = 14.dp, end = if (isPassword) 4.dp else 14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Icon(
                imageVector = leadingIcon,
                contentDescription = null,
                tint = if (isFocused) ArcCrimsonDarkText else ArcMutedColor,
                modifier = Modifier.size(18.dp)
            )
            Box(
                modifier = Modifier.weight(1f),
                contentAlignment = Alignment.CenterStart
            ) {
                if (value.isEmpty()) {
                    Text(
                        text = placeholder,
                        fontSize = 13.5.sp,
                        lineHeight = 19.sp,
                        fontWeight = FontWeight.Normal,
                        fontFamily = InterFontFamily,
                        color = ArcMutedColor,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                BasicTextField(
                    value = value,
                    onValueChange = onValueChange,
                    singleLine = true,
                    textStyle = TextStyle(
                        fontSize = 13.5.sp,
                        lineHeight = 19.sp,
                        fontWeight = FontWeight.Normal,
                        fontFamily = InterFontFamily,
                        color = Color(0xFF161618)
                    ),
                    cursorBrush = SolidColor(ArcCrimson),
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
                    modifier = Modifier.size(44.dp)
                ) {
                    Icon(
                        imageVector = if (showPassword) {
                            Icons.Rounded.VisibilityOff
                        } else {
                            Icons.Rounded.Visibility
                        },
                        contentDescription = if (showPassword) "Sembunyikan sandi" else "Tampilkan sandi",
                        tint = ArcLabelColor,
                        modifier = Modifier.size(19.dp)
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
    onClick: () -> Unit,
    shape: Shape = CircleShape,
    containerColor: Color = JejakColors.Primary,
    contentColor: Color = JejakColors.OnPrimary,
    height: Dp = 50.dp
) {
    Button(
        onClick = onClick,
        enabled = !loading,
        modifier = Modifier
            .fillMaxWidth()
            .height(height),
        shape = shape,
        colors = ButtonDefaults.buttonColors(
            containerColor = containerColor,
            contentColor = contentColor
        )
    ) {
        if (loading) {
            CircularProgressIndicator(
                modifier = Modifier.size(20.dp),
                strokeWidth = 2.dp,
                color = contentColor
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
            .heightIn(min = 44.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = prefix,
            fontSize = 13.sp,
            color = SectionTitleColor
        )
        Box(
            modifier = Modifier
                .heightIn(min = 44.dp)
                .clip(RoundedCornerShape(8.dp))
                .clickable(onClick = onClick)
                .padding(horizontal = 6.dp),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = actionLabel,
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold,
                color = JejakColors.OnPrimaryContainer
            )
        }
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
        color = Color.White,
        border = BorderStroke(1.dp, BentoBorderColor),
        tonalElevation = 0.dp
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = title,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                color = BentoPlaceholderColor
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
    surfaceColor: Color = A02CanvasColor,
    keyboardType: KeyboardType = KeyboardType.Text,
    imeAction: ImeAction = ImeAction.Next,
    onDone: (() -> Unit)? = null,
    isPassword: Boolean = false,
    showPassword: Boolean = false,
    onTogglePassword: (() -> Unit)? = null
) {
    var isFocused by remember { mutableStateOf(false) }
    val borderColor = if (isFocused) JejakColors.Primary else BentoBorderColor

    Column(
        modifier = modifier,
        verticalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Text(
            text = label,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            color = BentoPlaceholderColor
        )
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(surfaceColor)
                .border(if (isFocused) 1.5.dp else 1.dp, borderColor, RoundedCornerShape(14.dp))
                .padding(start = 12.dp, end = if (isPassword) 4.dp else 12.dp),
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
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Normal,
                            fontFamily = InterFontFamily,
                            color = BentoPlaceholderColor,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    BasicTextField(
                        value = value,
                        onValueChange = onValueChange,
                        singleLine = true,
                        textStyle = TextStyle(
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Normal,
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
                        modifier = Modifier.size(44.dp)
                    ) {
                        Icon(
                            imageVector = if (showPassword) {
                                Icons.Rounded.VisibilityOff
                            } else {
                                Icons.Rounded.Visibility
                            },
                            contentDescription = if (showPassword) "Sembunyikan sandi" else "Tampilkan sandi",
                            tint = BentoPlaceholderColor,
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
