package id.sch.sdn1.absensi.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import id.sch.sdn1.absensi.data.model.ParentLinkedStudent
import id.sch.sdn1.absensi.data.model.ParentProfile
import id.sch.sdn1.absensi.data.model.TeacherClass
import id.sch.sdn1.absensi.data.model.TeacherProfile
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class AppSessionUiState(
    val checkingAuth: Boolean = true,
    val isLoggedIn: Boolean = false,
    val accountType: String = "TEACHER", // "TEACHER" | "PARENT"
    val teacher: TeacherProfile? = null,
    val classes: List<TeacherClass> = emptyList(),
    val selectedClassId: String = "",
    val parent: ParentProfile? = null,
    val linkedStudent: ParentLinkedStudent? = null,
    val sessionError: String? = null
) {
    val selectedClass: TeacherClass?
        get() = classes.firstOrNull { it.id == selectedClassId } ?: classes.firstOrNull()
}

class MainViewModel(
    private val repository: AttendanceRepository,
    sessionExpiredEvents: Flow<Unit>
) : ViewModel() {

    private val _uiState = MutableStateFlow(AppSessionUiState())
    val uiState: StateFlow<AppSessionUiState> = _uiState.asStateFlow()

    private var lastProfileRefreshMs: Long = 0L
    private var isRefreshingProfile: Boolean = false

    init {
        viewModelScope.launch {
            sessionExpiredEvents.collect {
                lastProfileRefreshMs = 0L
                _uiState.value = AppSessionUiState(
                    checkingAuth = false,
                    isLoggedIn = false,
                    sessionError = "Sesi berakhir. Silakan login kembali."
                )
            }
        }
        bootstrapSession()
    }

    fun bootstrapSession() {
        viewModelScope.launch {
            if (!repository.loadSavedSession()) {
                _uiState.value = AppSessionUiState(checkingAuth = false, isLoggedIn = false)
                return@launch
            }
            val cached = repository.getCachedMe()
            if (cached != null && applyMe(cached)) {
                loadProfile(forceLoading = false)
                return@launch
            }
            _uiState.update { it.copy(checkingAuth = true, sessionError = null) }
            loadProfile(forceLoading = false)
        }
    }

    fun onLoginSuccess(
        teacher: TeacherProfile,
        classes: List<TeacherClass>,
        preferredClassId: String? = null
    ) {
        viewModelScope.launch {
            val saved = preferredClassId ?: repository.getSavedClassId()
            val nextClassId = classes.firstOrNull { it.id == saved }?.id
                ?: classes.firstOrNull()?.id.orEmpty()
            if (nextClassId.isNotEmpty()) {
                repository.saveSelectedClassId(nextClassId)
            }
            lastProfileRefreshMs = System.currentTimeMillis()
            _uiState.value = AppSessionUiState(
                checkingAuth = false,
                isLoggedIn = true,
                accountType = "TEACHER",
                teacher = teacher,
                classes = classes,
                selectedClassId = nextClassId,
                sessionError = null
            )
        }
    }

    fun onParentLoginSuccess(
        parent: ParentProfile,
        student: ParentLinkedStudent
    ) {
        viewModelScope.launch {
            lastProfileRefreshMs = System.currentTimeMillis()
            _uiState.value = AppSessionUiState(
                checkingAuth = false,
                isLoggedIn = true,
                accountType = "PARENT",
                parent = parent,
                linkedStudent = student,
                sessionError = null
            )
        }
    }

    fun selectClass(classId: String) {
        viewModelScope.launch {
            repository.saveSelectedClassId(classId)
            _uiState.update { it.copy(selectedClassId = classId) }
        }
    }

    fun refreshProfileSilent(force: Boolean = false) {
        if (!_uiState.value.isLoggedIn) return
        val now = System.currentTimeMillis()
        if (!force && (isRefreshingProfile || now - lastProfileRefreshMs < PROFILE_REFRESH_COOLDOWN_MS)) {
            return
        }
        viewModelScope.launch {
            loadProfile(forceLoading = false)
        }
    }

    private suspend fun applyMe(me: id.sch.sdn1.absensi.data.model.MeResponse): Boolean {
        if (me.accountType == "PARENT") {
            val parent = me.parent ?: return false
            val student = me.student ?: return false
            _uiState.value = AppSessionUiState(
                checkingAuth = false,
                isLoggedIn = true,
                accountType = "PARENT",
                parent = parent,
                linkedStudent = student,
                sessionError = null
            )
            return true
        }

        val teacher = me.teacher ?: return false
        val saved = _uiState.value.selectedClassId.takeIf { it.isNotBlank() }
            ?: repository.getSavedClassId()
        val nextId = me.classes.firstOrNull { it.id == saved }?.id
            ?: me.classes.firstOrNull()?.id.orEmpty()
        if (nextId.isNotEmpty()) {
            repository.saveSelectedClassId(nextId)
        }
        _uiState.value = AppSessionUiState(
            checkingAuth = false,
            isLoggedIn = true,
            accountType = "TEACHER",
            teacher = teacher,
            classes = me.classes,
            selectedClassId = nextId,
            sessionError = null
        )
        return true
    }

    private suspend fun loadProfile(forceLoading: Boolean) {
        if (isRefreshingProfile) return
        isRefreshingProfile = true
        try {
            if (forceLoading) {
                _uiState.update { it.copy(checkingAuth = true) }
            }
            when (val result = repository.fetchMe()) {
                is RepoResult.Success -> {
                    val me = result.data
                    if (!applyMe(me)) {
                        repository.logout()
                        _uiState.value = AppSessionUiState(
                            checkingAuth = false,
                            isLoggedIn = false,
                            sessionError = if (me.accountType == "PARENT") {
                                "Data anak untuk akun Wali Murid tidak ditemukan."
                            } else {
                                "Profil guru tidak ditemukan."
                            }
                        )
                        return
                    }
                    lastProfileRefreshMs = System.currentTimeMillis()
                }
                is RepoResult.Error -> {
                    if (result.code == 401 || result.code == 403) {
                        repository.logout()
                        _uiState.value = AppSessionUiState(
                            checkingAuth = false,
                            isLoggedIn = false,
                            sessionError = result.message
                        )
                    } else {
                        _uiState.update {
                            it.copy(
                                checkingAuth = false,
                                sessionError = if (!it.isLoggedIn) result.message else null
                            )
                        }
                    }
                }
            }
        } finally {
            isRefreshingProfile = false
        }
    }

    private companion object {
        const val PROFILE_REFRESH_COOLDOWN_MS = 60_000L
    }

    fun logout() {
        viewModelScope.launch {
            repository.logout()
            _uiState.value = AppSessionUiState(checkingAuth = false, isLoggedIn = false)
        }
    }

    class Factory(
        private val repository: AttendanceRepository,
        private val sessionExpiredEvents: Flow<Unit>
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            return MainViewModel(repository, sessionExpiredEvents) as T
        }
    }
}
