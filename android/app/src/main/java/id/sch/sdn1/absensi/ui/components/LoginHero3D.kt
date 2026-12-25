package id.sch.sdn1.absensi.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.unit.dp
import id.sch.sdn1.absensi.ui.theme.JejakColors
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

private enum class OrbitIcon { QR, TEACHER, PARENT, CHECK, CLOCK }

private class RingDef(
    val radiusBase: Float,
    val rx: Float,
    val ry: Float,
    val rz: Float,
    val color: Color,
    val widthBase: Float,
    val dashed: Boolean = false
) {
    val cosRx = cos(rx); val sinRx = sin(rx)
    val cosRy = cos(ry); val sinRy = sin(ry)
    val cosRz = cos(rz); val sinRz = sin(rz)
}

private class NodeDef(
    val ringIndex: Int,
    val icon: OrbitIcon,
    val bg: Color,
    val fg: Color,
    val border: Color,
    val radiusBase: Float,
    val angleOffset: Float = 0f
)

private class ArmillaryCache {
    val rings = arrayOf(
        RingDef(104f, 1.18f, 0.20f, 0f, JejakColors.Primary, 2.6f),
        RingDef(90f, 1.0f, -0.58f, 0.45f, Color(0xFF3B82F6), 2.1f),
        RingDef(74f, 0.72f, 0.72f, -0.65f, Color(0xFF93C5FD), 1.7f, dashed = true)
    )
    val nodes = arrayOf(
        NodeDef(0, OrbitIcon.TEACHER, Color(0xFF1E54C7), Color.White, Color.White, 14f, 0f),
        NodeDef(0, OrbitIcon.PARENT, Color.White, Color(0xFF0F172A), Color(0xFFCBD5E1), 14f, PI.toFloat()),
        NodeDef(1, OrbitIcon.CHECK, Color(0xFF16A34A), Color.White, Color.White, 13.5f, 0f),
        NodeDef(2, OrbitIcon.CLOCK, Color.White, JejakColors.Primary, Color(0xFFBFDBFE), 12.5f, 0f)
    )

    // Reusable buffers to avoid per-frame object allocations inside Canvas draw loop.
    val segUnitCos = FloatArray(SEGMENTS)
    val segUnitSin = FloatArray(SEGMENTS)
    val nodeX = FloatArray(nodes.size)
    val nodeY = FloatArray(nodes.size)
    val nodeZ = FloatArray(nodes.size)
    val nodeOrder = IntArray(nodes.size)
    val scratchPath = Path()
    val scratchPt = FloatArray(3)

    init {
        for (i in 0 until SEGMENTS) {
            val a = (i.toFloat() / SEGMENTS) * TWO_PI
            segUnitCos[i] = cos(a)
            segUnitSin[i] = sin(a)
        }
    }

    fun projectInto(
        ring: RingDef,
        localX: Float,
        localY: Float,
        cx: Float,
        cy: Float,
        fov: Float,
        out: FloatArray
    ) {
        val y1 = localY * ring.cosRx
        val z1 = localY * ring.sinRx
        val x2 = localX * ring.cosRy + z1 * ring.sinRy
        val z2 = -localX * ring.sinRy + z1 * ring.cosRy
        val x3 = x2 * ring.cosRz - y1 * ring.sinRz
        val y3 = x2 * ring.sinRz + y1 * ring.cosRz
        val scale = fov / (fov - z2).coerceAtLeast(1f)
        out[0] = cx + x3 * scale
        out[1] = cy + y3 * scale
        out[2] = z2
    }

    companion object {
        const val SEGMENTS = 88
        const val TRAIL_STEPS = 18
        const val TWO_PI = (PI * 2.0).toFloat()
    }
}

