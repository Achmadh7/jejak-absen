package id.sch.sdn1.absensi

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import id.sch.sdn1.absensi.di.AppContainer
import id.sch.sdn1.absensi.ui.MainViewModel
import id.sch.sdn1.absensi.ui.navigation.MainTeacherApp
import id.sch.sdn1.absensi.ui.screens.LoginScreen
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.ui.theme.JejakHadirTheme
import kotlinx.coroutines.delay

class MainActivity : ComponentActivity() {

    private val appContainer: AppContainer by lazy {
        AppContainer(applicationContext)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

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

                when {
                    uiState.checkingAuth -> {
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .background(JejakColors.Surface),
                            contentAlignment = Alignment.Center
                        ) {
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                CircularProgressIndicator(color = JejakColors.Primary)
                                Text(
                                    text = "Memuat Jejak Absen...",
                                    fontSize = 13.sp,
                                    color = JejakColors.OnSurfaceVariant
                                )
                            }
                        }
                    }

                    !uiState.isLoggedIn -> {
                        LoginScreen(
                            repository = appContainer.repository,
                            initialBannerError = uiState.sessionError,
                            onLoginSuccess = { teacher, classes ->
                                mainVm.onLoginSuccess(teacher, classes)
                            }
                        )
                    }

                    else -> {
                        MainTeacherApp(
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
