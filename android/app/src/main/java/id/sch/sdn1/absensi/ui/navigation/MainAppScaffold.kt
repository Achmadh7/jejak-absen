package id.sch.sdn1.absensi.ui.navigation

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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.Assessment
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
import id.sch.sdn1.absensi.ui.screens.ChangePasswordDialog
import id.sch.sdn1.absensi.ui.screens.DashboardScreen
import id.sch.sdn1.absensi.ui.screens.HistoryScreen
import id.sch.sdn1.absensi.ui.screens.ScannerScreen
import id.sch.sdn1.absensi.ui.screens.SettingsScreen
import id.sch.sdn1.absensi.ui.screens.StudentsScreen
import id.sch.sdn1.absensi.ui.theme.JejakColors

enum class TeacherTab(val label: String, val icon: ImageVector) {
    DASHBOARD("Dashboard", Icons.Rounded.Home),
    SCAN("Scan", Icons.Rounded.QrCodeScanner),
    STUDENTS("Siswa", Icons.Rounded.Groups),
    REKAP("Rekap", Icons.Rounded.Assessment)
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

    if (settingsOpen) {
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
        return
    }

    Scaffold(
        containerColor = JejakColors.Surface,
        topBar = {
            Surface(
                color = JejakColors.SurfaceContainer,
                shadowElevation = 1.dp
            ) {
                Column(modifier = Modifier.statusBarsPadding()) {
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
                                onDismissRequest = { classMenuOpen = false }
                            ) {
                                sessionState.classes.forEach { tc ->
                                    DropdownMenuItem(
                                        text = {
                                            Text(
                                                text = tc.displayLabel(),
                                                fontWeight = if (tc.id == sessionState.selectedClassId) {
                                                    FontWeight.Bold
                                                } else {
                                                    FontWeight.Normal
                                                },
                                                color = if (tc.id == sessionState.selectedClassId) {
                                                    JejakColors.Primary
                                                } else {
                                                    JejakColors.OnSurface
                                                }
                                            )
                                        },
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
                                onDismissRequest = { accountMenuOpen = false }
                            ) {
                                Column(
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)
                                ) {
                                    Text(
                                        text = teacher.name,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                    Text(
                                        text = "@${teacher.emailPrefix} · ${teacher.schoolName}",
                                        fontSize = 11.sp,
                                        color = JejakColors.OnSurfaceVariant
                                    )
                                }
                                HorizontalDivider()
                                DropdownMenuItem(
                                    leadingIcon = {
                                        Icon(Icons.Rounded.Settings, contentDescription = null)
                                    },
                                    text = { Text("Pengaturan & WhatsApp") },
                                    onClick = {
                                        accountMenuOpen = false
                                        settingsOpen = true
                                    }
                                )
                                DropdownMenuItem(
                                    leadingIcon = {
                                        Icon(Icons.Rounded.Key, contentDescription = null)
                                    },
                                    text = { Text("Ganti Kata Sandi") },
                                    onClick = {
                                        accountMenuOpen = false
                                        changePwOpen = true
                                    }
                                )
                                HorizontalDivider()
                                DropdownMenuItem(
                                    leadingIcon = {
                                        Icon(
                                            Icons.AutoMirrored.Rounded.Logout,
                                            contentDescription = null,
                                            tint = JejakColors.Error
                                        )
                                    },
                                    text = { Text("Keluar", color = JejakColors.Error, fontWeight = FontWeight.Bold) },
                                    onClick = {
                                        accountMenuOpen = false
                                        onLogout()
                                    }
                                )
                            }
                        }
                    }
                    HorizontalDivider(color = JejakColors.OutlineVariant)
                }
            }
        },
        bottomBar = {
            Surface(
                color = Color.White,
                shadowElevation = 6.dp
            ) {
                Column(modifier = Modifier.navigationBarsPadding()) {
                    HorizontalDivider(color = JejakColors.OutlineVariant)
                    NavigationBar(
                        containerColor = Color.White,
                        tonalElevation = 0.dp,
                        modifier = Modifier.height(64.dp)
                    ) {
                        TeacherTab.entries.forEach { tab ->
                            val selected = activeTab == tab
                            NavigationBarItem(
                                selected = selected,
                                onClick = { activeTab = tab },
                                icon = {
                                    Icon(
                                        imageVector = tab.icon,
                                        contentDescription = tab.label,
                                        modifier = Modifier.size(21.dp)
                                    )
                                },
                                label = {
                                    Text(
                                        text = tab.label,
                                        fontSize = 11.sp,
                                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium
                                    )
                                },
                                colors = NavigationBarItemDefaults.colors(
                                    selectedIconColor = JejakColors.Primary,
                                    selectedTextColor = JejakColors.Primary,
                                    indicatorColor = JejakColors.PrimaryContainer,
                                    unselectedIconColor = JejakColors.OnSurfaceVariant,
                                    unselectedTextColor = JejakColors.OnSurfaceVariant
                                )
                            )
                        }
                    }
                }
            }
        }
    ) { innerPadding: PaddingValues ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            when (activeTab) {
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
                TeacherTab.REKAP -> HistoryScreen(
                    repository = repository,
                    selectedClass = sessionState.selectedClass
                )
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
