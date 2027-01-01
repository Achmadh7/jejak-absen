package id.sch.sdn1.absensi.ui.navigation

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.foundation.background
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.EventNote
import androidx.compose.material.icons.rounded.FamilyRestroom
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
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
import id.sch.sdn1.absensi.ui.screens.parent.ParentAccountScreen
import id.sch.sdn1.absensi.ui.screens.parent.ParentHomeScreen
import id.sch.sdn1.absensi.ui.screens.parent.ParentInfoScreen
import id.sch.sdn1.absensi.ui.screens.parent.ParentLeaveScreen
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.ui.theme.LocalCouiBottomBarInset
import id.sch.sdn1.absensi.ui.theme.LocalCouiSnackbarHost
import id.sch.sdn1.absensi.ui.theme.couiTabTransition
import io.github.suqi8.coui.kmp.basic.FloatingNavigationBarScrim
import io.github.suqi8.coui.kmp.basic.Scaffold as CouiScaffold
import io.github.suqi8.coui.kmp.basic.SnackbarHost as CouiSnackbarHost
import io.github.suqi8.coui.kmp.basic.SnackbarHostState as CouiSnackbarHostState
import io.github.suqi8.coui.kmp.blur.layerBackdrop
import io.github.suqi8.coui.kmp.effect.LocalMaterialBackdrop
import io.github.suqi8.coui.kmp.effect.LocalPanelMaterialBlur
import io.github.suqi8.coui.kmp.effect.LocalPopupMaterialBlur

enum class ParentTab(val labelRes: Int, val icon: ImageVector) {
    BERANDA(R.string.nav_home, Icons.Rounded.Home),
    IZIN(R.string.nav_leave, Icons.Rounded.EventNote),
    INFO(R.string.nav_info, Icons.Rounded.Campaign),
    AKUN(R.string.nav_account, Icons.Rounded.Person)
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
    var globalRefreshTick by remember { mutableIntStateOf(0) }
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
                            .padding(horizontal = 16.dp, vertical = 12.dp),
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
                            Icon(
                                imageVector = Icons.Rounded.FamilyRestroom,
                                contentDescription = null,
                                tint = JejakColors.OnPrimaryContainer,
                                modifier = Modifier.size(20.dp)
                            )
                        }
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(2.dp)
                        ) {
                            Text(
                                text = student.fullName,
                                fontSize = 15.sp,
                                fontWeight = FontWeight.Bold,
                                color = JejakColors.OnSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "Wali Murid · Kelas ${student.className}",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                color = JejakColors.OnSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }

                    if (parent.isDefaultPassword && activeTab != ParentTab.AKUN) {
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
                            onOpenInfoTab = { activeTab = ParentTab.INFO },
                            externalRefreshTick = globalRefreshTick
                        )
                        ParentTab.IZIN -> ParentLeaveScreen(
                            repository = repository,
                            student = student,
                            externalRefreshTick = globalRefreshTick
                        )
                        ParentTab.INFO -> ParentInfoScreen(
                            repository = repository,
                            student = student,
                            externalRefreshTick = globalRefreshTick
                        )
                        ParentTab.AKUN -> ParentAccountScreen(
                            parent = parent,
                            student = student,
                            onChangePassword = { changePwOpen = true },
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
