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
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Key
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.ui.AppSessionUiState
import id.sch.sdn1.absensi.ui.components.CouiFloatingBottomBar
import id.sch.sdn1.absensi.ui.components.CouiNavItem
import id.sch.sdn1.absensi.ui.screens.ChangePasswordDialog
import id.sch.sdn1.absensi.ui.screens.DashboardScreen
import id.sch.sdn1.absensi.ui.screens.ScannerScreen
import id.sch.sdn1.absensi.ui.screens.SettingsScreen
import id.sch.sdn1.absensi.ui.screens.StudentsScreen
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.ui.theme.couiScreenTransition
import id.sch.sdn1.absensi.ui.theme.couiTabTransition

enum class TeacherTab(val label: String, val icon: ImageVector) {
    DASHBOARD("Dashboard", Icons.Rounded.Home),
    SCAN("Scan", Icons.Rounded.QrCodeScanner),
    STUDENTS("Siswa", Icons.Rounded.Groups)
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
    var settingsOpen by remember { mutableStateOf(false) }
    var changePwOpen by remember { mutableStateOf(false) }

    BackHandler(enabled = settingsOpen) {
        settingsOpen = false
    }
    BackHandler(enabled = !settingsOpen && activeTab != TeacherTab.DASHBOARD) {
        activeTab = TeacherTab.DASHBOARD
    }

    AnimatedContent(
        targetState = settingsOpen,
        transitionSpec = { couiScreenTransition(forward = targetState) },
        label = "teacher_settings_transition"
    ) { isSettings ->
        if (isSettings) {
            SettingsScreen(
                repository = repository,
                teacher = teacher,
                privateSettings = sessionState.privateSettings,
                onBack = { settingsOpen = false },
                onSettingsSaved = onRefreshProfile,
                onLogout = {
                    settingsOpen = false
                    onLogout()
                }
            )
        } else {
    Scaffold(
        containerColor = JejakColors.Surface,
        topBar = {
            Surface(
                color = JejakColors.SurfaceContainer,
                shadowElevation = 1.dp
            ) {
                Column(modifier = Modifier.statusBarsPadding()) {
                    HorizontalDivider(color = JejakColors.OutlineVariant)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        // Class Selector Pill
                        var classMenuOpen by remember { mutableStateOf(false) }
                        Box(modifier = Modifier.weight(1f, fill = false)) {
                            Row(
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .border(1.dp, JejakColors.OutlineVariant, CircleShape)
                                    .background(JejakColors.Surface)
                                    .clickable(enabled = sessionState.classes.isNotEmpty()) {
                                        classMenuOpen = true
                                    }
                                    .padding(horizontal = 12.dp, vertical = 7.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = sessionState.selectedClass?.displayLabel()
                                        ?: "Belum ada kelas",
                                    fontSize = 12.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = JejakColors.OnSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f, fill = false)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Icon(
                                    imageVector = Icons.Rounded.ExpandMore,
                                    contentDescription = "Pilih kelas",
                                    modifier = Modifier.size(16.dp),
                                    tint = JejakColors.OnSurfaceVariant
                                )
                            }

                            DropdownMenu(
                                expanded = classMenuOpen,
                                onDismissRequest = { classMenuOpen = false },
                                shape = RoundedCornerShape(18.dp),
                                containerColor = JejakColors.SurfaceContainer,
                                tonalElevation = 0.dp,
                                shadowElevation = 10.dp,
                                border = BorderStroke(1.dp, JejakColors.OutlineVariant)
                            ) {
                                sessionState.classes.forEach { tc ->
                                    val isSelected = tc.id == sessionState.selectedClassId
                                    DropdownMenuItem(
                                        modifier = Modifier
                                            .padding(horizontal = 6.dp, vertical = 2.dp)
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(
                                                if (isSelected) JejakColors.PrimaryContainer
                                                else Color.Transparent
                                            ),
                                        text = {
                                            Text(
                                                text = tc.displayLabel(),
                                                fontSize = 12.5.sp,
                                                fontWeight = if (isSelected) {
                                                    FontWeight.Bold
                                                } else {
                                                    FontWeight.Medium
                                                },
                                                color = if (isSelected) {
                                                    JejakColors.OnPrimaryContainer
                                                } else {
                                                    JejakColors.OnSurface
                                                }
                                            )
                                        },
                                        trailingIcon = if (isSelected) {
                                            {
                                                Icon(
                                                    imageVector = Icons.Rounded.Check,
                                                    contentDescription = null,
                                                    tint = JejakColors.Primary,
                                                    modifier = Modifier.size(16.dp)
                                                )
                                            }
                                        } else null,
                                        onClick = {
                                            classMenuOpen = false
                                            onSelectClass(tc.id)
                                        }
                                    )
                                }
                            }
                        }

                        Spacer(modifier = Modifier.width(10.dp))

                        // Account Dropdown Menu (Top Right)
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
                                    text = teacher.name.substringBefore(" "),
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
                                modifier = Modifier.width(248.dp)
                            ) {
                                Column(
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                                    verticalArrangement = Arrangement.spacedBy(2.dp)
                                ) {
                                    Text(
                                        text = teacher.name,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = JejakColors.OnSurface,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "@${teacher.emailPrefix} · ${teacher.schoolName}",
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
                                            Icons.Rounded.Settings,
                                            contentDescription = null,
                                            tint = JejakColors.OnSurfaceVariant,
                                            modifier = Modifier.size(18.dp)
                                        )
                                    },
                                    text = {
                                        Text(
                                            "Pengaturan & WhatsApp",
                                            fontSize = 12.5.sp,
                                            fontWeight = FontWeight.Medium
                                        )
                                    },
                                    onClick = {
                                        accountMenuOpen = false
                                        settingsOpen = true
                                    }
                                )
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
                    HorizontalDivider(color = JejakColors.OutlineVariant)
                }
            }
        },
        bottomBar = {
            CouiFloatingBottomBar(
                items = TeacherTab.entries.map { CouiNavItem(it, it.label, it.icon) },
                selectedKey = activeTab,
                onSelect = { activeTab = it },
                activeBubbleColor = JejakColors.PrimaryContainer,
                activeContentColor = JejakColors.Primary
            )
        }
    ) { innerPadding: PaddingValues ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            AnimatedContent(
                targetState = activeTab,
                transitionSpec = { couiTabTransition(forward = targetState.ordinal >= initialState.ordinal) },
                label = "teacher_tab_transition"
            ) { tab ->
                when (tab) {
                    TeacherTab.DASHBOARD -> DashboardScreen(
                        repository = repository,
                        teacher = teacher,
                        selectedClass = sessionState.selectedClass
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
                        onClassesChanged = onRefreshProfile
                    )
                }
            }
        }
    }
        }
    }

    if (changePwOpen) {
        ChangePasswordDialog(
            repository = repository,
            onDismiss = { changePwOpen = false },
            onSuccess = {
                changePwOpen = false
                onRefreshProfile()
            }
        )
    }
}
