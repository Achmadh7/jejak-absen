package id.sch.sdn1.absensi.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import id.sch.sdn1.absensi.R
import io.github.suqi8.coui.kmp.basic.SnackbarHostState as CouiSnackbarHostState
import io.github.suqi8.coui.kmp.theme.COUITheme
import io.github.suqi8.coui.kmp.theme.ColorSchemeMode
import io.github.suqi8.coui.kmp.theme.DarkStyle
import io.github.suqi8.coui.kmp.theme.ThemeController
import io.github.suqi8.coui.kmp.theme.darkColorScheme as couiDarkColorScheme
import io.github.suqi8.coui.kmp.theme.lightColorScheme as couiLightColorScheme

/** Dark style levels (Enhanced L*0 / Medium L*8 / Gentle L*20). */
enum class CouiDarkStyle(val label: String) {
    ENHANCED("Pekat"),
    MEDIUM("Sedang"),
    GENTLE("Lembut")
}

val LocalCouiIsDark = staticCompositionLocalOf { false }
val LocalCouiDarkStyle = staticCompositionLocalOf { CouiDarkStyle.ENHANCED }
val LocalCouiBottomBarInset = staticCompositionLocalOf { 0.dp }
val LocalCouiSnackbarHost = staticCompositionLocalOf<CouiSnackbarHostState?> { null }

/** Light/dark color tokens backed by Compose snapshot state so callers
 * recompose on theme change without turning every getter composable. */
object JejakColors {
    private var isDarkState by mutableStateOf(false)
    private var darkStyleState by mutableStateOf(CouiDarkStyle.ENHANCED)

    val IsDark: Boolean get() = isDarkState
    val DarkStyle: CouiDarkStyle get() = darkStyleState

    internal fun applyTheme(isDark: Boolean, darkStyle: CouiDarkStyle) {
        isDarkState = isDark
        darkStyleState = darkStyle
    }

    val Primary: Color
        get() = if (isDarkState) Color(0xFFF87171) else Color(0xFFD4281F)
    val OnPrimary: Color
        get() = if (isDarkState) Color(0xFF1F0909) else Color(0xFFFFFFFF)
    val PrimaryContainer: Color
        get() = if (isDarkState) Color(0x38D4281F) else Color(0xFFFDECEA)
    val OnPrimaryContainer: Color
        get() = if (isDarkState) Color(0xFFFCA5A5) else Color(0xFFA51B14)
    val PrimaryBorderTint: Color
        get() = if (isDarkState) Color(0x4DF87171) else Color(0xFFF9CFCB)

    val Surface: Color
        get() = if (!isDarkState) {
            Color(0xFFF5F6F8)
        } else {
            when (darkStyleState) {
                CouiDarkStyle.ENHANCED -> Color(0xFF000000)
                CouiDarkStyle.MEDIUM -> Color(0xFF14161A)
                CouiDarkStyle.GENTLE -> Color(0xFF282B32)
            }
        }
    val SurfaceContainer: Color
        get() = if (!isDarkState) {
            Color(0xFFFFFFFF)
        } else {
            when (darkStyleState) {
                CouiDarkStyle.ENHANCED -> Color(0xFF1C1E22)
                CouiDarkStyle.MEDIUM -> Color(0xFF22252B)
                CouiDarkStyle.GENTLE -> Color(0xFF333740)
            }
        }
    val OnSurface: Color
        get() = if (isDarkState) Color(0xFFF3F4F6) else Color(0xFF111827)
    val OnSurfaceVariant: Color
        get() = if (isDarkState) Color(0xFFCBD5E1) else Color(0xFF526071)
    val OutlineVariant: Color
        get() = if (isDarkState) Color(0xFF2C3038) else Color(0xFFE6E9EF)
    val CardHairline: Color
        get() = if (isDarkState) Color(0x14FFFFFF) else Color(0x0F111827)

    val Error: Color
        get() = if (isDarkState) Color(0xFFF87171) else Color(0xFFB91C1C)
    val ErrorContainer: Color
        get() = if (isDarkState) Color(0x33EF4444) else Color(0xFFFEE2E2)
    val OnErrorContainer: Color
        get() = if (isDarkState) Color(0xFFFCA5A5) else Color(0xFF991B1B)
    val DangerSoftBg: Color
        get() = if (isDarkState) Color(0x26EF4444) else Color(0xFFFEF2F2)

