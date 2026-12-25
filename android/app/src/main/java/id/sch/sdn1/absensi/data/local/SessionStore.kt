package id.sch.sdn1.absensi.data.local

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import id.sch.sdn1.absensi.data.model.AuthSessionTokens
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

private val Context.sessionDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "jejak_hadir_session"
)

interface TokenStorage {
    fun getAccessTokenSync(): String?
    fun getRefreshTokenSync(): String?
    fun isPersistentSession(): Boolean = true
    suspend fun preloadTokens(): Boolean = !getAccessTokenSync().isNullOrBlank()
    suspend fun saveTokens(tokens: AuthSessionTokens, persist: Boolean = true)
    suspend fun clearTokens()
    fun observeHasToken(): Flow<Boolean>
    suspend fun getSelectedClassId(): String?
    suspend fun setSelectedClassId(classId: String)
    suspend fun getAccountType(): String?
    suspend fun setAccountType(accountType: String)
}

class SessionPreferences(private val context: Context) : TokenStorage {

    private object Keys {
        val ACCESS_TOKEN = stringPreferencesKey("access_token")
        val REFRESH_TOKEN = stringPreferencesKey("refresh_token")
        val SELECTED_CLASS_ID = stringPreferencesKey("selected_class_id")
        val ACCOUNT_TYPE = stringPreferencesKey("account_type")
    }

    @Volatile
    private var cachedAccessToken: String? = null

    @Volatile
    private var cachedRefreshToken: String? = null

    @Volatile
    private var persistTokens: Boolean = true

    override fun getAccessTokenSync(): String? = cachedAccessToken

    override fun getRefreshTokenSync(): String? = cachedRefreshToken

    override fun isPersistentSession(): Boolean = persistTokens

    override suspend fun preloadTokens(): Boolean {
        val prefs = context.sessionDataStore.data.first()
        cachedAccessToken = prefs[Keys.ACCESS_TOKEN]
        cachedRefreshToken = prefs[Keys.REFRESH_TOKEN]
        persistTokens = !cachedAccessToken.isNullOrBlank()
        return persistTokens
    }

    override suspend fun saveTokens(tokens: AuthSessionTokens, persist: Boolean) {
        cachedAccessToken = tokens.accessToken
        cachedRefreshToken = tokens.refreshToken
        persistTokens = persist
        context.sessionDataStore.edit { prefs ->
            if (persist) {
                prefs[Keys.ACCESS_TOKEN] = tokens.accessToken
                prefs[Keys.REFRESH_TOKEN] = tokens.refreshToken
            } else {
                prefs.remove(Keys.ACCESS_TOKEN)
                prefs.remove(Keys.REFRESH_TOKEN)
                prefs.remove(Keys.ACCOUNT_TYPE)
            }
        }
    }

    override suspend fun clearTokens() {
        cachedAccessToken = null
        cachedRefreshToken = null
        persistTokens = true
        context.sessionDataStore.edit { prefs ->
            prefs.remove(Keys.ACCESS_TOKEN)
            prefs.remove(Keys.REFRESH_TOKEN)
            prefs.remove(Keys.SELECTED_CLASS_ID)
            prefs.remove(Keys.ACCOUNT_TYPE)
        }
    }

    override fun observeHasToken(): Flow<Boolean> =
        context.sessionDataStore.data.map { !it[Keys.ACCESS_TOKEN].isNullOrBlank() }

    override suspend fun getSelectedClassId(): String? =
        context.sessionDataStore.data.first()[Keys.SELECTED_CLASS_ID]

    override suspend fun setSelectedClassId(classId: String) {
        context.sessionDataStore.edit { prefs ->
            prefs[Keys.SELECTED_CLASS_ID] = classId
        }
    }

    override suspend fun getAccountType(): String? =
        context.sessionDataStore.data.first()[Keys.ACCOUNT_TYPE]

    override suspend fun setAccountType(accountType: String) {
        context.sessionDataStore.edit { prefs ->
            prefs[Keys.ACCOUNT_TYPE] = accountType
        }
    }
}
