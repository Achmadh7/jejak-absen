package id.sch.sdn1.absensi.ui.components

import android.graphics.Paint
import android.graphics.Typeface
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

private class FanCardSpec(
    val isCenter: Boolean,
    val fill: Color,
    val border: Color,
    val side: Color,
    val avatarBg: Color,
    val avatarFg: Color,
    val line1: Color,
    val line2: Color,
    val labelColor: Color,
    val label: String,
    val isCheckGlyph: Boolean,
    val xOffset: Float,
    val baseRotationDeg: Float,
    val phase: Float
)

private class CardFanAssets {
    val cards = arrayOf(
        FanCardSpec(
            isCenter = false,
            fill = Color(0xFF0F295E),
            border = Color(0x6B93C5FD),
            side = Color(0x73020617),
            avatarBg = Color(0xFF38BDF8),
            avatarFg = Color(0xFF0F295E),
            line1 = Color(0xEBFFFFFF),
            line2 = Color(0xFF7DD3FC),
            labelColor = Color(0xFFE0F2FE),
            label = "WALI",
            isCheckGlyph = false,
            xOffset = -56f,
            baseRotationDeg = -13.5f,
            phase = 0.9f
        ),
        FanCardSpec(
            isCenter = false,
            fill = Color(0xFF059669),
            border = Color(0x80A7F3D0),
            side = Color(0x66064E3B),
            avatarBg = Color(0xFFECFDF5),
            avatarFg = Color(0xFF059669),
            line1 = Color(0xF0FFFFFF),
            line2 = Color(0xFFA7F3D0),
            labelColor = Color(0xFFECFDF5),
            label = "HADIR",
            isCheckGlyph = true,
            xOffset = 56f,
            baseRotationDeg = 13.5f,
            phase = 2.1f
        ),
        FanCardSpec(
            isCenter = true,
            fill = Color.White,
            border = Color(0xFFDBEAFE),
            side = Color(0x470F172A),
            avatarBg = Color(0xFF2A6DF4),
            avatarFg = Color.White,
            line1 = Color(0xFF0F172A),
            line2 = Color(0xFF93C5FD),
            labelColor = Color(0xFF1E54C7),
            label = "GURU",
            isCheckGlyph = false,
            xOffset = 0f,
            baseRotationDeg = 0f,
            phase = 0f
        )
    )

    val clipPath = Path()
    val checkPath = Path()
    val barcodeOffsets = floatArrayOf(0f, 4f, 7f, 11f, 15f)
    val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        textAlign = Paint.Align.CENTER
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
}

