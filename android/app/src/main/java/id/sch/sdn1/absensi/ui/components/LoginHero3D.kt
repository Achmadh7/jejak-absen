package id.sch.sdn1.absensi.ui.components

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import id.sch.sdn1.absensi.R
import id.sch.sdn1.absensi.ui.theme.JejakColors
import kotlin.math.PI
import kotlin.math.sin

private val CoinEasing = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)

/** 3D coin medal emblem with layered red rim depth, gentle idle sway, sheen, and drag tilt. */
@Composable
fun LoginHero3D(
    compact: Boolean,
    modifier: Modifier = Modifier
) {
    val coinSize = if (compact) 76.dp else 136.dp
    val depthMax = if (compact) 5.dp else 8.dp
    val bobMax = if (compact) 3.dp else 6.dp
    val padInner = if (compact) 8.dp else 14.dp
    val density = LocalDensity.current.density

    val infinite = rememberInfiniteTransition(label = "coin_3d_idle")
    val sway by infinite.animateFloat(
        initialValue = -1f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 3000, easing = CoinEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "coin_sway"
    )
    val sheenProgress by infinite.animateFloat(
        initialValue = -0.6f,
        targetValue = 1.9f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 4400, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "coin_sheen"
    )

    var dragX by remember { mutableFloatStateOf(0f) }
    var dragY by remember { mutableFloatStateOf(0f) }

    val rotY = (sway * 20f + dragX).coerceIn(-34f, 34f)
    val rotX = (-sway * 6f + dragY).coerceIn(-20f, 20f)
    val bobPx = ((1f - sway) * 0.5f - 0.5f) * bobMax.value * density

    val depthPx = depthMax.value * density
    val offsetX = -sin(rotY * PI / 180.0).toFloat() * depthPx
    val offsetY = sin(rotX * PI / 180.0).toFloat() * depthPx

    Box(
        modifier = modifier
            .size(coinSize + 24.dp)
            .pointerInput(Unit) {
                detectDragGestures(
                    onDragEnd = {
                        dragX = 0f
                        dragY = 0f
                    },
                    onDragCancel = {
                        dragX = 0f
                        dragY = 0f
                    }
                ) { change, dragAmount ->
                    change.consume()
                    dragX = (dragX + dragAmount.x * 0.16f).coerceIn(-24f, 24f)
                    dragY = (dragY - dragAmount.y * 0.12f).coerceIn(-16f, 16f)
                }
            },
        contentAlignment = Alignment.Center
    ) {
        Box(
            modifier = Modifier
                .size(coinSize)
                .graphicsLayer {
                    translationX = offsetX * 1.1f
                    translationY = bobPx + offsetY * 1.1f
                    rotationY = rotY
                    rotationX = rotX
                    cameraDistance = 14f * density
                }
                .clip(CircleShape)
                .background(JejakColors.HeroBlueDeep)
        )

        Box(
            modifier = Modifier
                .size(coinSize)
                .graphicsLayer {
                    translationX = offsetX * 0.55f
                    translationY = bobPx + offsetY * 0.55f
                    rotationY = rotY
                    rotationX = rotX
                    cameraDistance = 14f * density
                }
                .clip(CircleShape)
                .background(JejakColors.HeroBlueTop)
        )

        Box(
            modifier = Modifier
                .size(coinSize)
                .graphicsLayer {
                    translationY = bobPx
                    rotationY = rotY
                    rotationX = rotX
                    cameraDistance = 14f * density
                }
                .shadow(elevation = if (compact) 8.dp else 14.dp, shape = CircleShape, clip = false)
                .clip(CircleShape)
                .background(Color.White)
                .border(2.dp, JejakColors.PrimaryBorderTint, CircleShape)
                .drawWithContent {
                    drawContent()
                    if (sheenProgress in 0f..1.25f) {
                        val bandW = size.width * 0.34f
                        val x = sheenProgress * size.width - bandW * 0.5f
                        drawRect(
                            color = Color.White.copy(alpha = 0.38f),
                            topLeft = Offset(x, 0f),
                            size = Size(bandW, size.height)
                        )
                    }
                }
                .padding(padInner),
            contentAlignment = Alignment.Center
        ) {
            Image(
                painter = painterResource(id = R.drawable.school_logo),
                contentDescription = "Logo SDS KUSUMA BANGSA II",
                contentScale = ContentScale.Fit,
                modifier = Modifier.fillMaxSize()
            )
        }
    }
}
