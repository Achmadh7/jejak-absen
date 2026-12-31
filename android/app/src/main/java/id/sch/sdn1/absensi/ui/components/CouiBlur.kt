package id.sch.sdn1.absensi.ui.components

import android.os.Build
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import io.github.suqi8.coui.kmp.blur.Backdrop
import io.github.suqi8.coui.kmp.blur.LayerBackdrop
import io.github.suqi8.coui.kmp.blur.MaterialBlendMode
import io.github.suqi8.coui.kmp.blur.MaterialBlurStyle
import io.github.suqi8.coui.kmp.blur.couiMaterialBlur
import io.github.suqi8.coui.kmp.blur.isRuntimeShaderSupported
import io.github.suqi8.coui.kmp.blur.rememberLayerBackdrop
import io.github.suqi8.coui.kmp.effect.MaterialBlurBlendMode
import io.github.suqi8.coui.kmp.effect.MaterialBlurProvider
import io.github.suqi8.coui.kmp.effect.MaterialBlurSpec
import io.github.suqi8.coui.kmp.theme.COUITheme

/** AGSL material blur toggle; falls back opaque below API 33. */
val LocalCouiBlurEnabled = staticCompositionLocalOf { true }

/** Backdrop capturing page content behind sheets, menus, and bars. */
val LocalPageBackdrop = staticCompositionLocalOf<LayerBackdrop?> { null }

/** Returns a page backdrop over COUI's window background, or null below API 33. */
@Composable
fun rememberPageBackdrop(): LayerBackdrop? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || !LocalCouiBlurEnabled.current || !isRuntimeShaderSupported()) {
        return null
    }
    val background = COUITheme.colorScheme.backgroundWithCard
    return rememberLayerBackdrop(backgroundColor = background)
}

/** Bridges a backdrop to coui-ui popup and panel blur locals. */
@Composable
fun rememberPopupMaterialBlur(backdrop: Backdrop?): MaterialBlurProvider? {
    val active = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
        LocalCouiBlurEnabled.current &&
        backdrop != null &&
        isRuntimeShaderSupported()
    return remember(backdrop, active) {
        if (active) {
            MaterialBlurProvider { spec, shape ->
                Modifier.couiMaterialBlur(
                    backdrop = backdrop,
                    style = spec.toMaterialBlurStyle(),
                    shape = shape
                )
            }
        } else {
            null
        }
    }
}

private fun MaterialBlurSpec.toMaterialBlurStyle(): MaterialBlurStyle = MaterialBlurStyle(
    blurRadiusPx = blurRadiusPx,
    mixColor = mixColor,
    blendColor = blendColor,
    blendMode = when (blendMode) {
        MaterialBlurBlendMode.Overlay -> MaterialBlendMode.Overlay
        MaterialBlurBlendMode.ColorDodge -> MaterialBlendMode.ColorDodge
        MaterialBlurBlendMode.GlowOverlay -> MaterialBlendMode.GlowOverlay
        MaterialBlurBlendMode.GlowColorDodge -> MaterialBlendMode.GlowColorDodge
    }
)
