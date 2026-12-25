package id.sch.sdn1.absensi

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedContent
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import id.sch.sdn1.absensi.di.AppContainer
import id.sch.sdn1.absensi.ui.MainViewModel
import id.sch.sdn1.absensi.ui.components.StartupSkeletonScreen
import id.sch.sdn1.absensi.ui.navigation.MainParentApp
import id.sch.sdn1.absensi.ui.navigation.MainTeacherApp
import id.sch.sdn1.absensi.ui.screens.LoginScreen
import id.sch.sdn1.absensi.ui.theme.JejakHadirTheme
import id.sch.sdn1.absensi.ui.theme.couiScreenTransition
import kotlinx.coroutines.delay

class MainActivity : ComponentActivity() {

    private val appContainer: AppContainer by lazy {
        AppContainer(applicationContext)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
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

                LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
                    if (uiState.isLoggedIn) {
                        mainVm.refreshProfileSilent()
                    }
                }

                LaunchedEffect(uiState.isLoggedIn) {
                    if (!uiState.isLoggedIn) return@LaunchedEffect
                    while (true) {
                        delay(60_000L)
                        mainVm.refreshProfileSilent()
                    }
                }

                val routeKey = when {
                    uiState.checkingAuth -> 0
                    !uiState.isLoggedIn -> 1
                    uiState.accountType == "PARENT" -> 2
                    else -> 3
                }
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
                            onLogout = { mainVm.logout() }
                        )
                        else -> MainTeacherApp(
                            repository = appContainer.repository,
                            sessionState = uiState,
                            onSelectClass = { mainVm.selectClass(it) },
                            onRefreshProfile = { mainVm.refreshProfileSilent() },
                            onLogout = { mainVm.logout() }
                        )
                    }
                }
            }
        }
    }
}
