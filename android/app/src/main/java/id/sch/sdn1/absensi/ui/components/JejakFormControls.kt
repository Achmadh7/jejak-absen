package id.sch.sdn1.absensi.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextFieldColors
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.sch.sdn1.absensi.ui.theme.JejakColors

@Composable
fun jejakInputColors(): TextFieldColors = OutlinedTextFieldDefaults.colors(
    focusedContainerColor = JejakColors.Surface,
    unfocusedContainerColor = JejakColors.Surface,
    disabledContainerColor = JejakColors.DisabledBg,
    focusedBorderColor = JejakColors.Primary,
    unfocusedBorderColor = JejakColors.OutlineStrong,
    errorBorderColor = JejakColors.Error,
    focusedTextColor = JejakColors.OnSurface,
    unfocusedTextColor = JejakColors.OnSurface,
    focusedPlaceholderColor = JejakColors.OnSurfaceVariant,
    unfocusedPlaceholderColor = JejakColors.OnSurfaceVariant
)

/** Input field with a static top label so Material 3 never draws a cutout patch over dialog borders. */
@Composable
fun JejakLabeledTextField(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String = "",
    enabled: Boolean = true,
    isError: Boolean = false,
    singleLine: Boolean = true,
    minLines: Int = 1,
    maxLines: Int = if (singleLine) 1 else 5,
    visualTransformation: VisualTransformation = VisualTransformation.None,
    keyboardOptions: KeyboardOptions = KeyboardOptions.Default,
    textStyle: TextStyle = LocalTextStyle.current,
    trailingIcon: (@Composable () -> Unit)? = null
) {
    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(5.dp)
    ) {
        Text(
            text = label,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            color = JejakColors.OnSurfaceVariantStrong
        )
        OutlinedTextField(
            value = value,
            onValueChange = onValueChange,
            modifier = Modifier.fillMaxWidth(),
            enabled = enabled,
            isError = isError,
            singleLine = singleLine,
            minLines = minLines,
            maxLines = maxLines,
            placeholder = if (placeholder.isNotEmpty()) {
                { Text(placeholder, fontSize = 13.5.sp) }
            } else null,
            visualTransformation = visualTransformation,
            keyboardOptions = keyboardOptions,
            textStyle = textStyle,
            trailingIcon = trailingIcon,
            shape = RoundedCornerShape(12.dp),
            colors = jejakInputColors()
        )
    }
}

/** 50/50 dialog footer matching the crimson brand palette and accessible disabled contrast. */
@Composable
fun JejakDialogActions(
    negativeText: String,
    positiveText: String,
    onNegative: () -> Unit,
    onPositive: () -> Unit,
    modifier: Modifier = Modifier,
    negativeEnabled: Boolean = true,
    positiveEnabled: Boolean = true,
    positiveContainerColor: Color = JejakColors.Primary
) {
    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        OutlinedButton(
            onClick = onNegative,
            enabled = negativeEnabled,
            shape = RoundedCornerShape(12.dp),
            border = BorderStroke(1.dp, JejakColors.OutlineStrong),
            colors = ButtonDefaults.outlinedButtonColors(
                containerColor = JejakColors.Surface,
                contentColor = JejakColors.OnSurface
            ),
            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
            modifier = Modifier
                .weight(1f)
                .height(44.dp)
        ) {
            Text(
                text = negativeText,
                fontSize = 13.sp,
                fontWeight = FontWeight.Bold,
                maxLines = 1
            )
        }
        Button(
            onClick = onPositive,
            enabled = positiveEnabled,
            shape = RoundedCornerShape(12.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = positiveContainerColor,
                contentColor = JejakColors.OnPrimary,
                disabledContainerColor = JejakColors.DisabledBg,
                disabledContentColor = JejakColors.DisabledFg
            ),
            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
            modifier = Modifier
                .weight(1f)
                .height(44.dp)
        ) {
            Text(
                text = positiveText,
                fontSize = 13.sp,
                fontWeight = FontWeight.Bold,
                maxLines = 1
            )
        }
    }
}
