package id.sch.sdn1.absensi.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.SystemUpdate
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import id.sch.sdn1.absensi.R
import id.sch.sdn1.absensi.data.model.AppVersionResponse
import id.sch.sdn1.absensi.ui.theme.JejakColors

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

@Composable
fun AppUpdateDialog(
    update: AppVersionResponse,
    mandatory: Boolean,
    onUpdateNow: () -> Unit,
    onDismiss: () -> Unit
) {
    val badgeBg = if (mandatory) JejakColors.ErrorContainer else JejakColors.PrimaryContainer
    val badgeFg = if (mandatory) JejakColors.OnErrorContainer else JejakColors.OnPrimaryContainer

    Dialog(
        onDismissRequest = { if (!mandatory) onDismiss() },
        properties = DialogProperties(
            dismissOnBackPress = !mandatory,
            dismissOnClickOutside = !mandatory,
            usePlatformDefaultWidth = false
        )
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp),
            shape = RoundedCornerShape(24.dp),
            color = JejakColors.SurfaceContainer,
            border = BorderStroke(0.5.dp, JejakColors.CardHairline)
        ) {
            Column(
                modifier = Modifier.padding(20.dp),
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
                            fontWeight = FontWeight.ExtraBold,
                            color = JejakColors.OnSurface
                        )
                        Text(
                            text = buildString {
                                append("Versi ${update.version}")
                                if (update.sizeLabel.isNotBlank()) append(" · ${update.sizeLabel}")
                                if (update.releaseDate.isNotBlank()) append(" · ${update.releaseDate}")
                            },
                            fontSize = 11.5.sp,
                            color = JejakColors.OnSurfaceVariantStrong
                        )
                    }
                }

                if (update.changelog.isNotEmpty()) {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                        color = JejakColors.Surface,
                        border = BorderStroke(1.dp, JejakColors.OutlineVariant)
                    ) {
                        Column(
                            modifier = Modifier.padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Text(
                                text = "Yang baru:",
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = JejakColors.OnSurface
                            )
                            update.changelog.take(5).forEach { note ->
                                Text(
                                    text = "- $note",
                                    fontSize = 12.sp,
                                    color = JejakColors.OnSurfaceVariantStrong,
                                    lineHeight = 16.sp
                                )
                            }
                        }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    if (!mandatory) {
                        OutlinedButton(
                            onClick = onDismiss,
                            shape = CircleShape,
                            border = BorderStroke(0.5.dp, JejakColors.CardHairline),
                            modifier = Modifier
                                .weight(1f)
                                .height(46.dp)
                        ) {
                            Text(
                                text = stringResource(R.string.action_later),
                                fontWeight = FontWeight.Bold,
                                color = JejakColors.OnSurfaceVariantStrong
                            )
                        }
                    }
                    Button(
                        onClick = onUpdateNow,
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = JejakColors.Primary,
                            contentColor = Color.White
                        ),
                        modifier = Modifier
                            .weight(1f)
                            .height(46.dp)
                    ) {
                        Text(
                            text = stringResource(R.string.action_update_now),
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp
                        )
                    }
                }
            }
        }
    }
}