private fun DrawScope.drawOrbitIcon(
    icon: OrbitIcon,
    x: Float,
    y: Float,
    radius: Float,
    color: Color,
    path: Path
) {
    val s = radius * 0.48f
    val strokeW = (radius * 0.14f).coerceAtLeast(1.6f * density)
    val stroke = Stroke(width = strokeW, cap = StrokeCap.Round, join = StrokeJoin.Round)

    translate(left = x, top = y) {
        when (icon) {
            OrbitIcon.QR -> {
                val box = s * 0.78f
                drawRect(color, Offset(-s, -s), Size(box, box), style = stroke)
                drawRect(color, Offset(s * 0.22f, -s), Size(box, box), style = stroke)
                drawRect(color, Offset(-s, s * 0.22f), Size(box, box), style = stroke)
                drawRect(color, Offset(s * 0.26f, s * 0.26f), Size(s * 0.34f, s * 0.34f))
                drawRect(color, Offset(s * 0.70f, s * 0.56f), Size(s * 0.30f, s * 0.44f))
            }
            OrbitIcon.CHECK -> {
                path.reset()
                path.moveTo(-s * 0.72f, s * 0.06f)
                path.lineTo(-s * 0.16f, s * 0.62f)
                path.lineTo(s * 0.80f, -s * 0.52f)
                drawPath(path, color, style = stroke)
            }
            OrbitIcon.TEACHER -> {
                path.reset()
                path.moveTo(0f, -s * 0.68f)
                path.lineTo(s * 0.94f, -s * 0.16f)
                path.lineTo(0f, s * 0.36f)
                path.lineTo(-s * 0.94f, -s * 0.16f)
                path.close()
                drawPath(path, color, style = stroke)
                path.reset()
                path.moveTo(-s * 0.54f, s * 0.12f)
                path.lineTo(-s * 0.54f, s * 0.60f)
                path.quadraticTo(0f, s * 0.90f, s * 0.54f, s * 0.60f)
                path.lineTo(s * 0.54f, s * 0.12f)
                drawPath(path, color, style = stroke)
            }
            OrbitIcon.CLOCK -> {
                drawCircle(color, radius = s * 0.86f, center = Offset.Zero, style = stroke)
                drawLine(color, Offset(0f, -s * 0.48f), Offset.Zero, strokeWidth = strokeW, cap = StrokeCap.Round)
                drawLine(color, Offset.Zero, Offset(s * 0.42f, s * 0.22f), strokeWidth = strokeW, cap = StrokeCap.Round)
            }
            OrbitIcon.PARENT -> {
                drawCircle(color, radius = s * 0.32f, center = Offset(-s * 0.30f, -s * 0.30f), style = stroke)
                drawCircle(color, radius = s * 0.24f, center = Offset(s * 0.42f, -s * 0.18f), style = stroke)
                path.reset()
                path.moveTo(-s * 0.84f, s * 0.72f)
                path.quadraticTo(-s * 0.30f, s * 0.14f, s * 0.24f, s * 0.72f)
                path.moveTo(s * 0.20f, s * 0.68f)
                path.quadraticTo(s * 0.55f, s * 0.26f, s * 0.88f, s * 0.72f)
                drawPath(path, color, style = stroke)
            }
        }
    }
}

