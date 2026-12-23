package id.sch.sdn1.absensi.ui.navigation

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.Assessment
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
import id.sch.sdn1.absensi.ui.screens.parent.ParentHistoryScreen
import id.sch.sdn1.absensi.ui.screens.parent.ParentHomeScreen
import id.sch.sdn1.absensi.ui.screens.parent.ParentInfoScreen
import id.sch.sdn1.absensi.ui.screens.parent.ParentLeaveScreen
import id.sch.sdn1.absensi.ui.theme.JejakColors

enum class ParentTab(val label: String, val icon: ImageVector) {
    BERANDA("Beranda", Icons.Rounded.Home),
    REKAP("Rekap", Icons.Rounded.Assessment),
    IZIN("Izin", Icons.Rounded.EventNote),
    INFO("Info", Icons.Rounded.Campaign)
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
                        Row(
                            modifier = Modifier.weight(1f),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(Color(0xFFE0F2FE)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.FamilyRestroom,
                                    contentDescription = null,
                                    tint = Color(0xFF0369A1),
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
                                        .background(Color(0xFFE0F2FE)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Person,
                                        contentDescription = null,
                                        tint = Color(0xFF0369A1),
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
                                onDismissRequest = { accountMenuOpen = false }
                            ) {
                                Column(
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)
                                ) {
                                    Text(
                                        text = parent.fullName,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold
                                    )
                                    Text(
                                        text = "@${parent.username} · NIS ${student.nis}",
                                        fontSize = 11.sp,
                                        color = JejakColors.OnSurfaceVariant
                                    )
                                }
                                HorizontalDivider()
                                DropdownMenuItem(
                                    leadingIcon = { Icon(Icons.Rounded.Key, contentDescription = null) },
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
                                    text = {
                                        Text(
                                            "Keluar",
                                            color = JejakColors.Error,
                                            fontWeight = FontWeight.Bold
                                        )
                                    },
                                    onClick = {
                                        accountMenuOpen = false
                                        onLogout()
                                    }
                                )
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
                        ParentTab.entries.forEach { tab ->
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
                                    selectedIconColor = Color(0xFF0369A1),
                                    selectedTextColor = Color(0xFF0369A1),
                                    indicatorColor = Color(0xFFE0F2FE),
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
                ParentTab.BERANDA -> ParentHomeScreen(
                    repository = repository,
                    student = student,
                    onOpenLeaveTab = { activeTab = ParentTab.IZIN },
                    onOpenInfoTab = { activeTab = ParentTab.INFO }
                )
                ParentTab.REKAP -> ParentHistoryScreen(
                    repository = repository,
                    student = student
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