/** 3D floating ID card fan (Wali, Hadir, Guru) rendered for the full-blue login hero. */
@Composable
fun LoginHero3D(
    modifier: Modifier = Modifier,
    compact: Boolean = false
) {
    val assets = remember { CardFanAssets() }
    val scope = rememberCoroutineScope()
    val dragTilt = remember { Animatable(0f) }

    val transition = rememberInfiniteTransition(label = "card_fan_3d")
    val phase by transition.animateFloat(
        initialValue = 0f,
        targetValue = (PI * 2.0).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 16000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "card_fan_phase"
    )

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(if (compact) 146.dp else 238.dp)
            .pointerInput(Unit) {
                detectHorizontalDragGestures(
                    onDragEnd = {
                        scope.launch {
                            dragTilt.animateTo(
                                targetValue = 0f,
                                animationSpec = spring(
                                    dampingRatio = 0.62f,
                                    stiffness = Spring.StiffnessMediumLow
                                )
                            )
                        }
                    },
                    onDragCancel = {
                        scope.launch { dragTilt.animateTo(0f) }
                    },
                    onHorizontalDrag = { _, dragAmount ->
                        val next = (dragTilt.value + dragAmount / 240f).coerceIn(-1f, 1f)
                        scope.launch { dragTilt.snapTo(next) }
                    }
                )
            }
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val cx = size.width * 0.5f
            val cy = size.height * 0.5f + (if (compact) 2f else 4f) * density
            val unit = if (compact) {
                min(size.width / 250f, size.height / 140f)
            } else {
                min(size.width / 260f, size.height / 205f)
            }
            val tilt = dragTilt.value

            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(Color(0x47FFFFFF), Color.Transparent),
                    center = Offset(cx, cy - 8f * unit),
                    radius = 104f * unit
                ),
                radius = 104f * unit,
                center = Offset(cx, cy - 8f * unit)
            )

            val shadowY = cy + (if (compact) 52f else 68f) * unit
            drawOval(
                brush = Brush.radialGradient(
                    colors = listOf(Color(0x520F172A), Color.Transparent),
                    center = Offset(cx, shadowY),
                    radius = 84f * unit
                ),
                topLeft = Offset(cx - 84f * unit, shadowY - 14f * unit),
                size = Size(168f * unit, 28f * unit)
            )

            // Integer harmonic multipliers keep the 16s cycle continuous.
            drawAmbientDot(cx, cy, unit, phase * 2f, 96f, 40f, 3.0f, 0.45f)
            drawAmbientDot(cx, cy, unit, phase + 2.1f, 84f, 52f, 2.3f, 0.35f)
            drawAmbientDot(cx, cy, unit, -phase * 2f + 4.0f, 90f, 34f, 2.6f, 0.40f)

            for (card in assets.cards) {
                drawFanCard(
                    assets = assets,
                    card = card,
                    cx = cx,
                    cy = cy,
                    unit = unit,
                    phase = phase,
                    dragTilt = tilt
                )
            }
        }
    }
}

private fun DrawScope.drawAmbientDot(
    cx: Float,
    cy: Float,
    unit: Float,
    angle: Float,
    rx: Float,
    ry: Float,
    radius: Float,
    alpha: Float
) {
    drawCircle(
        color = Color.White.copy(alpha = alpha),
        radius = radius * unit,
        center = Offset(
            cx + cos(angle) * rx * unit,
            cy + sin(angle) * ry * unit
        )
    )
}