    val DisabledBg: Color
        get() = if (isDarkState) Color(0xFF262930) else Color(0xFFE8ECF2)
    val DisabledFg: Color
        get() = if (isDarkState) Color(0xFF9CA3AF) else Color(0xFF526071)
    val OutlineStrong: Color
        get() = if (isDarkState) Color(0xFF4B5563) else Color(0xFFCBD5E1)
    val OnSurfaceVariantStrong: Color
        get() = if (isDarkState) Color(0xFFCBD5E1) else Color(0xFF475569)

    val Ok: Color
        get() = if (isDarkState) Color(0xFF6EE7B7) else Color(0xFF046C4E)
    val OkContainer: Color
        get() = if (isDarkState) Color(0x2910B981) else Color(0xFFD1FAE5)
    val OnOkContainer: Color
        get() = if (isDarkState) Color(0xFF6EE7B7) else Color(0xFF046C4E)
    val Sick: Color
        get() = if (isDarkState) Color(0xFF7DD3FC) else Color(0xFF075985)
    val SickContainer: Color
        get() = if (isDarkState) Color(0x2938BDF8) else Color(0xFFE0F2FE)
    val OnSickContainer: Color
        get() = if (isDarkState) Color(0xFF7DD3FC) else Color(0xFF075985)
    val Permit: Color
        get() = if (isDarkState) Color(0xFFC4B5FD) else Color(0xFF5B21B6)
    val PermitContainer: Color
        get() = if (isDarkState) Color(0x29A78BFA) else Color(0xFFEDE9FE)
    val OnPermitContainer: Color
        get() = if (isDarkState) Color(0xFFC4B5FD) else Color(0xFF5B21B6)
    val Absent: Color
        get() = if (isDarkState) Color(0xFFFDA4AF) else Color(0xFF9F1239)
    val AbsentContainer: Color
        get() = if (isDarkState) Color(0x29F43F5E) else Color(0xFFFFE4E6)
    val OnAbsentContainer: Color
        get() = if (isDarkState) Color(0xFFFDA4AF) else Color(0xFF9F1239)
    val WarningBg: Color
        get() = if (isDarkState) Color(0x29F59E0B) else Color(0xFFFEF3C7)
    val WarningText: Color
        get() = if (isDarkState) Color(0xFFFCD34D) else Color(0xFF92400E)
    val WarningBorder: Color
        get() = if (isDarkState) Color(0x66F59E0B) else Color(0xFFFCD34D)
    val OkBorder: Color
        get() = if (isDarkState) Color(0x6610B981) else Color(0xFFA7F3D0)

    val ScannerSurface: Color = Color(0xFF0F172A)
    val ScannerAccent: Color = Color(0xFFF87171)
    val ScannerMuted: Color = Color(0xFF94A3B8)
    val ChevronMuted: Color = Color(0xFF94A3B8)

    val HeroBlueTop: Color = Color(0xFFA51B14)
    val HeroBlueMid: Color = Color(0xFFD4281F)
    val HeroBlueDeep: Color = Color(0xFF8F1711)
    val HeroBlueLight: Color = Color(0xFFE0453C)
    val HeroSubtitle: Color = Color(0xFFFEE2E2)
    val HeroGlassFill: Color = Color(0x33FFFFFF)
    val HeroGlassBorder: Color = Color(0x4DFFFFFF)

    val ShimmerBase: Color
        get() = if (isDarkState) Color(0xFF242830) else Color(0xFFE9ECF2)
    val ShimmerHighlight: Color
        get() = if (isDarkState) Color(0xFF2F3540) else Color(0xFFF5F7FA)

    val SegmentedTrack: Color
        get() = if (isDarkState) Color(0xFF262930) else Color(0xFFEAEFF5)

    val FloatingBarBg: Color
        get() = if (isDarkState) Color(0xE81C1E22) else Color(0xF5FFFFFF)
    val FloatingBarBorder: Color
        get() = if (isDarkState) Color(0x24FFFFFF) else Color(0x14111827)
}

