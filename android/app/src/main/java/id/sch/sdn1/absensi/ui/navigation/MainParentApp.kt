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
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.EventNote
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.FamilyRestroom
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Key
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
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
import id.sch.sdn1.absensi.R
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.ui.AppSessionUiState
import id.sch.sdn1.absensi.ui.components.CouiFloatingBottomBar
import id.sch.sdn1.absensi.ui.components.CouiNavItem
import id.sch.sdn1.absensi.ui.components.FloatingBottomBarInsetBase
import id.sch.sdn1.absensi.ui.components.LocalPageBackdrop
import id.sch.sdn1.absensi.ui.components.rememberPageBackdrop
import id.sch.sdn1.absensi.ui.components.rememberPopupMaterialBlur
import id.sch.sdn1.absensi.ui.screens.ChangePasswordDialog
import id.sch.sdn1.absensi.ui.screens.parent.ParentHomeScreen
import id.sch.sdn1.absensi.ui.screens.parent.ParentInfoScreen
import id.sch.sdn1.absensi.ui.screens.parent.ParentLeaveScreen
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

enum class ParentTab(val labelRes: Int, val icon: ImageVector) {
    BERANDA(R.string.nav_home, Icons.Rounded.Home),
    IZIN(R.string.nav_leave, Icons.Rounded.EventNote),
    INFO(R.string.nav_info, Icons.Rounded.Campaign)
}

