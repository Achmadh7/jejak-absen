package id.sch.sdn1.absensi.ui.navigation

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.EventNote
import androidx.compose.material.icons.rounded.FamilyRestroom
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Key
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.max
import androidx.compose.ui.unit.sp
import id.sch.sdn1.absensi.R
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.ui.AppSessionUiState
import id.sch.sdn1.absensi.ui.components.CouiFloatingBottomBar
import id.sch.sdn1.absensi.ui.components.CouiNavItem
import id.sch.sdn1.absensi.ui.components.LocalPageBackdrop
import id.sch.sdn1.absensi.ui.components.rememberMaterialBackdropProvider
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
    val floatingBarInset = 88.dp + navBottom
    val backdrop = rememberPageBackdrop()
    val materialBackdrop = rememberMaterialBackdropProvider(backdrop)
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
                            .padding(horizontal = 14.dp, vertical = 10.dp),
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
                                    .size(34.dp)
                                    .clip(RoundedCornerShape(10.dp))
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
                                    fontSize = 13.5.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = JejakColors.OnSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "Wali Murid · Kelas ${student.className}",
                                    fontSize = 11.sp,
                                    color = JejakColors.OnSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }

                        var accountMenuOpen by remember { mutableStateOf(false) }
                        Box {
                            Row(
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .border(1.dp, JejakColors.OutlineVariant, CircleShape)
                                    .background(JejakColors.Surface)
                                    .clickable { accountMenuOpen = true }
                                    .padding(horizontal = 10.dp, vertical = 6.dp),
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
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = JejakColors.OnSurface,
                                    maxLines = 1
                                )
                            }

                            DropdownMenu(
                                expanded = accountMenuOpen,
                                onDismissRequest = { accountMenuOpen = false },
                                shape = RoundedCornerShape(18.dp),
                                containerColor = JejakColors.SurfaceContainer,
                                tonalElevation = 0.dp,
                                shadowElevation = 10.dp,
                                border = BorderStroke(1.dp, JejakColors.OutlineVariant),
                                modifier = Modifier.width(236.dp)
                            ) {
                                Column(
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                                    verticalArrangement = Arrangement.spacedBy(2.dp)
                                ) {
                                    Text(
                                        text = parent.fullName,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = JejakColors.OnSurface,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "@${parent.username} · NIS ${student.nis}",
                                        fontSize = 11.sp,
                                        color = JejakColors.OnSurfaceVariant,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                HorizontalDivider(color = JejakColors.OutlineVariant)
                                Spacer(modifier = Modifier.height(4.dp))
                                DropdownMenuItem(
                                    modifier = Modifier
                                        .padding(horizontal = 6.dp)
                                        .clip(RoundedCornerShape(10.dp)),
                                    leadingIcon = {
                                        Icon(
                                            Icons.Rounded.Key,
                                            contentDescription = null,
                                            tint = JejakColors.OnSurfaceVariant,
                                            modifier = Modifier.size(18.dp)
                                        )
                                    },
                                    text = {
                                        Text(
                                            "Ganti Kata Sandi",
                                            fontSize = 12.5.sp,
                                            fontWeight = FontWeight.Medium
                                        )
                                    },
                                    onClick = {
                                        accountMenuOpen = false
                                        changePwOpen = true
                                    }
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                                HorizontalDivider(color = JejakColors.OutlineVariant)
                                Spacer(modifier = Modifier.height(4.dp))
                                DropdownMenuItem(
                                    modifier = Modifier
                                        .padding(horizontal = 6.dp)
                                        .clip(RoundedCornerShape(10.dp)),
                                    leadingIcon = {
                                        Icon(
                                            Icons.AutoMirrored.Rounded.Logout,
                                            contentDescription = null,
                                            tint = JejakColors.Error,
                                            modifier = Modifier.size(18.dp)
                                        )
                                    },
                                    text = {
                                        Text(
                                            "Keluar",
                                            fontSize = 12.5.sp,
                                            color = JejakColors.Error,
                                            fontWeight = FontWeight.Bold
                                        )
                                    },
                                    onClick = {
                                        accountMenuOpen = false
                                        onLogout()
                                    }
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                            }
                        }
                    }

                    if (parent.isDefaultPassword) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(JejakColors.WarningBg)
                                .clickable { changePwOpen = true }
                                .padding(horizontal = 14.dp, vertical = 7.dp),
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
                                text = "Kata sandi baru saja di-reset Admin. Ketuk untuk mengganti sandi pribadi.",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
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
                LocalMaterialBackdrop provides materialBackdrop
            ) {
                CouiFloatingBottomBar(
                    items = ParentTab.entries.map { CouiNavItem(it, stringResource(it.labelRes), it.icon) },
                    selectedKey = activeTab,
                    onSelect = { if (it != activeTab) activeTab = it }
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