/** Corner radii matching COUI CardListGroup row positions. */
fun cardListItemShape(index: Int, count: Int): RoundedCornerShape {
    if (count <= 1) return RoundedCornerShape(24.dp)
    return when (index) {
        0 -> RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp, bottomStart = 6.dp, bottomEnd = 6.dp)
        count - 1 -> RoundedCornerShape(topStart = 6.dp, topEnd = 6.dp, bottomStart = 24.dp, bottomEnd = 24.dp)
        else -> RoundedCornerShape(6.dp)
    }
}

private val CouiShapesScheme = Shapes(
    small = RoundedCornerShape(14.dp),
    medium = RoundedCornerShape(20.dp),
    large = RoundedCornerShape(24.dp)
)

val InterFontFamily = FontFamily(
    Font(R.font.inter_regular, FontWeight.Normal),
    Font(R.font.inter_medium, FontWeight.Medium),
    Font(R.font.inter_semibold, FontWeight.SemiBold),
    Font(R.font.inter_bold, FontWeight.Bold),
    Font(R.font.inter_extrabold, FontWeight.ExtraBold),
    Font(R.font.inter_black, FontWeight.Black)
)

private val BaseTypography = Typography()

private val InterTypography = Typography(
    displayLarge = BaseTypography.displayLarge.copy(fontFamily = InterFontFamily),
    displayMedium = BaseTypography.displayMedium.copy(fontFamily = InterFontFamily),
    displaySmall = BaseTypography.displaySmall.copy(fontFamily = InterFontFamily),
    headlineLarge = BaseTypography.headlineLarge.copy(fontFamily = InterFontFamily),
    headlineMedium = BaseTypography.headlineMedium.copy(fontFamily = InterFontFamily),
    headlineSmall = BaseTypography.headlineSmall.copy(fontFamily = InterFontFamily),
    titleLarge = BaseTypography.titleLarge.copy(fontFamily = InterFontFamily),
    titleMedium = BaseTypography.titleMedium.copy(fontFamily = InterFontFamily),
    titleSmall = BaseTypography.titleSmall.copy(fontFamily = InterFontFamily),
    bodyLarge = BaseTypography.bodyLarge.copy(fontFamily = InterFontFamily),
    bodyMedium = BaseTypography.bodyMedium.copy(fontFamily = InterFontFamily),
    bodySmall = BaseTypography.bodySmall.copy(fontFamily = InterFontFamily),
    labelLarge = BaseTypography.labelLarge.copy(fontFamily = InterFontFamily),
    labelMedium = BaseTypography.labelMedium.copy(fontFamily = InterFontFamily),
    labelSmall = BaseTypography.labelSmall.copy(fontFamily = InterFontFamily)
)

private fun buildLightColorScheme() = lightColorScheme(
    primary = Color(0xFFD4281F),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFFDECEA),
    onPrimaryContainer = Color(0xFFA51B14),
    secondary = Color(0xFF475569),
    onSecondary = Color.White,
    secondaryContainer = Color(0xFFFDECEA),
    onSecondaryContainer = Color(0xFFA51B14),
    background = Color(0xFFF5F6F8),
    onBackground = Color(0xFF111827),
    surface = Color(0xFFFFFFFF),
    onSurface = Color(0xFF111827),
    surfaceVariant = Color(0xFFF5F6F8),
    onSurfaceVariant = Color(0xFF64748B),
    surfaceContainerLowest = Color(0xFFFFFFFF),
    surfaceContainerLow = Color(0xFFFFFFFF),
    surfaceContainer = Color(0xFFFFFFFF),
    surfaceContainerHigh = Color(0xFFFFFFFF),
    surfaceContainerHighest = Color(0xFFEEF1F6),
    outline = Color(0xFFCBD5E1),
    outlineVariant = Color(0xFFE6E9EF),
    error = Color(0xFFDC2626),
    errorContainer = Color(0xFFFEE2E2),
    onErrorContainer = Color(0xFF991B1B)
)

