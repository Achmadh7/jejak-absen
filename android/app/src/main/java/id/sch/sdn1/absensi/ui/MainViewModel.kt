package id.sch.sdn1.absensi.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import id.sch.sdn1.absensi.data.model.ParentLinkedStudent
import id.sch.sdn1.absensi.data.model.ParentProfile
import id.sch.sdn1.absensi.data.model.PrivateSettingsSummary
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
    val privateSettings: PrivateSettingsSummary = PrivateSettingsSummary(),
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

    init {
        viewModelScope.launch {
            sessionExpiredEvents.collect {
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
            if (!repository.hasSavedToken()) {
                _uiState.value = AppSessionUiState(checkingAuth = false, isLoggedIn = false)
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
            _uiState.value = AppSessionUiState(
                checkingAuth = false,
                isLoggedIn = true,
                accountType = "TEACHER",
                teacher = teacher,
                classes = classes,
                selectedClassId = nextClassId,
                sessionError = null
            )
            // Pull full profile + privateSettings silently
            loadProfile(forceLoading = false)
        }
    }

    fun onParentLoginSuccess(
        parent: ParentProfile,
        student: ParentLinkedStudent
    ) {
        viewModelScope.launch {
            _uiState.value = AppSessionUiState(
                checkingAuth = false,
                isLoggedIn = true,
                accountType = "PARENT",
                parent = parent,
                linkedStudent = student,
                sessionError = null
            )
            loadProfile(forceLoading = false)
        }
    }

    fun selectClass(classId: String) {
        viewModelScope.launch {
            repository.saveSelectedClassId(classId)
            _uiState.update { it.copy(selectedClassId = classId) }
        }
    }

    fun refreshProfileSilent() {
        if (!_uiState.value.isLoggedIn) return
        viewModelScope.launch {
            loadProfile(forceLoading = false)
        }
    }

    private suspend fun loadProfile(forceLoading: Boolean) {
        if (forceLoading) {
            _uiState.update { it.copy(checkingAuth = true) }
        }
        when (val result = repository.fetchMe()) {
            is RepoResult.Success -> {
                val me = result.data
                if (me.accountType == "PARENT") {
                    val parent = me.parent
                    val student = me.student
                    if (parent == null || student == null) {
                        repository.logout()
                        _uiState.value = AppSessionUiState(
                            checkingAuth = false,
                            isLoggedIn = false,
                            sessionError = "Data anak untuk akun Wali Murid tidak ditemukan."
                        )
                        return
                    }
                    _uiState.value = AppSessionUiState(
                        checkingAuth = false,
                        isLoggedIn = true,
                        accountType = "PARENT",
                        parent = parent,
                        linkedStudent = student,
                        sessionError = null
                    )
                    return
                }

                val teacher = me.teacher
                if (teacher == null) {
                    repository.logout()
                    _uiState.value = AppSessionUiState(
                        checkingAuth = false,
                        isLoggedIn = false,
                        sessionError = "Profil guru tidak ditemukan."
                    )
                    return
                }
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
                    privateSettings = me.privateSettings,
                    sessionError = null
                )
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
