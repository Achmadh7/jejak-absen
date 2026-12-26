package id.sch.sdn1.absensi

import android.Manifest
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import id.sch.sdn1.absensi.di.AppContainer
import id.sch.sdn1.absensi.ui.MainViewModel
import id.sch.sdn1.absensi.ui.components.StartupSkeletonScreen
import id.sch.sdn1.absensi.ui.navigation.MainParentApp
import id.sch.sdn1.absensi.ui.navigation.MainTeacherApp
import id.sch.sdn1.absensi.ui.screens.LoginScreen
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.ui.theme.JejakHadirTheme
import id.sch.sdn1.absensi.ui.theme.couiScreenTransition
import id.sch.sdn1.absensi.util.JejakMessagingService
import id.sch.sdn1.absensi.util.NotificationPollWorker
import id.sch.sdn1.absensi.util.SystemNotifier
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {

    private val appContainer: AppContainer by lazy {
        AppContainer(applicationContext)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        SystemNotifier.ensureChannels(applicationContext)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.light(
                android.graphics.Color.TRANSPARENT,
                android.graphics.Color.TRANSPARENT
            ),
            navigationBarStyle = SystemBarStyle.light(
                android.graphics.Color.WHITE,
                android.graphics.Color.WHITE
            )
        )

        setContent {
            JejakHadirTheme {
                val mainVm: MainViewModel = viewModel(
                    factory = MainViewModel.Factory(
                        repository = appContainer.repository,
                        sessionExpiredEvents = appContainer.sessionExpiredEvents
                    )
                )
                val uiState by mainVm.uiState.collectAsStateWithLifecycle()
                val activePopup by SystemNotifier.latestPopup.collectAsStateWithLifecycle()
                val lifecycleOwner = LocalLifecycleOwner.current
                val notifPermissionLauncher = rememberLauncherForActivityResult(
                    ActivityResultContracts.RequestPermission()
                ) { }

                LaunchedEffect(activePopup?.key) {
                    if (activePopup != null) {
                        delay(4_500L)
                        SystemNotifier.dismissPopup()
                    }
                }

                LaunchedEffect(uiState.checkingAuth, uiState.isLoggedIn) {
                    if (uiState.checkingAuth) return@LaunchedEffect
                    if (uiState.isLoggedIn) {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                            !SystemNotifier.hasNotificationPermission(applicationContext)
                        ) {
                            notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                        }
                        val fcmActive = JejakMessagingService.syncToken(
                            applicationContext,
                            appContainer.repository
                        )
                        if (fcmActive) {
                            NotificationPollWorker.cancel(applicationContext)
                        } else {
                            NotificationPollWorker.schedule(applicationContext)
                            NotificationPollWorker.pollOnce(
                                applicationContext,
                                appContainer.repository
                            )
                        }
                    } else {
                        NotificationPollWorker.cancel(applicationContext)
                        SystemNotifier.clearSeen(applicationContext)
                    }
                }

                // Fallback polling runs only when Firebase is not configured in this build.
                LaunchedEffect(lifecycleOwner, uiState.isLoggedIn) {
                    if (!uiState.isLoggedIn || JejakMessagingService.isAvailable(applicationContext)) {
                        return@LaunchedEffect
                    }
                    lifecycleOwner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
                        while (true) {
                            delay(20_000L)
                            NotificationPollWorker.pollOnce(
                                applicationContext,
                                appContainer.repository
                            )
                        }
                    }
                }

                LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
                    SystemNotifier.isAppForeground = true
                    if (uiState.isLoggedIn) {
                        mainVm.refreshProfileSilent()
                    }
                }

                LifecycleEventEffect(Lifecycle.Event.ON_PAUSE) {
                    SystemNotifier.isAppForeground = false
                }

                val routeKey = when {
                    uiState.checkingAuth -> 0
                    !uiState.isLoggedIn -> 1
                    uiState.accountType == "PARENT" -> 2
                    else -> 3
                }
                Box(modifier = Modifier.fillMaxSize()) {
                    AnimatedContent(
                        targetState = routeKey,
                        transitionSpec = { couiScreenTransition(forward = targetState >= initialState) },
                        label = "root_screen_transition"
                    ) { key ->
                        when (key) {
                            0 -> StartupSkeletonScreen()
                            1 -> LoginScreen(
                                repository = appContainer.repository,
                                initialBannerError = uiState.sessionError,
                                onLoginSuccess = { teacher, classes ->
                                    mainVm.onLoginSuccess(teacher, classes)
                                },
                                onParentLoginSuccess = { parent, student ->
                                    mainVm.onParentLoginSuccess(parent, student)
                                }
                            )
                            2 -> MainParentApp(
                                repository = appContainer.repository,
                                sessionState = uiState,
                                onRefreshProfile = { mainVm.refreshProfileSilent() },
                                onLogout = {
                                    lifecycleScope.launch {
                                        JejakMessagingService.unregisterAndClear(
                                            applicationContext,
                                            appContainer.repository
                                        )
                                        mainVm.logout()
                                    }
                                }
                            )
                            else -> MainTeacherApp(
                                repository = appContainer.repository,
                                sessionState = uiState,
                                onSelectClass = { mainVm.selectClass(it) },
                                onRefreshProfile = { mainVm.refreshProfileSilent() },
                                onLogout = {
                                    lifecycleScope.launch {
                                        JejakMessagingService.unregisterAndClear(
                                            applicationContext,
                                            appContainer.repository
                                        )
                                        mainVm.logout()
                                    }
                                }
                            )
                        }
                    }

                    AnimatedVisibility(
                        visible = activePopup != null,
                        enter = slideInVertically { -it } + fadeIn(),
                        exit = slideOutVertically { -it } + fadeOut(),
                        modifier = Modifier
                            .align(Alignment.TopCenter)
                            .statusBarsPadding()
                            .padding(horizontal = 14.dp, vertical = 10.dp)
                    ) {
                        activePopup?.let { popup ->
                            Surface(
                                shape = RoundedCornerShape(16.dp),
                                color = JejakColors.SurfaceContainer,
                                shadowElevation = 10.dp,
                                border = BorderStroke(1.dp, JejakColors.OutlineVariant),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { SystemNotifier.dismissPopup() }
                            ) {
                                Row(
                                    modifier = Modifier.padding(start = 12.dp, end = 4.dp, top = 10.dp, bottom = 10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(36.dp)
                                            .clip(RoundedCornerShape(10.dp))
                                            .background(JejakColors.PrimaryContainer),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.Notifications,
                                            contentDescription = null,
                                            tint = JejakColors.OnPrimaryContainer,
                                            modifier = Modifier.size(19.dp)
                                        )
                                    }
                                    Column(
                                        modifier = Modifier.weight(1f),
                                        verticalArrangement = Arrangement.spacedBy(2.dp)
                                    ) {
                                        Text(
                                            text = popup.title,
                                            fontSize = 13.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = JejakColors.OnSurface,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        Text(
                                            text = popup.body,
                                            fontSize = 11.5.sp,
                                            color = JejakColors.OnSurfaceVariant,
                                            maxLines = 2,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                    IconButton(
                                        onClick = { SystemNotifier.dismissPopup() },
                                        modifier = Modifier.size(36.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.Close,
                                            contentDescription = "Tutup notifikasi",
                                            tint = JejakColors.OnSurfaceVariantStrong,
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
    }
}