@Composable
fun MainParentApp(
    repository: AttendanceRepository,
    sessionState: AppSessionUiState,
    onRefreshProfile: () -> Unit,
    onLogout: () -> Unit
) {
    val parent = sessionState.parent ?: return
    val student = sessionState.linkedStudent ?: return

    var activeTab by remember { mutableStateOf(ParentTab.BERANDA) }
    var changePwOpen by remember { mutableStateOf(false) }
    val snackbarHostState = remember { CouiSnackbarHostState() }
    val navBottom = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
    val floatingBarInset = FloatingBottomBarInsetBase + navBottom
    val backdrop = rememberPageBackdrop()
    val popupBlur = rememberPopupMaterialBlur(backdrop)

    BackHandler(enabled = activeTab != ParentTab.BERANDA) {
        activeTab = ParentTab.BERANDA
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
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 10.dp),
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
                                    .size(36.dp)
                                    .clip(CircleShape)
                                    .background(JejakColors.PrimaryContainer),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.FamilyRestroom,
                                    contentDescription = null,
                                    tint = JejakColors.Primary,
                                    modifier = Modifier.size(19.dp)
                                )
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = student.fullName,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = JejakColors.OnSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "Wali Murid · Kelas ${student.className}",
                                    fontSize = 12.sp,
                                    color = JejakColors.OnSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }

                        var accountMenuOpen by remember { mutableStateOf(false) }
                        val chevronAngle by animateFloatAsState(
                            targetValue = if (accountMenuOpen) 180f else 0f,
                            label = "parentMenuChevron"
                        )
                        val maxPopupWidth = (LocalConfiguration.current.screenWidthDp - 32)
                            .coerceIn(220, 268).dp

                        Box {
                            Box(
                                modifier = Modifier
                                    .heightIn(min = 44.dp)
                                    .clip(CircleShape)
                                    .clickable { accountMenuOpen = true },
                                contentAlignment = Alignment.CenterEnd
                            ) {
                                Row(
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .border(
                                            1.dp,
                                            if (accountMenuOpen) JejakColors.Primary else JejakColors.OutlineVariant,
                                            CircleShape
                                        )
                                        .background(
                                            if (accountMenuOpen) JejakColors.PrimaryContainer else JejakColors.Surface
                                        )
                                        .padding(horizontal = 10.dp, vertical = 5.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(22.dp)
                                            .clip(CircleShape)
                                            .background(JejakColors.PrimaryContainer),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.Person,
                                            contentDescription = null,
                                            tint = JejakColors.Primary,
                                            modifier = Modifier.size(14.dp)
                                        )
                                    }
                                    Text(
                                        text = parent.fullName.substringBefore(" "),
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = if (accountMenuOpen) JejakColors.OnPrimaryContainer else JejakColors.OnSurface,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.widthIn(max = 104.dp)
                                    )
                                    Icon(
                                        imageVector = Icons.Rounded.ExpandMore,
                                        contentDescription = null,
                                        tint = if (accountMenuOpen) JejakColors.Primary else JejakColors.OnSurfaceVariant,
                                        modifier = Modifier
                                            .size(16.dp)
                                            .rotate(chevronAngle)
                                    )
                                }
                            }

                            OverlayListPopup(
                                show = accountMenuOpen,
                                alignment = PopupPositionProvider.Align.End,
                                onDismissRequest = { accountMenuOpen = false },
                                maxHeight = 320.dp,
                                minWidth = 220.dp
                            ) {
                                ListPopupColumn {
                                    Column(
                                        modifier = Modifier
                                            .widthIn(min = 220.dp, max = maxPopupWidth)
                                            .padding(8.dp),
                                        verticalArrangement = Arrangement.spacedBy(4.dp)
                                    ) {
                                        Surface(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .padding(bottom = 2.dp),
                                            shape = RoundedCornerShape(14.dp),
                                            color = JejakColors.Surface
                                        ) {
                                            Column(
                                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                                verticalArrangement = Arrangement.spacedBy(2.dp)
                                            ) {
                                                Text(
                                                    text = parent.fullName,
                                                    fontSize = 14.sp,
                                                    fontWeight = FontWeight.Bold,
                                                    color = JejakColors.OnSurface,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                                Text(
                                                    text = "@${parent.username} · NIS ${student.nis}",
                                                    fontSize = 12.sp,
                                                    color = JejakColors.OnSurfaceVariant,
                                                    style = LocalTextStyle.current.copy(fontFeatureSettings = "tnum"),
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            }
                                        }

                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .heightIn(min = 44.dp)
                                                .clip(RoundedCornerShape(14.dp))
                                                .clickable {
                                                    accountMenuOpen = false
                                                    changePwOpen = true
                                                }
                                                .padding(horizontal = 12.dp, vertical = 8.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                                        ) {
                                            Icon(
                                                Icons.Rounded.Key,
                                                contentDescription = null,
                                                tint = JejakColors.Primary,
                                                modifier = Modifier.size(18.dp)
                                            )
                                            Text(
                                                "Ganti Kata Sandi",
                                                fontSize = 13.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                color = JejakColors.OnSurface
                                            )
                                        }

                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .heightIn(min = 44.dp)
                                                .clip(RoundedCornerShape(14.dp))
                                                .background(JejakColors.DangerSoftBg)
                                                .clickable {
                                                    accountMenuOpen = false
                                                    onLogout()
                                                }
                                                .padding(horizontal = 12.dp, vertical = 8.dp),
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
                                                "Keluar Akun",
                                                fontSize = 13.sp,
                                                color = JejakColors.Error,
                                                fontWeight = FontWeight.SemiBold
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }

                    if (parent.isDefaultPassword) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 44.dp)
                                .background(JejakColors.WarningBg)
                                .clickable { changePwOpen = true }
                                .padding(horizontal = 16.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Warning,
                                contentDescription = null,
                                tint = JejakColors.WarningText,
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                text = "Kata sandi baru saja direset Admin. Ketuk untuk mengganti sandi pribadi.",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                color = JejakColors.WarningText
                            )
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
                    items = ParentTab.entries.map { CouiNavItem(it, stringResource(it.labelRes), it.icon) },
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
                    label = "parent_tab_transition"
                ) { tab ->
                    when (tab) {
                        ParentTab.BERANDA -> ParentHomeScreen(
                            repository = repository,
                            student = student,
                            onOpenLeaveTab = { activeTab = ParentTab.IZIN },
                            onOpenInfoTab = { activeTab = ParentTab.INFO }
                        )
                        ParentTab.IZIN -> ParentLeaveScreen(
                            repository = repository,
                            student = student
                        )
                        ParentTab.INFO -> ParentInfoScreen(
                            repository = repository,
                            student = student
                        )
                    }
                }

                FloatingNavigationBarScrim(
                    color = JejakColors.Surface,
                    modifier = Modifier.align(Alignment.BottomCenter)
                )

                ChangePasswordDialog(
                    show = changePwOpen,
                    repository = repository,
                    onDismiss = { changePwOpen = false },
                    onSuccess = {
                        changePwOpen = false
                        onRefreshProfile()
                    }
                )
            }
        }
    }
    }
}
