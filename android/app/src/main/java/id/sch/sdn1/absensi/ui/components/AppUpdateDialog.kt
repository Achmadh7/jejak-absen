package id.sch.sdn1.absensi.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.SystemUpdate
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.sch.sdn1.absensi.R
import id.sch.sdn1.absensi.data.model.AppVersionResponse
import id.sch.sdn1.absensi.ui.theme.JejakColors
import io.github.suqi8.coui.kmp.layout.DialogButtonBar
import io.github.suqi8.coui.kmp.layout.DialogButtonBarAction
import io.github.suqi8.coui.kmp.window.WindowDialog

fun shouldPromptUpdate(
    currentVersionCode: Int,
    remoteVersionCode: Int,
    minSupportedVersionCode: Int,
    dismissedCode: Int
): Boolean {
    if (remoteVersionCode <= currentVersionCode) return false
    if (currentVersionCode < minSupportedVersionCode) return true
    return dismissedCode < remoteVersionCode
}

/** Uses WindowDialog because it renders in MainActivity outside any Scaffold. */
@Composable
fun AppUpdateDialog(
    update: AppVersionResponse,
    mandatory: Boolean,
    onUpdateNow: () -> Unit,
    onDismiss: () -> Unit,
    show: Boolean = true
) {
    val badgeBg = if (mandatory) JejakColors.ErrorContainer else JejakColors.PrimaryContainer
    val badgeFg = if (mandatory) JejakColors.OnErrorContainer else JejakColors.OnPrimaryContainer

    WindowDialog(
        show = show,
        onDismissRequest = { if (!mandatory) onDismiss() }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp, vertical = 20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(badgeBg),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Rounded.SystemUpdate,
                        contentDescription = null,
                        tint = badgeFg,
                        modifier = Modifier.size(20.dp)
                    )
                }
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = if (mandatory) "Pembaruan Wajib" else "Pembaruan Tersedia",
                        fontSize = 17.sp,
                        fontWeight = FontWeight.Bold,
                        color = JejakColors.OnSurface
                    )
                    Text(
                        text = buildString {
                            append("Versi ${update.version}")
                            if (update.sizeLabel.isNotBlank()) append(" · ${update.sizeLabel}")
                            if (update.releaseDate.isNotBlank()) append(" · ${update.releaseDate}")
                        },
                        fontSize = 12.sp,
                        color = JejakColors.OnSurfaceVariantStrong
                    )
                }
            }

            if (update.changelog.isNotEmpty()) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(JejakColors.Surface)
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = "Yang baru:",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = JejakColors.OnSurface
                    )
                    update.changelog.take(5).forEach { note ->
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalAlignment = Alignment.Top
                        ) {
                            Text(
                                text = "•",
                                fontSize = 12.sp,
                                color = JejakColors.OnSurfaceVariantStrong,
                                lineHeight = 17.sp
                            )
                            Text(
                                text = note,
                                fontSize = 12.sp,
                                color = JejakColors.OnSurfaceVariantStrong,
                                lineHeight = 17.sp
                            )
                        }
                    }
                    val remaining = update.changelog.size - 5
                    if (remaining > 0) {
                        Text(
                            text = "+$remaining perubahan lainnya",
                            fontSize = 12.sp,
                            color = JejakColors.OnSurfaceVariant
                        )
                    }
                }
            }

            DialogButtonBar(
                negative = if (!mandatory) {
                    DialogButtonBarAction(
                        text = stringResource(R.string.action_later),
                        onClick = onDismiss
                    )
                } else {
                    null
                },
                positive = DialogButtonBarAction(
                    text = stringResource(R.string.action_update_now),
                    recommended = true,
                    onClick = onUpdateNow
                )
            )
        }
    }
}
