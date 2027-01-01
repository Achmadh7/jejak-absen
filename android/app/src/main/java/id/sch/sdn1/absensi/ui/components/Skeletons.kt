package id.sch.sdn1.absensi.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.ui.theme.cardListItemShape

@Composable
fun rememberShimmerBrush(): Brush {
    val transition = rememberInfiniteTransition(label = "skeleton_shimmer")
    val translateAnim by transition.animateFloat(
        initialValue = 0f,
        targetValue = 900f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1200, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "shimmer_offset"
    )
    return Brush.linearGradient(
        colors = listOf(
            JejakColors.ShimmerBase,
            JejakColors.ShimmerHighlight,
            JejakColors.ShimmerBase
        ),
        start = Offset(translateAnim - 300f, 0f),
        end = Offset(translateAnim, 220f)
    )
}

@Composable
fun SkeletonBox(
    modifier: Modifier,
    shape: Shape = RoundedCornerShape(10.dp),
    brush: Brush = rememberShimmerBrush()
) {
    Box(
        modifier = modifier
            .clip(shape)
            .background(brush)
    )
}

@Composable
fun StartupSkeletonScreen() {
    val brush = rememberShimmerBrush()
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface)
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(horizontal = 16.dp, vertical = 10.dp)
            .semantics { contentDescription = "Memuat aplikasi" },
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    SkeletonBox(Modifier.size(36.dp), CircleShape, brush)
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        SkeletonBox(Modifier.width(120.dp).height(14.dp), brush = brush)
                        SkeletonBox(Modifier.width(86.dp).height(11.dp), brush = brush)
                    }
                }
                SkeletonBox(Modifier.width(72.dp).height(14.dp), CircleShape, brush)
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                SkeletonBox(Modifier.width(116.dp).height(32.dp), CircleShape, brush)
                SkeletonBox(Modifier.width(76.dp).height(12.dp), CircleShape, brush)
            }
        }

        DashboardSkeleton(brush)
    }
}

@Composable
fun DashboardSkeleton(brush: Brush = rememberShimmerBrush()) {
    Column(
        modifier = Modifier.semantics { contentDescription = "Memuat ringkasan kehadiran" },
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(24.dp),
            color = JejakColors.SurfaceContainer
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                SkeletonBox(Modifier.size(84.dp), CircleShape, brush)
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    SkeletonBox(Modifier.width(140.dp).height(14.dp), brush = brush)
                    SkeletonBox(Modifier.fillMaxWidth(0.8f).height(10.dp), brush = brush)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        SkeletonBox(Modifier.width(56.dp).height(24.dp), CircleShape, brush)
                        SkeletonBox(Modifier.width(56.dp).height(24.dp), CircleShape, brush)
                        SkeletonBox(Modifier.width(56.dp).height(24.dp), CircleShape, brush)
                    }
                }
            }
        }

        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            repeat(4) { idx ->
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = cardListItemShape(idx, 4),
                    color = JejakColors.SurfaceContainer
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            SkeletonBox(Modifier.width(160.dp).height(13.dp), brush = brush)
                            SkeletonBox(Modifier.width(96.dp).height(10.dp), brush = brush)
                        }
                        SkeletonBox(Modifier.width(64.dp).height(24.dp), CircleShape, brush)
                    }
                }
            }
        }
    }
}

@Composable
fun StudentsSkeleton(brush: Brush = rememberShimmerBrush()) {
    Column(
        modifier = Modifier.semantics { contentDescription = "Memuat daftar siswa" },
        verticalArrangement = Arrangement.spacedBy(2.dp)
    ) {
        repeat(4) { idx ->
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = cardListItemShape(idx, 4),
                color = JejakColors.SurfaceContainer
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(7.dp)
                    ) {
                        SkeletonBox(Modifier.fillMaxWidth(0.7f).height(14.dp), brush = brush)
                        SkeletonBox(Modifier.fillMaxWidth(0.45f).height(11.dp), brush = brush)
                        Spacer(Modifier.height(2.dp))
                        SkeletonBox(Modifier.fillMaxWidth(0.6f).height(10.dp), brush = brush)
                    }
                    Spacer(Modifier.width(12.dp))
                    SkeletonBox(Modifier.size(72.dp), RoundedCornerShape(12.dp), brush)
                }
            }
        }
    }
}
