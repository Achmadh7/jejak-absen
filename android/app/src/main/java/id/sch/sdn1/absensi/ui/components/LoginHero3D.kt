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

private data class Vec3(val x: Float, val y: Float, val z: Float)
private data class Proj2(val x: Float, val y: Float, val z: Float)

private enum class OrbitIcon { QR, TEACHER, PARENT, CHECK, CLOCK }

private data class OrbitRingSpec(
    val radius: Float,
    val rx: Float,
    val ry: Float,
    val rz: Float,
    val color: Color,
    val width: Float,
    val dashed: Boolean = false,
    val trailAngle: Float? = null
)

private data class OrbitNodeSpec(
    val radius: Float,
    val rx: Float,
    val ry: Float,
    val rz: Float,
    val angle: Float,
    val icon: OrbitIcon,
    val bg: Color,
    val fg: Color,
    val border: Color,
    val nodeRadius: Float
)

private data class ZDrawItem(val z: Float, val draw: DrawScope.() -> Unit)

private const val TWO_PI = (PI * 2.0).toFloat()

private fun rotateEuler(p: Vec3, rx: Float, ry: Float, rz: Float): Vec3 {
    val cx = cos(rx); val sx = sin(rx)
    val y1 = p.y * cx - p.z * sx
    val z1 = p.y * sx + p.z * cx

    val cy = cos(ry); val sy = sin(ry)
    val x2 = p.x * cy + z1 * sy
    val z2 = -p.x * sy + z1 * cy

    val cz = cos(rz); val sz = sin(rz)
    val x3 = x2 * cz - y1 * sz
    val y3 = x2 * sz + y1 * cz
    return Vec3(x3, y3, z2)
}

private fun projectPoint(p: Vec3, cx: Float, cy: Float, fov: Float): Proj2 {
    val scale = fov / (fov - p.z).coerceAtLeast(1f)
    return Proj2(cx + p.x * scale, cy + p.y * scale, p.z)
}

private fun DrawScope.drawOrbitIcon(
    icon: OrbitIcon,
    x: Float,
    y: Float,
    radius: Float,
    color: Color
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
                val path = Path().apply {
                    moveTo(-s * 0.72f, s * 0.06f)
                    lineTo(-s * 0.16f, s * 0.62f)
                    lineTo(s * 0.80f, -s * 0.52f)
                }
                drawPath(path, color, style = stroke)
            }
            OrbitIcon.TEACHER -> {
                val cap = Path().apply {
                    moveTo(0f, -s * 0.68f)
                    lineTo(s * 0.94f, -s * 0.16f)
                    lineTo(0f, s * 0.36f)
                    lineTo(-s * 0.94f, -s * 0.16f)
                    close()
                }
                drawPath(cap, color, style = stroke)
                val body = Path().apply {
                    moveTo(-s * 0.54f, s * 0.12f)
                    lineTo(-s * 0.54f, s * 0.60f)
                    quadraticTo(0f, s * 0.90f, s * 0.54f, s * 0.60f)
                    lineTo(s * 0.54f, s * 0.12f)
                }
                drawPath(body, color, style = stroke)
            }
            OrbitIcon.CLOCK -> {
                drawCircle(color, radius = s * 0.86f, center = Offset.Zero, style = stroke)
                drawLine(color, Offset(0f, -s * 0.48f), Offset.Zero, strokeWidth = strokeW, cap = StrokeCap.Round)
                drawLine(color, Offset.Zero, Offset(s * 0.42f, s * 0.22f), strokeWidth = strokeW, cap = StrokeCap.Round)
            }
            OrbitIcon.PARENT -> {
                drawCircle(color, radius = s * 0.32f, center = Offset(-s * 0.30f, -s * 0.30f), style = stroke)
                drawCircle(color, radius = s * 0.24f, center = Offset(s * 0.42f, -s * 0.18f), style = stroke)
                val left = Path().apply {
                    moveTo(-s * 0.84f, s * 0.72f)
                    quadraticTo(-s * 0.30f, s * 0.14f, s * 0.24f, s * 0.72f)
                }
                val right = Path().apply {
                    moveTo(s * 0.20f, s * 0.68f)
                    quadraticTo(s * 0.55f, s * 0.26f, s * 0.88f, s * 0.72f)
                }
                drawPath(left, color, style = stroke)
                drawPath(right, color, style = stroke)
            }
        }
    }
}

