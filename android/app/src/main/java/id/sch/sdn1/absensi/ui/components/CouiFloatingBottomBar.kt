package id.sch.sdn1.absensi.ui.components

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import id.sch.sdn1.absensi.ui.theme.JejakColors
import io.github.suqi8.coui.kmp.basic.FloatingNavigationBar
import io.github.suqi8.coui.kmp.basic.FloatingNavigationBarItem
import io.github.suqi8.coui.kmp.theme.COUITheme

data class CouiNavItem<T>(
    val key: T,
    val label: String,
    val icon: ImageVector
)

/**
 * Official COUI 17 FloatingNavigationBar wrapper:
 * 56dp capsule, 24dp icons over 10dp labels, AGSL material blur via LocalMaterialBackdrop,
 * whole-capsule press motion, slide-to-select, and built-in haptics.
 */
@Composable
fun <T> CouiFloatingBottomBar(
    items: List<CouiNavItem<T>>,
    selectedKey: T,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier,
    @Suppress("UNUSED_PARAMETER") activeBubbleColor: Color = JejakColors.PrimaryContainer,
    @Suppress("UNUSED_PARAMETER") activeContentColor: Color = COUITheme.colorScheme.primary
) {
    FloatingNavigationBar(modifier = modifier) {
        items.forEach { item ->
            FloatingNavigationBarItem(
                selected = item.key == selectedKey,
                onClick = { onSelect(item.key) },
                icon = item.icon,
                label = item.label
            )
        }
    }
}
