package id.sch.sdn1.absensi.ui.navigation

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.max
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import id.sch.sdn1.absensi.R
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.ui.AppSessionUiState
import id.sch.sdn1.absensi.ui.components.CouiFloatingBottomBar
import id.sch.sdn1.absensi.ui.components.CouiNavItem
import id.sch.sdn1.absensi.ui.components.LocalPageBackdrop
import id.sch.sdn1.absensi.ui.components.rememberPageBackdrop
import id.sch.sdn1.absensi.ui.components.rememberPopupMaterialBlur
import id.sch.sdn1.absensi.ui.screens.DashboardScreen
import id.sch.sdn1.absensi.ui.screens.ScannerScreen
import id.sch.sdn1.absensi.ui.screens.SettingsScreen
import id.sch.sdn1.absensi.ui.screens.StudentsScreen
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.ui.theme.LocalCouiBottomBarInset
import id.sch.sdn1.absensi.ui.theme.LocalCouiSnackbarHost
import id.sch.sdn1.absensi.ui.theme.couiTabTransition
import io.github.suqi8.coui.kmp.basic.FloatingNavigationBarScrim
import io.github.suqi8.coui.kmp.basic.ListPopupColumn
import io.github.suqi8.coui.kmp.basic.PopupPositionProvider
import io.github.suqi8.coui.kmp.basic.Scaffold as CouiScaffold
import io.github.suqi8.coui.kmp.basic.SnackbarHost as CouiSnackbarHost
import io.github.suqi8.coui.kmp.basic.SnackbarHostState as CouiSnackbarHostState
import io.github.suqi8.coui.kmp.blur.layerBackdrop
import io.github.suqi8.coui.kmp.effect.LocalMaterialBackdrop
import io.github.suqi8.coui.kmp.effect.LocalPanelMaterialBlur
import io.github.suqi8.coui.kmp.effect.LocalPopupMaterialBlur
import io.github.suqi8.coui.kmp.overlay.OverlayListPopup
import kotlinx.coroutines.delay
import java.time.ZonedDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter

enum class TeacherTab(val labelRes: Int, val icon: ImageVector) {
    DASHBOARD(R.string.nav_dashboard, Icons.Rounded.Home),
    SCAN(R.string.nav_scan, Icons.Rounded.QrCodeScanner),
    STUDENTS(R.string.nav_students, Icons.Rounded.Groups),
    AKUN(R.string.nav_account, Icons.Rounded.Person)
}

private val WIB_ZONE = ZoneId.of("Asia/Jakarta")
private val CLOCK_FMT = DateTimeFormatter.ofPattern("HH:mm:ss")
private val DAY_SHORT_ID = listOf("Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min")
private val MONTH_SHORT_ID = listOf(
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
)

private fun teacherInitials(name: String): String {
    val parts = name.trim().split(Regex("\\s+")).filter { it.isNotBlank() }
    return when {
        parts.isEmpty() -> "GR"
        parts.size == 1 -> parts[0].take(2).uppercase()
        else -> "${parts[0].first()}${parts[1].first()}".uppercase()
    }
}

private fun teacherRoleLabel(roleType: String, homeroomClassName: String?): String = when (roleType) {
    "BOTH" -> "Wali & Bidang"
    "SUBJECT" -> "Guru Bidang"
    else -> if (!homeroomClassName.isNullOrBlank()) "Wali Kelas $homeroomClassName" else "Wali Kelas"
}

private fun formatShortWibDate(now: ZonedDateTime): String {
    val day = DAY_SHORT_ID[now.dayOfWeek.value - 1]
    val month = MONTH_SHORT_ID[now.monthValue - 1]
    return "$day, ${now.dayOfMonth} $month"
}