private fun buildDarkColorScheme(style: CouiDarkStyle) = darkColorScheme(
    primary = Color(0xFFF87171),
    onPrimary = Color(0xFF1F0909),
    primaryContainer = Color(0x38D4281F),
    onPrimaryContainer = Color(0xFFFCA5A5),
    secondary = Color(0xFFCBD5E1),
    onSecondary = Color(0xFF0F172A),
    secondaryContainer = Color(0xFF262930),
    onSecondaryContainer = Color(0xFFF3F4F6),
    background = when (style) {
        CouiDarkStyle.ENHANCED -> Color(0xFF000000)
        CouiDarkStyle.MEDIUM -> Color(0xFF14161A)
        CouiDarkStyle.GENTLE -> Color(0xFF282B32)
    },
    onBackground = Color(0xFFF3F4F6),
    surface = when (style) {
        CouiDarkStyle.ENHANCED -> Color(0xFF1C1E22)
        CouiDarkStyle.MEDIUM -> Color(0xFF22252B)
        CouiDarkStyle.GENTLE -> Color(0xFF333740)
    },
    onSurface = Color(0xFFF3F4F6),
    surfaceVariant = Color(0xFF262930),
    onSurfaceVariant = Color(0xFF9CA3AF),
    surfaceContainerLowest = when (style) {
        CouiDarkStyle.ENHANCED -> Color(0xFF000000)
        CouiDarkStyle.MEDIUM -> Color(0xFF14161A)
        CouiDarkStyle.GENTLE -> Color(0xFF282B32)
    },
    surfaceContainerLow = when (style) {
        CouiDarkStyle.ENHANCED -> Color(0xFF14161A)
        CouiDarkStyle.MEDIUM -> Color(0xFF1C1E22)
        CouiDarkStyle.GENTLE -> Color(0xFF2E323A)
    },
    surfaceContainer = when (style) {
        CouiDarkStyle.ENHANCED -> Color(0xFF1C1E22)
        CouiDarkStyle.MEDIUM -> Color(0xFF22252B)
        CouiDarkStyle.GENTLE -> Color(0xFF333740)
    },
    surfaceContainerHigh = when (style) {
        CouiDarkStyle.ENHANCED -> Color(0xFF22252B)
        CouiDarkStyle.MEDIUM -> Color(0xFF282C34)
        CouiDarkStyle.GENTLE -> Color(0xFF3A3F4A)
    },
    surfaceContainerHighest = when (style) {
        CouiDarkStyle.ENHANCED -> Color(0xFF262930)
        CouiDarkStyle.MEDIUM -> Color(0xFF2F3540)
        CouiDarkStyle.GENTLE -> Color(0xFF424754)
    },
    outline = Color(0xFF374151),
    outlineVariant = Color(0xFF2C3038),
    error = Color(0xFFF87171),
    errorContainer = Color(0x33EF4444),
    onErrorContainer = Color(0xFFFCA5A5)
)

@Composable
fun JejakHadirTheme(
    darkTheme: Boolean = false,
    darkStyle: CouiDarkStyle = CouiDarkStyle.ENHANCED,
    content: @Composable () -> Unit
) {
    SideEffect {
        JejakColors.applyTheme(isDark = darkTheme, darkStyle = darkStyle)
    }
    val scheme = if (darkTheme) buildDarkColorScheme(darkStyle) else buildLightColorScheme()

    val couiController = remember(darkTheme, darkStyle) {
        ThemeController(
            colorSchemeMode = if (darkTheme) ColorSchemeMode.Dark else ColorSchemeMode.Light,
            lightColors = couiLightColorScheme(primary = Color(0xFFD4281F)),
            darkColors = couiDarkColorScheme(primary = Color(0xFFF87171)),
            keyColor = if (darkTheme) Color(0xFFF87171) else Color(0xFFD4281F),
            darkStyle = when (darkStyle) {
                CouiDarkStyle.ENHANCED -> DarkStyle.Enhanced
                CouiDarkStyle.MEDIUM -> DarkStyle.Medium
                CouiDarkStyle.GENTLE -> DarkStyle.Gentle
            }
        )
    }

    CompositionLocalProvider(
        LocalCouiIsDark provides darkTheme,
        LocalCouiDarkStyle provides darkStyle
    ) {
        COUITheme(controller = couiController) {
            MaterialTheme(
                colorScheme = scheme,
                typography = InterTypography,
                shapes = CouiShapesScheme,
                content = content
            )
        }
    }
}