private fun DrawScope.drawFanCard(
    assets: CardFanAssets,
    card: FanCardSpec,
    cx: Float,
    cy: Float,
    unit: Float,
    phase: Float,
    dragTilt: Float
) {
    val isCenter = card.isCenter
    val bob = sin(phase * 3f + card.phase) * 5.5f * unit
    val tiltY = sin(phase * 2f + card.phase * 0.6f) * 0.28f + dragTilt * (if (isCenter) 0.42f else 0.26f)
    val shiftX = (card.xOffset + dragTilt * (if (isCenter) 10f else 16f)) * unit +
        sin(phase * 2f + card.phase) * 4.5f * unit
    val shiftY = bob - (if (isCenter) 8f else 0f) * unit
    val cardW = (if (isCenter) 94f else 76f) * unit
    val cardH = (if (isCenter) 124f else 100f) * unit
    val scaleX = cos(tiltY).coerceAtLeast(0.56f)
    val corner = CornerRadius(17f * unit, 17f * unit)
    val rotDeg = card.baseRotationDeg + sin(phase * 2f + card.phase) * 2.4f + dragTilt * 3.5f

    withTransform({
        translate(left = cx + shiftX, top = cy + shiftY)
        rotate(degrees = rotDeg, pivot = Offset.Zero)
        scale(scaleX = scaleX, scaleY = 1f, pivot = Offset.Zero)
    }) {
        val sideDx = (sin(tiltY) * 7f + 3f) * unit
        drawRoundRect(
            color = card.side,
            topLeft = Offset(-cardW * 0.5f + sideDx, -cardH * 0.5f + 6f * unit),
            size = Size(cardW, cardH),
            cornerRadius = corner
        )

        drawRoundRect(
            color = card.fill,
            topLeft = Offset(-cardW * 0.5f, -cardH * 0.5f),
            size = Size(cardW, cardH),
            cornerRadius = corner
        )

        assets.clipPath.reset()
        assets.clipPath.addRoundRect(
            RoundRect(
                rect = Rect(-cardW * 0.5f, -cardH * 0.5f, cardW * 0.5f, cardH * 0.5f),
                cornerRadius = corner
            )
        )
        clipPath(assets.clipPath) {
            val cycle = ((phase / (PI * 2.0)).toFloat() * 3f + card.phase) % 2.4f
            val sheenX = (cycle - 1.2f) * cardW * 1.4f
            drawRect(
                brush = Brush.linearGradient(
                    colors = listOf(Color.Transparent, Color(0x4DFFFFFF), Color.Transparent),
                    start = Offset(sheenX - 28f * unit, -cardH * 0.5f),
                    end = Offset(sheenX + 28f * unit, cardH * 0.5f)
                ),
                topLeft = Offset(-cardW * 0.5f, -cardH * 0.5f),
                size = Size(cardW, cardH)
            )
        }

        drawRoundRect(
            color = card.border,
            topLeft = Offset(-cardW * 0.5f, -cardH * 0.5f),
            size = Size(cardW, cardH),
            cornerRadius = corner,
            style = Stroke(width = (if (isCenter) 2f else 1.4f) * unit)
        )

        val avatarY = -cardH * 0.16f
        val avatarR = (if (isCenter) 16.5f else 13.5f) * unit
        drawCircle(
            color = card.avatarBg,
            radius = avatarR,
            center = Offset(0f, avatarY)
        )

        if (card.isCheckGlyph) {
            assets.checkPath.reset()
            assets.checkPath.moveTo(-6f * unit, avatarY)
            assets.checkPath.lineTo(-1.5f * unit, avatarY + 4.8f * unit)
            assets.checkPath.lineTo(6.5f * unit, avatarY - 4.8f * unit)
            drawPath(
                path = assets.checkPath,
                color = card.avatarFg,
                style = Stroke(
                    width = 2.8f * unit,
                    cap = StrokeCap.Round,
                    join = StrokeJoin.Round
                )
            )
        } else {
            drawCircle(
                color = card.avatarFg,
                radius = 4.6f * unit,
                center = Offset(0f, avatarY - 3.3f * unit)
            )
            drawArc(
                color = card.avatarFg,
                startAngle = 180f,
                sweepAngle = 180f,
                useCenter = true,
                topLeft = Offset(-7.4f * unit, avatarY + 1.2f * unit),
                size = Size(14.8f * unit, 12.6f * unit)
            )
        }

        drawRoundRect(
            color = card.line1,
            topLeft = Offset(-cardW * 0.34f, cardH * 0.08f),
            size = Size(cardW * 0.68f, 6.2f * unit),
            cornerRadius = CornerRadius(3.1f * unit, 3.1f * unit)
        )
        drawRoundRect(
            color = card.line2,
            topLeft = Offset(-cardW * 0.24f, cardH * 0.19f),
            size = Size(cardW * 0.48f, 4.6f * unit),
            cornerRadius = CornerRadius(2.3f * unit, 2.3f * unit)
        )

        if (isCenter) {
            val qrW = 22f * unit
            val qx = -qrW * 0.5f
            val qy = cardH * 0.28f
            drawRoundRect(
                color = Color(0x1F2A6DF4),
                topLeft = Offset(qx - 4f * unit, qy - 2.5f * unit),
                size = Size(qrW + 8f * unit, 14f * unit),
                cornerRadius = CornerRadius(4.5f * unit, 4.5f * unit)
            )
            assets.barcodeOffsets.forEachIndexed { idx, off ->
                drawRect(
                    color = card.labelColor,
                    topLeft = Offset(qx + (off + 2f) * unit, qy),
                    size = Size((if (idx % 2 == 0) 2.2f else 1.5f) * unit, 9f * unit)
                )
            }
        } else {
            assets.labelPaint.color = card.labelColor.toArgb()
            assets.labelPaint.textSize = 9.2f * unit
            drawContext.canvas.nativeCanvas.drawText(card.label, 0f, cardH * 0.385f, assets.labelPaint)
        }
    }
}
