package id.sch.sdn1.absensi.ui.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import id.sch.sdn1.absensi.ui.theme.JejakColors
import io.github.suqi8.coui.kmp.basic.FloatingNavigationBar
import io.github.suqi8.coui.kmp.basic.FloatingNavigationBarDefaults
import io.github.suqi8.coui.kmp.basic.FloatingNavigationBarItem
import io.github.suqi8.coui.kmp.effect.LocalMaterialBackdrop
import io.github.suqi8.coui.kmp.theme.COUITheme

data class CouiNavItem<T>(
    val key: T,
    val label: String,
    val icon: ImageVector
)

/**
 * Official COUI 17 FloatingNavigationBar wrapper.
 * Uses a high-opacity Light/Dark capsule without sampling the animated LayerBackdrop so the bar
 * never blanks out or disappears during tab transitions (especially with TextureView camera preview),
 * while preserving COUI 17 squircle geometry, shadow, slide-to-select, and built-in haptics.
 */
@Composable
fun <T> CouiFloatingBottomBar(
    items: List<CouiNavItem<T>>,
    selectedKey: T,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier,
    @Suppress("UNUSED_PARAMETER") activeBubbleColor: Color = JejakColors.PrimaryContainer,
    activeContentColor: Color = COUITheme.colorScheme.primary
) {
    val itemColors = FloatingNavigationBarDefaults.itemColors(
        selectedColor = activeContentColor,
        unselectedColor = JejakColors.OnSurfaceVariant
    )
    CompositionLocalProvider(LocalMaterialBackdrop provides null) {
        FloatingNavigationBar(
            modifier = modifier,
            visible = true,
            materialEffect = false,
            showDivider = false,
            defaultWindowInsetsPadding = true,
            color = JejakColors.FloatingBarBg,
            shadowElevation = FloatingNavigationBarDefaults.ShadowElevation
        ) {
            items.forEach { item ->
                FloatingNavigationBarItem(
                    selected = item.key == selectedKey,
                    onClick = { onSelect(item.key) },
                    icon = item.icon,
                    label = item.label,
                    colors = itemColors
                )
            }
        }
    }
}