@Composable
fun MainTeacherApp(
    repository: AttendanceRepository,
    sessionState: AppSessionUiState,
    onSelectClass: (String) -> Unit,
    onRefreshProfile: () -> Unit,
    onLogout: () -> Unit
) {
    val teacher = sessionState.teacher ?: return
    var activeTab by remember { mutableStateOf(TeacherTab.DASHBOARD) }
    var globalRefreshTick by remember { mutableIntStateOf(0) }
    val snackbarHostState = remember { CouiSnackbarHostState() }
    val navBottom = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
    val floatingBarInset = 88.dp + navBottom
    val backdrop = rememberPageBackdrop()
    val popupBlur = rememberPopupMaterialBlur(backdrop)

    val lifecycleOwner = LocalLifecycleOwner.current
    var nowWib by remember { mutableStateOf(ZonedDateTime.now(WIB_ZONE)) }

    // Pause the 1s clock loop when app leaves STARTED state.
    LaunchedEffect(lifecycleOwner) {
        lifecycleOwner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while (true) {
                nowWib = ZonedDateTime.now(WIB_ZONE)
                delay(1000L)
            }
        }
    }

    BackHandler(enabled = activeTab != TeacherTab.DASHBOARD) {
        activeTab = TeacherTab.DASHBOARD
    }

    CompositionLocalProvider(
        LocalPageBackdrop provides backdrop,
        LocalPopupMaterialBlur provides popupBlur,
        LocalPanelMaterialBlur provides popupBlur,
        LocalCouiBottomBarInset provides floatingBarInset,
        LocalCouiSnackbarHost provides snackbarHostState
    ) {
        CouiScaffold(
            containerColor = JejakColors.Surface,
            topBar = {
            Surface(
                color = JejakColors.SurfaceContainer,
                shadowElevation = 0.dp
            ) {
                Column(modifier = Modifier.statusBarsPadding()) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 12.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                modifier = Modifier.weight(1f),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(40.dp)
                                        .clip(CircleShape)
                                        .background(JejakColors.PrimaryContainer),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = teacherInitials(teacher.name),
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = JejakColors.OnPrimaryContainer
                                    )
                                }
                                Column(
                                    modifier = Modifier.weight(1f),
                                    verticalArrangement = Arrangement.spacedBy(2.dp)
                                ) {
                                    Text(
                                        text = teacher.name,
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = JejakColors.OnSurface,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = teacher.schoolName.ifBlank {
                                            teacherRoleLabel(teacher.roleType, teacher.homeroomClassName)
                                        },
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Medium,
                                        color = JejakColors.OnSurfaceVariant,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }

                            Spacer(modifier = Modifier.width(12.dp))

                            Column(
                                horizontalAlignment = Alignment.End,
                                verticalArrangement = Arrangement.spacedBy(2.dp)
                            ) {
                                Row(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(8.dp))
                                        .background(JejakColors.Surface)
                                        .padding(horizontal = 8.dp, vertical = 3.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Schedule,
                                        contentDescription = null,
                                        tint = JejakColors.Primary,
                                        modifier = Modifier.size(12.5.dp)
                                    )
                                    Text(
                                        text = nowWib.format(CLOCK_FMT),
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = JejakColors.OnSurface,
                                        style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                                        maxLines = 1
                                    )
                                }
                                Text(
                                    text = formatShortWibDate(nowWib),
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.Medium,
                                    color = JejakColors.OnSurfaceVariant,
                                    style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                                    maxLines = 1
                                )
                            }
                        }

                        var classMenuOpen by remember { mutableStateOf(false) }
                        val chevronAngle by animateFloatAsState(
                            targetValue = if (classMenuOpen) 180f else 0f,
                            label = "classMenuChevron"
                        )
                        val maxPopupWidth = (LocalConfiguration.current.screenWidthDp - 32)
                            .coerceIn(220, 360).dp

                        Box(modifier = Modifier.fillMaxWidth()) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 44.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .border(
                                        1.dp,
                                        if (classMenuOpen) JejakColors.Primary else JejakColors.OutlineVariant,
                                        RoundedCornerShape(12.dp)
                                    )
                                    .background(
                                        if (classMenuOpen) JejakColors.PrimaryContainer else JejakColors.Surface
                                    )
                                    .clickable(enabled = sessionState.classes.isNotEmpty()) {
                                        classMenuOpen = true
                                    }
                                    .padding(horizontal = 12.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Row(
                                    modifier = Modifier.weight(1f),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Text(
                                        text = "Kelas Aktif",
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Medium,
                                        color = if (classMenuOpen) JejakColors.OnPrimaryContainer else JejakColors.OnSurfaceVariant,
                                        maxLines = 1
                                    )
                                    Text(
                                        text = sessionState.selectedClass?.displayLabel()
                                            ?.replace(" (Wali Kelas)", " · Wali Kelas")
                                            ?: "Belum ada kelas",
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = if (classMenuOpen) JejakColors.OnPrimaryContainer else JejakColors.OnSurface,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                Icon(
                                    imageVector = Icons.Rounded.ExpandMore,
                                    contentDescription = "Pilih kelas",
                                    modifier = Modifier
                                        .size(18.dp)
                                        .rotate(chevronAngle),
                                    tint = if (classMenuOpen) JejakColors.OnPrimaryContainer else JejakColors.OnSurfaceVariant
                                )
                            }

                            OverlayListPopup(
                                show = classMenuOpen,
                                alignment = PopupPositionProvider.Align.Start,
                                onDismissRequest = { classMenuOpen = false },
                                maxHeight = 320.dp,
                                minWidth = 240.dp
                            ) {
                                ListPopupColumn {
                                    Column(
                                        modifier = Modifier
                                            .widthIn(min = 240.dp, max = maxPopupWidth)
                                            .padding(horizontal = 6.dp, vertical = 4.dp),
                                        verticalArrangement = Arrangement.spacedBy(2.dp)
                                    ) {
                                        Text(
                                            text = "Pilih Kelas (${sessionState.classes.size})",
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = JejakColors.OnSurfaceVariant,
                                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                        )
                                        sessionState.classes.forEach { tc ->
                                            val isSelected = tc.id == sessionState.selectedClassId
                                            Row(
                                                modifier = Modifier
                                                    .fillMaxWidth()
                                                    .heightIn(min = 44.dp)
                                                    .clip(RoundedCornerShape(12.dp))
                                                    .background(
                                                        if (isSelected) JejakColors.PrimaryContainer
                                                        else Color.Transparent
                                                    )
                                                    .clickable {
                                                        classMenuOpen = false
                                                        onSelectClass(tc.id)
                                                    }
                                                    .padding(horizontal = 12.dp, vertical = 8.dp),
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.SpaceBetween
                                            ) {
                                                Text(
                                                    text = tc.displayLabel(),
                                                    fontSize = 13.sp,
                                                    fontWeight = if (isSelected) {
                                                        FontWeight.Bold
                                                    } else {
                                                        FontWeight.Medium
                                                    },
                                                    color = if (isSelected) {
                                                        JejakColors.OnPrimaryContainer
                                                    } else {
                                                        JejakColors.OnSurface
                                                    },
                                                    maxLines = 2,
                                                    overflow = TextOverflow.Ellipsis,
                                                    modifier = Modifier
                                                        .weight(1f)
                                                        .padding(end = 8.dp)
                                                )
                                                if (isSelected) {
                                                    Icon(
                                                        imageVector = Icons.Rounded.Check,
                                                        contentDescription = null,
                                                        tint = JejakColors.OnPrimaryContainer,
                                                        modifier = Modifier.size(18.dp)
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                    HorizontalDivider(thickness = 0.5.dp, color = JejakColors.CardHairline)
                }
            }
        },
        bottomBar = {
            CompositionLocalProvider(
                LocalPageBackdrop provides backdrop,
                LocalMaterialBackdrop provides null
            ) {
                CouiFloatingBottomBar(
                    items = TeacherTab.entries.map { CouiNavItem(it, stringResource(it.labelRes), it.icon) },
                    selectedKey = activeTab,
                    onSelect = { if (it != activeTab) activeTab = it },
                    modifier = Modifier.zIndex(10f)
                )
            }
        },
        snackbarHost = {
            CouiSnackbarHost(
                state = snackbarHostState,
                modifier = Modifier.padding(bottom = floatingBarInset)
            )
        }
    ) { innerPadding: PaddingValues ->
        val safeBottomInset = max(innerPadding.calculateBottomPadding(), floatingBarInset)
        CompositionLocalProvider(LocalCouiBottomBarInset provides safeBottomInset) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .then(if (backdrop != null) Modifier.layerBackdrop(backdrop) else Modifier)
                    .padding(top = innerPadding.calculateTopPadding())
            ) {
                AnimatedContent(
                    targetState = activeTab,
                    modifier = Modifier.fillMaxSize(),
                    transitionSpec = { couiTabTransition(forward = targetState.ordinal >= initialState.ordinal) },
                    label = "teacher_tab_transition"
                ) { tab ->
                    when (tab) {
                        TeacherTab.DASHBOARD -> DashboardScreen(
                            repository = repository,
                            teacher = teacher,
                            selectedClass = sessionState.selectedClass,
                            externalRefreshTick = globalRefreshTick
                        )
                        TeacherTab.SCAN -> ScannerScreen(
                            repository = repository,
                            selectedClass = sessionState.selectedClass
                        )
                        TeacherTab.STUDENTS -> StudentsScreen(
                            repository = repository,
                            teacher = teacher,
                            classes = sessionState.classes,
                            selectedClass = sessionState.selectedClass,
                            onClassesChanged = onRefreshProfile,
                            externalRefreshTick = globalRefreshTick
                        )
                        TeacherTab.AKUN -> SettingsScreen(
                            repository = repository,
                            teacher = teacher,
                            onSettingsSaved = onRefreshProfile,
                            onRefreshAll = {
                                globalRefreshTick++
                                onRefreshProfile()
                            },
                            onLogout = onLogout
                        )
                    }
                }

                FloatingNavigationBarScrim(
                    color = JejakColors.Surface,
                    modifier = Modifier.align(Alignment.BottomCenter)
                )
            }
        }
    }
    }
}