/**
 * M3B: Tri-Axis Armillary 3D gyroscope hero with true Z-depth-sorted rings & nodes.
 * Pure Compose Canvas projection (no 3D library, no sensors).
 */
@Composable
fun LoginHero3D(modifier: Modifier = Modifier) {
    val transition = rememberInfiniteTransition(label = "login_hero_m3b")
    // Seamless 24s loop using integer harmonic multipliers for all orbits & bobbing.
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

            val ring1Angle = cycle * TWO_PI * 3f
            val ring2Angle = -cycle * TWO_PI * 2f + 2.2f
            val ring3Angle = cycle * TWO_PI * 4f + 0.7f
            val bobY = sin(cycle * TWO_PI * 6f) * 3.5f * s

            // Subtle contact shadow beneath the gyroscope
            drawOval(
                color = Color(0x140F172A),
                topLeft = Offset(cx - 72f * s, cy + 72f * s),
                size = Size(144f * s, 18f * s)
            )

            val rings = listOf(
                OrbitRingSpec(
                    radius = 104f * s,
                    rx = 1.18f, ry = 0.20f, rz = 0f,
                    color = JejakColors.Primary,
                    width = 2.6f * s,
                    trailAngle = ring1Angle
                ),
                OrbitRingSpec(
                    radius = 90f * s,
                    rx = 1.0f, ry = -0.58f, rz = 0.45f,
                    color = Color(0xFF3B82F6),
                    width = 2.1f * s
                ),
                OrbitRingSpec(
                    radius = 74f * s,
                    rx = 0.72f, ry = 0.72f, rz = -0.65f,
                    color = Color(0xFF93C5FD),
                    width = 1.7f * s,
                    dashed = true
                )
            )

            val nodes = listOf(
                OrbitNodeSpec(
                    radius = 104f * s, rx = 1.18f, ry = 0.20f, rz = 0f,
                    angle = ring1Angle, icon = OrbitIcon.TEACHER,
                    bg = Color(0xFF1E54C7), fg = Color.White, border = Color.White,
                    nodeRadius = 14f * s
                ),
                OrbitNodeSpec(
                    radius = 104f * s, rx = 1.18f, ry = 0.20f, rz = 0f,
                    angle = ring1Angle + PI.toFloat(), icon = OrbitIcon.PARENT,
                    bg = Color.White, fg = Color(0xFF0F172A), border = Color(0xFFCBD5E1),
                    nodeRadius = 14f * s
                ),
                OrbitNodeSpec(
                    radius = 90f * s, rx = 1.0f, ry = -0.58f, rz = 0.45f,
                    angle = ring2Angle, icon = OrbitIcon.CHECK,
                    bg = Color(0xFF16A34A), fg = Color.White, border = Color.White,
                    nodeRadius = 13.5f * s
                ),
                OrbitNodeSpec(
                    radius = 74f * s, rx = 0.72f, ry = 0.72f, rz = -0.65f,
                    angle = ring3Angle, icon = OrbitIcon.CLOCK,
                    bg = Color.White, fg = JejakColors.Primary, border = Color(0xFFBFDBFE),
                    nodeRadius = 12.5f * s
                )
            )

            val backItems = ArrayList<ZDrawItem>(160)
            val frontItems = ArrayList<ZDrawItem>(160)
            val segments = 88

            for (ring in rings) {
                for (i in 0 until segments) {
                    if (ring.dashed && i % 2 == 1) continue
                    val a0 = (i.toFloat() / segments) * TWO_PI
                    val a1 = ((i + 1).toFloat() / segments) * TWO_PI
                    val p0 = rotateEuler(Vec3(cos(a0) * ring.radius, sin(a0) * ring.radius, 0f), ring.rx, ring.ry, ring.rz)
                    val p1 = rotateEuler(Vec3(cos(a1) * ring.radius, sin(a1) * ring.radius, 0f), ring.rx, ring.ry, ring.rz)
                    val zMid = (p0.z + p1.z) * 0.5f
                    val q0 = projectPoint(p0, cx, cy, fov)
                    val q1 = projectPoint(p1, cx, cy, fov)
                    val depthT = ((zMid + ring.radius) / (ring.radius * 2f)).coerceIn(0f, 1f)
                    val alpha = 0.20f + depthT * 0.72f
                    val strokeW = ring.width * (0.65f + depthT * 0.60f)

                    val item = ZDrawItem(zMid) {
                        drawLine(
                            color = ring.color.copy(alpha = alpha),
                            start = Offset(q0.x, q0.y),
                            end = Offset(q1.x, q1.y),
                            strokeWidth = strokeW,
                            cap = StrokeCap.Round
                        )
                    }
                    if (zMid < 0f) backItems.add(item) else frontItems.add(item)
                }

                // Short comet trail behind primary ring lead node
                val trailHead = ring.trailAngle
                if (trailHead != null) {
                    val steps = 18
                    for (k in 0 until steps) {
                        val t = k.toFloat() / steps
                        val a0 = trailHead - t * 0.95f
                        val a1 = trailHead - (t + 0.06f) * 0.95f
                        val p0 = rotateEuler(Vec3(cos(a0) * ring.radius, sin(a0) * ring.radius, 0f), ring.rx, ring.ry, ring.rz)
                        val p1 = rotateEuler(Vec3(cos(a1) * ring.radius, sin(a1) * ring.radius, 0f), ring.rx, ring.ry, ring.rz)
                        val zMid = (p0.z + p1.z) * 0.5f
                        val q0 = projectPoint(p0, cx, cy, fov)
                        val q1 = projectPoint(p1, cx, cy, fov)
                        val tailAlpha = (1f - t) * if (zMid < 0f) 0.30f else 0.92f
                        val tailW = (4.6f - t * 3.1f) * s

                        val item = ZDrawItem(zMid + 0.5f) {
                            drawLine(
                                color = JejakColors.Primary.copy(alpha = tailAlpha),
                                start = Offset(q0.x, q0.y),
                                end = Offset(q1.x, q1.y),
                                strokeWidth = tailW,
                                cap = StrokeCap.Round
                            )
                        }
                        if (zMid < 0f) backItems.add(item) else frontItems.add(item)
                    }
                }
            }

            for (node in nodes) {
                val p3 = rotateEuler(
                    Vec3(cos(node.angle) * node.radius, sin(node.angle) * node.radius, 0f),
                    node.rx, node.ry, node.rz
                )
                val q = projectPoint(p3, cx, cy, fov)
                val depthT = ((p3.z + node.radius) / (node.radius * 2f)).coerceIn(0f, 1f)
                val rDraw = node.nodeRadius * (0.78f + depthT * 0.32f)
                val alpha = 0.78f + depthT * 0.22f

                val item = ZDrawItem(p3.z + 2f) {
                    // Soft drop shadow
                    drawCircle(
                        color = Color(0x240F172A),
                        radius = rDraw * 1.06f,
                        center = Offset(q.x, q.y + 3f * s)
                    )
                    drawCircle(
                        color = node.bg.copy(alpha = alpha),
                        radius = rDraw,
                        center = Offset(q.x, q.y)
                    )
                    drawCircle(
                        color = node.border.copy(alpha = alpha),
                        radius = rDraw,
                        center = Offset(q.x, q.y),
                        style = Stroke(width = 1.6f * s)
                    )
                    drawOrbitIcon(node.icon, q.x, q.y, rDraw, node.fg.copy(alpha = alpha))
                }
                if (p3.z < 0f) backItems.add(item) else frontItems.add(item)
            }

            // 1. Back half of rings & nodes
            backItems.sortBy { it.z }
            for (item in backItems) item.draw(this)

            // 2. Central 3D QR shield squircle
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
            // Elevated core shadow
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
            // Subtle specular rim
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
            drawOrbitIcon(OrbitIcon.QR, cx, coreY, coreSize * 0.48f, Color.White)

            // 3. Front half of rings & nodes
            frontItems.sortBy { it.z }
            for (item in frontItems) item.draw(this)
        }
    }
}
