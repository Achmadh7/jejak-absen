package id.sch.sdn1.absensi.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.ui.theme.couiSpring

data class CouiNavItem<T>(
    val key: T,
    val label: String,
    val icon: ImageVector
)

/**
 * Floating rounded capsule ("bun") bottom navbar with a physically sliding active bubble.
 * Used exclusively inside the Android app (teacher & parent modes).
 */
@Composable
fun <T> CouiFloatingBottomBar(
    items: List<CouiNavItem<T>>,
    selectedKey: T,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier,
    activeBubbleColor: Color = JejakColors.PrimaryContainer,
    activeContentColor: Color = JejakColors.Primary
) {
    val selectedIndex = items.indexOfFirst { it.key == selectedKey }.coerceAtLeast(0)

    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(JejakColors.SurfaceContainer)
    ) {
        androidx.compose.material3.HorizontalDivider(color = JejakColors.OutlineVariant)
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 16.dp, vertical = 10.dp),
            contentAlignment = Alignment.Center
        ) {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, JejakColors.FloatingBarBorder, CircleShape),
                shape = CircleShape,
                color = JejakColors.FloatingBarBg,
                shadowElevation = 10.dp
            ) {
                BoxWithConstraints(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(6.dp)
                ) {
                    val count = items.size.coerceAtLeast(1)
                    val slotWidth = maxWidth / count
                    val bubbleOffset by animateDpAsState(
                        targetValue = slotWidth * selectedIndex,
                        animationSpec = couiSpring(),
                        label = "coui_bubble_slide"
                    )

                    // Single sliding capsule indicator behind tab items
                    Box(
                        modifier = Modifier
                            .offset(x = bubbleOffset)
                            .width(slotWidth)
                            .height(50.dp)
                            .clip(CircleShape)
                            .background(activeBubbleColor)
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        items.forEach { item ->
                            val selected = item.key == selectedKey
                            val contentColor by animateColorAsState(
                                targetValue = if (selected) activeContentColor else JejakColors.OnSurfaceVariant,
                                animationSpec = tween(durationMillis = 180),
                                label = "coui_bubble_fg"
                            )
                            val interactionSource = remember { MutableInteractionSource() }

                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(50.dp)
                                    .clip(CircleShape)
                                    .clickable(
                                        interactionSource = interactionSource,
                                        indication = null,
                                        onClick = { onSelect(item.key) }
                                    ),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = androidx.compose.foundation.layout.Arrangement.Center
                            ) {
                                Icon(
                                    imageVector = item.icon,
                                    contentDescription = item.label,
                                    tint = contentColor,
                                    modifier = Modifier.size(20.dp)
                                )
                                Text(
                                    text = item.label,
                                    fontSize = 10.5.sp,
                                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                    color = contentColor,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