private fun DrawScope.drawRingPass(
    cache: ArmillaryCache,
    cx: Float,
    cy: Float,
    s: Float,
    fov: Float,
    ring1Angle: Float,
    frontPass: Boolean
) {
    val pt = cache.scratchPt
    for (ringIdx in cache.rings.indices) {
        val ring = cache.rings[ringIdx]
        val radius = ring.radiusBase * s
        val baseW = ring.widthBase * s

        var prevX = 0f
        var prevY = 0f
        var prevZ = 0f
        var firstX = 0f
        var firstY = 0f
        var firstZ = 0f

        for (i in 0 until ArmillaryCache.SEGMENTS) {
            cache.projectInto(ring, cache.segUnitCos[i] * radius, cache.segUnitSin[i] * radius, cx, cy, fov, pt)
            if (i == 0) {
                firstX = pt[0]; firstY = pt[1]; firstZ = pt[2]
            } else {
                val zMid = (prevZ + pt[2]) * 0.5f
                val drawHere = if (frontPass) zMid >= 0f else zMid < 0f
                if (drawHere && !(ring.dashed && (i - 1) % 2 == 1)) {
                    val depthT = ((zMid + radius) / (radius * 2f)).coerceIn(0f, 1f)
                    drawLine(
                        color = ring.color.copy(alpha = 0.20f + depthT * 0.72f),
                        start = Offset(prevX, prevY),
                        end = Offset(pt[0], pt[1]),
                        strokeWidth = baseW * (0.65f + depthT * 0.60f),
                        cap = StrokeCap.Round
                    )
                }
            }
            prevX = pt[0]; prevY = pt[1]; prevZ = pt[2]
        }

        val closeZMid = (prevZ + firstZ) * 0.5f
        val drawClose = if (frontPass) closeZMid >= 0f else closeZMid < 0f
        if (drawClose && !(ring.dashed && (ArmillaryCache.SEGMENTS - 1) % 2 == 1)) {
            val depthT = ((closeZMid + radius) / (radius * 2f)).coerceIn(0f, 1f)
            drawLine(
                color = ring.color.copy(alpha = 0.20f + depthT * 0.72f),
                start = Offset(prevX, prevY),
                end = Offset(firstX, firstY),
                strokeWidth = baseW * (0.65f + depthT * 0.60f),
                cap = StrokeCap.Round
            )
        }

        if (ringIdx == 0) {
            for (k in 0 until ArmillaryCache.TRAIL_STEPS) {
                val t = k.toFloat() / ArmillaryCache.TRAIL_STEPS
                val a0 = ring1Angle - t * 0.95f
                val a1 = ring1Angle - (t + 0.06f) * 0.95f
                cache.projectInto(ring, cos(a0) * radius, sin(a0) * radius, cx, cy, fov, pt)
                val x0 = pt[0]; val y0 = pt[1]; val z0 = pt[2]
                cache.projectInto(ring, cos(a1) * radius, sin(a1) * radius, cx, cy, fov, pt)
                val zMid = (z0 + pt[2]) * 0.5f
                val drawTail = if (frontPass) zMid >= 0f else zMid < 0f
                if (drawTail) {
                    val alpha = (1f - t) * if (frontPass) 0.92f else 0.30f
                    drawLine(
                        color = JejakColors.Primary.copy(alpha = alpha),
                        start = Offset(x0, y0),
                        end = Offset(pt[0], pt[1]),
                        strokeWidth = (4.6f - t * 3.1f) * s,
                        cap = StrokeCap.Round
                    )
                }
            }
        }
    }
}

private fun DrawScope.drawNodePass(
    cache: ArmillaryCache,
    s: Float,
    frontPass: Boolean
) {
    val count = cache.nodes.size
    for (idx in 0 until count) {
        val nodeIdx = cache.nodeOrder[idx]
        val z = cache.nodeZ[nodeIdx]
        if (if (frontPass) z < 0f else z >= 0f) continue
        val node = cache.nodes[nodeIdx]
        val ringRadius = cache.rings[node.ringIndex].radiusBase * s
        val depthT = ((z + ringRadius) / (ringRadius * 2f)).coerceIn(0f, 1f)
        val rDraw = node.radiusBase * s * (0.78f + depthT * 0.32f)
        val alpha = 0.78f + depthT * 0.22f
        val x = cache.nodeX[nodeIdx]
        val y = cache.nodeY[nodeIdx]

        drawCircle(
            color = Color(0x240F172A),
            radius = rDraw * 1.06f,
            center = Offset(x, y + 3f * s)
        )
        drawCircle(color = node.bg.copy(alpha = alpha), radius = rDraw, center = Offset(x, y))
        drawCircle(
            color = node.border.copy(alpha = alpha),
            radius = rDraw,
            center = Offset(x, y),
            style = Stroke(width = 1.6f * s)
        )
        drawOrbitIcon(node.icon, x, y, rDraw, node.fg.copy(alpha = alpha), cache.scratchPath)
    }
}

/**
 * Tri-axis armillary gyroscope hero rendered with depth-sorted Compose Canvas projection.
 */
