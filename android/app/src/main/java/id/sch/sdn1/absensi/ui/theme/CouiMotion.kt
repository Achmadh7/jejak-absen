package id.sch.sdn1.absensi.ui.theme

import androidx.compose.animation.ContentTransform
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.ui.unit.IntOffset

val CouiEase = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)

fun <T> couiSpring() = spring<T>(
    dampingRatio = 0.78f,
    stiffness = Spring.StiffnessMediumLow
)

/** Shared Axis slide + fade transition for floating capsule navbar tabs. */
fun couiTabTransition(forward: Boolean): ContentTransform {
    val dir = if (forward) 1 else -1
    val offset = tween<IntOffset>(durationMillis = 240, easing = CouiEase)
    val fade = tween<Float>(durationMillis = 200, easing = CouiEase)
    return (slideInHorizontally(offset) { dir * (it / 10) } + fadeIn(fade)) togetherWith
        (slideOutHorizontally(offset) { -dir * (it / 12) } + fadeOut(fade))
}

/** Fluid parallax slide transition for full-screen pushes (login, settings). */
fun couiScreenTransition(forward: Boolean): ContentTransform {
    val dir = if (forward) 1 else -1
    val spec = tween<IntOffset>(durationMillis = 320, easing = CouiEase)
    return (slideInHorizontally(spec) { dir * it } + fadeIn(tween(260, easing = CouiEase))) togetherWith
        (slideOutHorizontally(spec) { -dir * (it / 5) } + fadeOut(tween(260, easing = CouiEase)))
}
