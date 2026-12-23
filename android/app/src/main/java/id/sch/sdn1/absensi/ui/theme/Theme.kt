package id.sch.sdn1.absensi.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

/**
 * ColorOS 16 / COUI inspired Light theme tokens (ref: suqi8/coui) with COUI Blue accent.
 */
object JejakColors {
    val Primary = Color(0xFF2A6DF4)
    val OnPrimary = Color(0xFFFFFFFF)
    val PrimaryContainer = Color(0xFFEAF1FF)
    val OnPrimaryContainer = Color(0xFF1E54C7)

    val Surface = Color(0xFFF5F6F8)
    val SurfaceContainer = Color(0xFFFFFFFF)
    val OnSurface = Color(0xFF111827)
    val OnSurfaceVariant = Color(0xFF64748B)
    val OutlineVariant = Color(0xFFE6E9EF)

    val Error = Color(0xFFDC2626)
    val ErrorContainer = Color(0xFFFEE2E2)
    val OnErrorContainer = Color(0xFF991B1B)

    val Ok = Color(0xFF059669)
    val OkContainer = Color(0xFFD1FAE5)
    val Sick = Color(0xFF0284C7)
    val SickContainer = Color(0xFFE0F2FE)
    val Permit = Color(0xFF7C3AED)
    val PermitContainer = Color(0xFFEDE9FE)
    val Absent = Color(0xFFE11D48)
    val AbsentContainer = Color(0xFFFFE4E6)
    val WarningBg = Color(0xFFFEF3C7)
    val WarningText = Color(0xFFB45309)

    // Floating capsule ("bun") navbar tokens
    val FloatingBarBg = Color(0xE6FFFFFF)
    val FloatingBarBorder = Color(0x14111827)
}

object CouiShapes {
    val HeroCard = RoundedCornerShape(24.dp)
    val Card = RoundedCornerShape(18.dp)
    val Control = RoundedCornerShape(14.dp)
}

private val CouiLightShapes = Shapes(
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(18.dp),
    large = RoundedCornerShape(24.dp)
)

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
        shapes = CouiLightShapes,
        content = content
    )
}