@Composable
fun LoginHero3D(modifier: Modifier = Modifier) {
    val cache = remember { ArmillaryCache() }
    val transition = rememberInfiniteTransition(label = "login_hero_m3b")
    // Integer harmonic multipliers keep the 24s loop seamless across every orbit.
    val cycle by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 24_000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "armillary_cycle"
    )

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(248.dp),
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val cx = size.width / 2f
            val cy = size.height / 2f
            val s = min(size.width / 260f, size.height / 220f)
            val fov = 420f * s

            val ring1Angle = cycle * ArmillaryCache.TWO_PI * 3f
            val ring2Angle = -cycle * ArmillaryCache.TWO_PI * 2f + 2.2f
            val ring3Angle = cycle * ArmillaryCache.TWO_PI * 4f + 0.7f
            val bobY = sin(cycle * ArmillaryCache.TWO_PI * 6f) * 3.5f * s

            drawOval(
                color = Color(0x140F172A),
                topLeft = Offset(cx - 72f * s, cy + 72f * s),
                size = Size(144f * s, 18f * s)
            )

            val pt = cache.scratchPt
            for (i in cache.nodes.indices) {
                val node = cache.nodes[i]
                val ring = cache.rings[node.ringIndex]
                val radius = ring.radiusBase * s
                val angle = when (node.ringIndex) {
                    0 -> ring1Angle
                    1 -> ring2Angle
                    else -> ring3Angle
                } + node.angleOffset
                cache.projectInto(ring, cos(angle) * radius, sin(angle) * radius, cx, cy, fov, pt)
                cache.nodeX[i] = pt[0]
                cache.nodeY[i] = pt[1]
                cache.nodeZ[i] = pt[2]
                cache.nodeOrder[i] = i
            }
            // Insertion sort on 4 nodes avoids comparator/list allocations.
            for (i in 1 until cache.nodeOrder.size) {
                val key = cache.nodeOrder[i]
                val keyZ = cache.nodeZ[key]
                var j = i - 1
                while (j >= 0 && cache.nodeZ[cache.nodeOrder[j]] > keyZ) {
                    cache.nodeOrder[j + 1] = cache.nodeOrder[j]
                    j--
                }
                cache.nodeOrder[j + 1] = key
            }

            drawRingPass(cache, cx, cy, s, fov, ring1Angle, frontPass = false)
            drawNodePass(cache, s, frontPass = false)

            val coreSize = 70f * s
            val coreY = cy + bobY
            val corner = CornerRadius(coreSize * 0.32f, coreSize * 0.32f)

            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(Color(0x382A6DF4), Color.Transparent),
                    center = Offset(cx, coreY),
                    radius = coreSize * 1.15f
                ),
                radius = coreSize * 1.15f,
                center = Offset(cx, coreY)
            )
            drawRoundRect(
                color = Color(0x331E54C7),
                topLeft = Offset(cx - coreSize * 0.50f, coreY - coreSize * 0.44f + 8f * s),
                size = Size(coreSize, coreSize),
                cornerRadius = corner
            )
            drawRoundRect(
                brush = Brush.linearGradient(
                    colors = listOf(Color(0xFF3B82F6), JejakColors.Primary, Color(0xFF1E54C7)),
                    start = Offset(cx - coreSize * 0.5f, coreY - coreSize * 0.5f),
                    end = Offset(cx + coreSize * 0.5f, coreY + coreSize * 0.5f)
                ),
                topLeft = Offset(cx - coreSize * 0.5f, coreY - coreSize * 0.5f),
                size = Size(coreSize, coreSize),
                cornerRadius = corner
            )
            drawRoundRect(
                brush = Brush.verticalGradient(
                    colors = listOf(Color(0x88FFFFFF), Color(0x18FFFFFF), Color(0x44173F9C)),
                    startY = coreY - coreSize * 0.5f,
                    endY = coreY + coreSize * 0.5f
                ),
                topLeft = Offset(cx - coreSize * 0.5f + 1f * s, coreY - coreSize * 0.5f + 1f * s),
                size = Size(coreSize - 2f * s, coreSize - 2f * s),
                cornerRadius = CornerRadius(coreSize * 0.30f, coreSize * 0.30f),
                style = Stroke(width = 1.6f * s)
            )
            drawOrbitIcon(OrbitIcon.QR, cx, coreY, coreSize * 0.48f, Color.White, cache.scratchPath)

            drawRingPass(cache, cx, cy, s, fov, ring1Angle, frontPass = true)
            drawNodePass(cache, s, frontPass = true)
        }
    }
}
