package id.sch.sdn1.absensi.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

object JejakColors {
    val Primary = Color(0xFF0D6E6E)
    val OnPrimary = Color(0xFFFFFFFF)
    val PrimaryContainer = Color(0xFFE3F1EC)
    val OnPrimaryContainer = Color(0xFF0C5C50)

    val Surface = Color(0xFFF7F5EE)
    val SurfaceContainer = Color(0xFFFFFFFF)
    val OnSurface = Color(0xFF1C1B16)
    val OnSurfaceVariant = Color(0xFF5A564D)
    val OutlineVariant = Color(0xFFDAD5C8)

    val Error = Color(0xFF8E2A3A)
    val ErrorContainer = Color(0xFFF7E3E5)
    val OnErrorContainer = Color(0xFF8E2A3A)

    val Ok = Color(0xFF15803D)
    val OkContainer = Color(0xFFDCFCE7)
    val Sick = Color(0xFF0369A1)
    val SickContainer = Color(0xFFE0F2FE)
    val Permit = Color(0xFF6D28D9)
    val PermitContainer = Color(0xFFEDE9FE)
    val Absent = Color(0xFFBE123C)
    val AbsentContainer = Color(0xFFFFE4E6)
    val WarningBg = Color(0xFFFEF3C7)
    val WarningText = Color(0xFF92400E)
}

private val LightColorScheme = lightColorScheme(
    primary = JejakColors.Primary,
    onPrimary = JejakColors.OnPrimary,
    primaryContainer = JejakColors.PrimaryContainer,
    onPrimaryContainer = JejakColors.OnPrimaryContainer,
    background = JejakColors.Surface,
    onBackground = JejakColors.OnSurface,
    surface = JejakColors.SurfaceContainer,
    onSurface = JejakColors.OnSurface,
    surfaceVariant = JejakColors.Surface,
    onSurfaceVariant = JejakColors.OnSurfaceVariant,
    outlineVariant = JejakColors.OutlineVariant,
    error = JejakColors.Error,
    errorContainer = JejakColors.ErrorContainer,
    onErrorContainer = JejakColors.OnErrorContainer
)

@Composable
fun JejakHadirTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = LightColorScheme,
        content = content
    )
}
