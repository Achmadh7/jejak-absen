package id.sch.sdn1.absensi.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import id.sch.sdn1.absensi.R
import id.sch.sdn1.absensi.ui.theme.JejakColors
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import java.time.format.DateTimeFormatter

private val WEEK_LABELS = listOf("Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab")
private val DAY_FULL_ID = listOf("Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu")
private val MONTH_FULL_ID = listOf(
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
)
private val MONTH_SHORT_ID = listOf(
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
)

private fun formatIndonesianDate(date: LocalDate): String {
    val dayName = DAY_FULL_ID[date.dayOfWeek.value - 1]
    val monthShort = MONTH_SHORT_ID[date.monthValue - 1]
    return "$dayName, ${date.dayOfMonth} $monthShort ${date.year}"
}

/**
 * K1: Clean COUI Blue light-mode date picker dialog with Indonesian labels and Hari Ini / Kemarin shortcuts.
 */
@Composable
fun CouiDatePickerDialog(
    initialDateIso: String,
    onDismiss: () -> Unit,
    onConfirm: (String) -> Unit
) {
    val wibZone = remember { ZoneId.of("Asia/Jakarta") }
    val today = remember { LocalDate.now(wibZone) }
    val yesterday = remember(today) { today.minusDays(1) }
    val parsedInitial = remember(initialDateIso) {
        runCatching { LocalDate.parse(initialDateIso, DateTimeFormatter.ISO_LOCAL_DATE) }
            .getOrDefault(today)
    }

    var selectedDate by remember(parsedInitial) { mutableStateOf(parsedInitial) }
    var visibleMonth by remember(parsedInitial) { mutableStateOf(YearMonth.from(parsedInitial)) }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 22.dp),
            shape = RoundedCornerShape(24.dp),
            color = JejakColors.SurfaceContainer,
            tonalElevation = 0.dp,
            shadowElevation = 14.dp,
            border = BorderStroke(0.5.dp, JejakColors.CardHairline)
        ) {
            Column(
                modifier = Modifier.padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                // Header
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = "PILIH TANGGAL",
                        fontSize = 10.5.sp,
                        fontWeight = FontWeight.ExtraBold,
                        letterSpacing = 0.8.sp,
                        color = JejakColors.OnSurfaceVariant
                    )
                    Text(
                        text = formatIndonesianDate(selectedDate),
                        fontSize = 18.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = JejakColors.OnSurface
                    )
                }

                // Quick shortcuts: Hari Ini / Kemarin
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    QuickDateChip(
                        label = stringResource(R.string.date_today),
                        selected = selectedDate == today,
                        onClick = {
                            selectedDate = today
                            visibleMonth = YearMonth.from(today)
                        }
                    )
                    QuickDateChip(
                        label = stringResource(R.string.date_yesterday),
                        selected = selectedDate == yesterday,
                        onClick = {
                            selectedDate = yesterday
                            visibleMonth = YearMonth.from(yesterday)
                        }
                    )
                }

                // Month navigation
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    MonthNavButton(
                        isPrev = true,
                        onClick = { visibleMonth = visibleMonth.minusMonths(1) }
                    )
                    Text(
                        text = "${MONTH_FULL_ID[visibleMonth.monthValue - 1]} ${visibleMonth.year}",
                        fontSize = 14.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = JejakColors.OnSurface
                    )
                    MonthNavButton(
                        isPrev = false,
                        onClick = { visibleMonth = visibleMonth.plusMonths(1) }
                    )
                }

                // Weekday headers (Sunday first)
                Row(modifier = Modifier.fillMaxWidth()) {
                    WEEK_LABELS.forEachIndexed { idx, label ->
                        Text(
                            text = label,
                            modifier = Modifier.weight(1f),
                            textAlign = TextAlign.Center,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = if (idx == 0) JejakColors.Error else JejakColors.OnSurfaceVariant
                        )
                    }
                }

                // Calendar day grid (6 rows max keeps dialog height steady across months)
                val firstOfMonth = visibleMonth.atDay(1)
                val leadingEmpty = firstOfMonth.dayOfWeek.value % 7 // Sun=0, Mon=1 ... Sat=6
                val daysInMonth = visibleMonth.lengthOfMonth()
                val totalCells = ((leadingEmpty + daysInMonth + 6) / 7) * 7

                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    for (rowStart in 0 until totalCells step 7) {
                        Row(modifier = Modifier.fillMaxWidth()) {
                            for (col in 0 until 7) {
                                val cellIndex = rowStart + col
                                val dayNum = cellIndex - leadingEmpty + 1
                                if (dayNum in 1..daysInMonth) {
                                    val cellDate = visibleMonth.atDay(dayNum)
                                    val isSelected = cellDate == selectedDate
                                    val isToday = cellDate == today
                                    val isSunday = col == 0

                                    Box(
                                        modifier = Modifier
                                            .weight(1f)
                                            .height(38.dp),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .size(34.dp)
                                                .clip(CircleShape)
                                                .background(
                                                    when {
                                                        isSelected -> JejakColors.Primary
                                                        else -> Color.Transparent
                                                    }
                                                )
                                                .then(
                                                    if (!isSelected && isToday) {
                                                        Modifier.border(
                                                            1.5.dp,
                                                            JejakColors.Primary,
                                                            CircleShape
                                                        )
                                                    } else {
                                                        Modifier
                                                    }
                                                )
                                                .clickable { selectedDate = cellDate },
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Text(
                                                text = "$dayNum",
                                                fontSize = 12.5.sp,
                                                fontWeight = if (isSelected || isToday) {
                                                    FontWeight.ExtraBold
                                                } else {
                                                    FontWeight.SemiBold
                                                },
                                                color = when {
                                                    isSelected -> Color.White
                                                    isToday -> JejakColors.OnPrimaryContainer
                                                    isSunday -> JejakColors.Error
                                                    else -> JejakColors.OnSurface
                                                }
                                            )
                                        }
                                    }
                                } else {
                                    Box(
                                        modifier = Modifier
                                            .weight(1f)
                                            .height(38.dp)
                                    )
                                }
                            }
                        }
                    }
                }

                // Actions
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedButton(
                        onClick = onDismiss,
                        modifier = Modifier
                            .weight(1f)
                            .height(46.dp),
                        shape = CircleShape,
                        border = BorderStroke(0.5.dp, JejakColors.CardHairline)
                    ) {
                        Text(
                            text = stringResource(R.string.action_cancel),
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = JejakColors.OnSurface
                        )
                    }
                    Button(
                        onClick = { onConfirm(selectedDate.format(DateTimeFormatter.ISO_LOCAL_DATE)) },
                        modifier = Modifier
                            .weight(1f)
                            .height(46.dp),
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = JejakColors.Primary,
                            contentColor = JejakColors.OnPrimary
                        )
                    ) {
                        Text(
                            text = stringResource(R.string.action_select),
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun QuickDateChip(
    label: String,
    selected: Boolean,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .clip(CircleShape)
            .background(if (selected) JejakColors.Primary else JejakColors.Surface)
            .border(
                width = 1.dp,
                color = if (selected) JejakColors.Primary else JejakColors.OutlineVariant,
                shape = CircleShape
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 6.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = label,
            fontSize = 11.5.sp,
            fontWeight = FontWeight.Bold,
            color = if (selected) Color.White else JejakColors.OnSurfaceVariant
        )
    }
}

@Composable
private fun MonthNavButton(
    isPrev: Boolean,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .size(34.dp)
            .clip(RoundedCornerShape(10.dp))
            .background(JejakColors.Surface)
            .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(10.dp))
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = if (isPrev) {
                Icons.AutoMirrored.Rounded.KeyboardArrowLeft
            } else {
                Icons.AutoMirrored.Rounded.KeyboardArrowRight
            },
            contentDescription = if (isPrev) "Bulan sebelumnya" else "Bulan berikutnya",
            tint = JejakColors.OnSurface,
            modifier = Modifier.size(20.dp)
        )
    }
}
