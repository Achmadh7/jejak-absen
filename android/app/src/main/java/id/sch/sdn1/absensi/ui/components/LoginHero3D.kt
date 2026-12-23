package id.sch.sdn1.absensi.ui.components

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.keyframes
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.sch.sdn1.absensi.ui.theme.JejakColors

/**
 * Opsi A2: 3D looping QR scan hero (student card + floating glass viewfinder + laser + check burst).
 * Uses only Compose graphicsLayer/infiniteTransition (no 3D library, no sensors).
 */
@Composable
fun LoginHero3D(modifier: Modifier = Modifier) {
    val transition = rememberInfiniteTransition(label = "login_hero_3d")
    val cameraDist = 14f * LocalDensity.current.density

    val phase by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 2700, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "hero_phase"
    )

    val beamProgress by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 2200, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "hero_beam"
    )

    val checkScale by transition.animateFloat(
        initialValue = 0f,
        targetValue = 0f,
        animationSpec = infiniteRepeatable(
            animation = keyframes {
                durationMillis = 5400
                0f at 0
                0f at 2100
                1.08f at 2550 using FastOutSlowInEasing
                1f at 2750
                1f at 4200
                0f at 4650
            },
            repeatMode = RepeatMode.Restart
        ),
        label = "hero_check_scale"
    )

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(210.dp),
        contentAlignment = Alignment.Center
    ) {
        // Ambient soft blue/cyan glow
        Canvas(modifier = Modifier.fillMaxSize()) {
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(Color(0x402A6DF4), Color(0x1806B6D4), Color.Transparent),
                    center = center,
                    radius = size.minDimension * 0.62f
                ),
                radius = size.minDimension * 0.62f,
                center = center
            )
        }

        // Back layer: tilted 3D student QR card
        Box(
            modifier = Modifier
                .size(width = 166.dp, height = 108.dp)
                .graphicsLayer {
                    cameraDistance = cameraDist
                    rotationX = 18f - (phase * 10f)
                    rotationY = -14f + (phase * 22f)
                    translationY = (8f - phase * 14f) * density
                    shadowElevation = 22f
                    shape = RoundedCornerShape(18.dp)
                    clip = true
                }
                .background(
                    Brush.linearGradient(
                        colors = listOf(Color(0xFF1E54C7), JejakColors.Primary, Color(0xFF5BA4FF))
                    )
                )
                .padding(12.dp)
        ) {
            Column {
                Text(
                    text = "KARTU SISWA",
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 0.8.sp,
                    color = Color.White.copy(alpha = 0.82f)
                )
                Text(
                    text = "Jejak Absen",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = Color.White
                )
                Spacer(modifier = Modifier.height(8.dp))
                // Mini stylized QR preview
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(RoundedCornerShape(7.dp))
                        .background(Color.White)
                        .padding(5.dp)
                ) {
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        val u = size.width / 5f
                        val ink = Color(0xFF111827)
                        drawRoundRect(ink, Offset(0f, 0f), Size(u * 1.9f, u * 1.9f), CornerRadius(2f))
                        drawRoundRect(ink, Offset(u * 3.1f, 0f), Size(u * 1.9f, u * 1.9f), CornerRadius(2f))
                        drawRoundRect(ink, Offset(0f, u * 3.1f), Size(u * 1.9f, u * 1.9f), CornerRadius(2f))
                        drawRect(Color.White, Offset(u * 0.45f, u * 0.45f), Size(u, u))
                        drawRect(Color.White, Offset(u * 3.55f, u * 0.45f), Size(u, u))
                        drawRect(Color.White, Offset(u * 0.45f, u * 3.55f), Size(u, u))
                        drawRect(ink, Offset(u * 3.1f, u * 3.1f), Size(u * 0.9f, u * 0.9f))
                        drawRect(ink, Offset(u * 4.1f, u * 3.9f), Size(u * 0.9f, u * 1.1f))
                    }
                }
            }
        }

        // Front layer: floating glass scanner frame + corner brackets + laser beam
        Box(
            modifier = Modifier
                .size(128.dp)
                .graphicsLayer {
                    cameraDistance = cameraDist
                    rotationX = 14f - (phase * 8f)
                    rotationY = -10f + (phase * 16f)
                    translationY = (-phase * 4f) * density
                    shadowElevation = 28f
                    shape = RoundedCornerShape(24.dp)
                    clip = true
                }
                .background(Color.White.copy(alpha = 0.28f))
                .border(1.2.dp, Color.White.copy(alpha = 0.85f), RoundedCornerShape(24.dp))
        ) {
            Canvas(modifier = Modifier.fillMaxSize().padding(12.dp)) {
                val stroke = Stroke(width = 3.2.dp.toPx(), cap = StrokeCap.Round)
                val len = 18.dp.toPx()
                val w = size.width
                val h = size.height
                val accent = JejakColors.Primary

                // Top-left
                drawLine(accent, Offset(0f, len), Offset(0f, 0f), stroke.width, StrokeCap.Round)
                drawLine(accent, Offset(0f, 0f), Offset(len, 0f), stroke.width, StrokeCap.Round)
                // Top-right
                drawLine(accent, Offset(w - len, 0f), Offset(w, 0f), stroke.width, StrokeCap.Round)
                drawLine(accent, Offset(w, 0f), Offset(w, len), stroke.width, StrokeCap.Round)
                // Bottom-left
                drawLine(accent, Offset(0f, h - len), Offset(0f, h), stroke.width, StrokeCap.Round)
                drawLine(accent, Offset(0f, h), Offset(len, h), stroke.width, StrokeCap.Round)
                // Bottom-right
                drawLine(accent, Offset(w - len, h), Offset(w, h), stroke.width, StrokeCap.Round)
                drawLine(accent, Offset(w, h - len), Offset(w, h), stroke.width, StrokeCap.Round)

                // Moving blue scan laser
                val beamY = h * (0.12f + beamProgress * 0.76f)
                drawLine(
                    brush = Brush.horizontalGradient(
                        colors = listOf(Color.Transparent, accent, Color(0xFF60A5FA), accent, Color.Transparent)
                    ),
                    start = Offset(2.dp.toPx(), beamY),
                    end = Offset(w - 2.dp.toPx(), beamY),
                    strokeWidth = 3.dp.toPx(),
                    cap = StrokeCap.Round
                )
            }
        }

        // Verified checkmark burst popping out on each scan cycle
        if (checkScale > 0.01f) {
            Box(
                modifier = Modifier
                    .offset(x = 56.dp, y = (-48).dp)
                    .size(40.dp)
                    .graphicsLayer {
                        scaleX = checkScale
                        scaleY = checkScale
                        alpha = checkScale.coerceIn(0f, 1f)
                        shadowElevation = 18f
                        shape = CircleShape
                    }
                    .clip(CircleShape)
                    .background(JejakColors.Ok)
                    .border(2.5.dp, Color.White, CircleShape),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Rounded.Check,
                    contentDescription = null,
                    tint = Color.White,
                    modifier = Modifier.size(22.dp)
                )
            }
        }
    }
}
