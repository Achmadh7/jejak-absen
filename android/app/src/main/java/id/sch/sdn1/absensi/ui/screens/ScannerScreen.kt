package id.sch.sdn1.absensi.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import android.view.HapticFeedbackConstants
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.mlkit.vision.MlKitAnalyzer
import androidx.camera.view.LifecycleCameraController
import androidx.camera.view.PreviewView
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Chat
import androidx.compose.material.icons.automirrored.rounded.FormatListBulleted
import androidx.compose.material.icons.rounded.FlashOff
import androidx.compose.material.icons.rounded.FlashOn
import androidx.compose.material.icons.rounded.Keyboard
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import id.sch.sdn1.absensi.data.model.AttendanceLog
import id.sch.sdn1.absensi.data.model.StudentRecord
import id.sch.sdn1.absensi.data.model.TeacherClass
import id.sch.sdn1.absensi.data.repository.AttendanceRepository
import id.sch.sdn1.absensi.data.repository.RepoResult
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.util.AttendanceLabels
import id.sch.sdn1.absensi.util.TimeUtils
import id.sch.sdn1.absensi.util.WhatsAppHelper
import kotlinx.coroutines.launch
import java.util.concurrent.Executors

data class ScanFeedEntry(
    val id: String,
    val student: StudentRecord,
    val log: AttendanceLog,
    val duplicate: Boolean,
    val message: String,
    val waLink: String?
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ScannerScreen(
    repository: AttendanceRepository,
    selectedClass: TeacherClass?
) {
    val context = LocalContext.current
    val view = LocalView.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()

    var hasCameraPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
                PackageManager.PERMISSION_GRANTED
        )
    }
    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasCameraPermission = granted
    }

    var paused by remember { mutableStateOf(false) }
    var torchOn by remember { mutableStateOf(false) }
    var cameraBound by remember { mutableStateOf(false) }
    var cameraInitError by remember { mutableStateOf<String?>(null) }
    var manualBarcode by remember { mutableStateOf("") }
    var processing by remember { mutableStateOf(false) }
    var scanError by remember { mutableStateOf<String?>(null) }
    var recentScans by remember { mutableStateOf<List<ScanFeedEntry>>(emptyList()) }
    var historySheetOpen by remember { mutableStateOf(false) }

    var lastCode by remember { mutableStateOf("") }
    var lastScanTime by remember { mutableLongStateOf(0L) }

    val classId = selectedClass?.id.orEmpty()

    fun submitBarcode(rawCode: String) {
        if (classId.isEmpty() || processing) return
        val cleaned = rawCode.trim()
        if (cleaned.isEmpty()) return

        val now = System.currentTimeMillis()
        if (cleaned == lastCode && now - lastScanTime < 3000L) return
        lastCode = cleaned
        lastScanTime = now

        scope.launch {
            processing = true
            scanError = null
            when (val res = repository.scanBarcode(classId, cleaned)) {
                is RepoResult.Success -> {
                    val data = res.data
                    val stu = data.student
                    val log = data.log
                    if (stu != null && log != null) {
                        view.performHapticFeedback(HapticFeedbackConstants.CONFIRM)
                        val entry = ScanFeedEntry(
                            id = "${log.id}-$now",
                            student = stu,
                            log = log,
                            duplicate = data.duplicate,
                            message = data.message,
                            waLink = data.waLink
                        )
                        recentScans = (listOf(entry) + recentScans).take(15)
                    } else {
                        scanError = data.message.ifBlank { "Barcode tidak dikenali di kelas ini." }
                    }
                }
                is RepoResult.Error -> {
                    scanError = res.message
                }
            }
            processing = false
        }
    }

    val barcodeScannerResult = remember {
        runCatching {
            val options = BarcodeScannerOptions.Builder()
                .setBarcodeFormats(Barcode.FORMAT_QR_CODE, Barcode.FORMAT_CODE_128)
                .build()
            BarcodeScanning.getClient(options)
        }
    }
    val barcodeScanner = barcodeScannerResult.getOrNull()

    val cameraControllerResult = remember {
        runCatching {
            LifecycleCameraController(context).apply {
                cameraSelector = CameraSelector.DEFAULT_BACK_CAMERA
            }
        }
    }
    val cameraController = cameraControllerResult.getOrNull()

    val initFailure = barcodeScannerResult.exceptionOrNull() ?: cameraControllerResult.exceptionOrNull()

    val currentPaused by rememberUpdatedState(paused)
    val currentProcessing by rememberUpdatedState(processing)
    val analysisExecutor = remember { Executors.newSingleThreadExecutor() }

    DisposableEffect(analysisExecutor) {
        onDispose { analysisExecutor.shutdown() }
    }

    DisposableEffect(barcodeScanner, cameraController, hasCameraPermission, lifecycleOwner) {
        if (initFailure != null) {
            cameraInitError = initFailure.localizedMessage ?: initFailure::class.java.simpleName
            cameraBound = false
            return@DisposableEffect onDispose {}
        }

        val scanner = barcodeScanner
        val controller = cameraController
        if (scanner != null && controller != null && hasCameraPermission) {
            runCatching {
                controller.setImageAnalysisAnalyzer(
                    analysisExecutor,
                    MlKitAnalyzer(
                        listOf(scanner),
                        ImageAnalysis.COORDINATE_SYSTEM_VIEW_REFERENCED,
                        analysisExecutor
                    ) { result ->
                        if (currentPaused || currentProcessing) return@MlKitAnalyzer
                        val barcodes = runCatching { result.getValue(scanner) }.getOrNull().orEmpty()
                        val rawValue = barcodes.firstOrNull { !it.rawValue.isNullOrBlank() }?.rawValue
                        if (!rawValue.isNullOrBlank()) {
                            view.post {
                                if (!currentPaused && !currentProcessing) {
                                    submitBarcode(rawValue)
                                }
                            }
                        }
                    }
                )
                controller.bindToLifecycle(lifecycleOwner)
                cameraInitError = null
                cameraBound = true
            }.onFailure { err ->
                cameraBound = false
                cameraInitError = err.localizedMessage ?: err::class.java.simpleName
            }
        } else {
            cameraBound = false
        }

        onDispose {
            cameraBound = false
            torchOn = false
            runCatching { controller?.enableTorch(false) }
            runCatching { controller?.clearImageAnalysisAnalyzer() }
            runCatching { controller?.unbind() }
        }
    }

    DisposableEffect(barcodeScanner) {
        onDispose {
            runCatching { barcodeScanner?.close() }
        }
    }

    // Konsep Q1: Full-Height Kamera + Panel Input Bawah
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface)
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        // Tall Camera Preview Card (~78-82% height)
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .clip(RoundedCornerShape(22.dp))
                .background(Color(0xFF0F172A)),
            contentAlignment = Alignment.Center
        ) {
            if (!hasCameraPermission) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.padding(24.dp)
                ) {
                    Text(
                        text = "Izinkan akses kamera untuk memindai QR Code dan Code 128 kartu siswa.",
                        fontSize = 13.sp,
                        color = Color.White
                    )
                    Button(
                        onClick = { permissionLauncher.launch(Manifest.permission.CAMERA) },
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary)
                    ) {
                        Text("Izinkan Kamera", fontWeight = FontWeight.Bold)
                    }
                }
            } else if (!cameraInitError.isNullOrBlank() || cameraController == null) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier.padding(24.dp)
                ) {
                    Text(
                        text = "Kamera / pemindai gagal dimulai",
                        fontSize = 13.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                    Text(
                        text = "${cameraInitError ?: "Layanan kamera tidak tersedia."}\nGunakan input NIS manual di bawah.",
                        fontSize = 12.sp,
                        color = Color.White.copy(alpha = 0.85f)
                    )
                }
            } else {
                AndroidView(
                    factory = { ctx ->
                        PreviewView(ctx).apply {
                            scaleType = PreviewView.ScaleType.FILL_CENTER
                            controller = cameraController
                        }
                    },
                    update = { preview ->
                        if (preview.controller !== cameraController) {
                            preview.controller = cameraController
                        }
                    },
                    modifier = Modifier.fillMaxSize()
                )

                // COUI Blue Corner Reticle
                ScannerCornerBrackets(
                    color = if (paused) Color(0xFF94A3B8) else Color(0xFF60A5FA),
                    modifier = Modifier.size(width = 230.dp, height = 180.dp)
                )
            }

            // Floating Top Controls inside Camera Frame
            Row(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .fillMaxWidth()
                    .padding(12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(Color.Black.copy(alpha = 0.50f))
                        .padding(horizontal = 12.dp, vertical = 6.dp)
                ) {
                    Text(
                        text = "${selectedClass?.className ?: "Pilih Kelas"} · ${if (paused) "Dijeda" else "Aktif"}",
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    IconButton(
                        onClick = {
                            val controller = cameraController ?: return@IconButton
                            val nextTorch = !torchOn
                            runCatching {
                                controller.enableTorch(nextTorch)
                                torchOn = nextTorch
                            }.onFailure { err ->
                                torchOn = false
                                scanError = "Lampu flash tidak tersedia: ${err.localizedMessage ?: "gagal"}"
                            }
                        },
                        enabled = hasCameraPermission && cameraBound && cameraController != null,
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .background(Color.Black.copy(alpha = 0.50f))
                    ) {
                        Icon(
                            imageVector = if (torchOn) Icons.Rounded.FlashOn else Icons.Rounded.FlashOff,
                            contentDescription = "Lampu Flash",
                            tint = if (torchOn) Color(0xFF60A5FA) else Color.White,
                            modifier = Modifier.size(20.dp)
                        )
                    }

                    IconButton(
                        onClick = { paused = !paused },
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .background(Color.Black.copy(alpha = 0.50f))
                    ) {
                        Icon(
                            imageVector = if (paused) Icons.Rounded.PlayArrow else Icons.Rounded.Pause,
                            contentDescription = if (paused) "Lanjut" else "Jeda",
                            tint = Color.White,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }
            }

            // Bottom Overlay inside Camera Frame: latest scan pill or subtle hint
            Column(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .fillMaxWidth()
                    .padding(12.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                recentScans.firstOrNull()?.let { latest ->
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(
                                1.dp,
                                if (latest.duplicate) Color(0xFFFCD34D) else Color(0xFFA7F3D0),
                                RoundedCornerShape(14.dp)
                            )
                            .clickable { historySheetOpen = true },
                        shape = RoundedCornerShape(14.dp),
                        color = if (latest.duplicate) JejakColors.WarningBg else JejakColors.OkContainer
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = latest.student.fullName,
                                    fontSize = 12.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = JejakColors.OnSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "${latest.message} · ${TimeUtils.formatWibTime(latest.log.recordedAt)} WIB",
                                    fontSize = 11.sp,
                                    color = if (latest.duplicate) JejakColors.WarningText else JejakColors.Ok,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            if (!latest.waLink.isNullOrBlank()) {
                                Spacer(modifier = Modifier.width(8.dp))
                                Button(
                                    onClick = { WhatsAppHelper.openExternalUrl(context, latest.waLink) },
                                    shape = RoundedCornerShape(10.dp),
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 0.dp),
                                    modifier = Modifier.height(32.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary)
                                ) {
                                    Text("WA", fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    }
                }

                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(Color.Black.copy(alpha = 0.52f))
                        .padding(horizontal = 12.dp, vertical = 5.dp)
                ) {
                    Text(
                        text = if (paused) "Pemindai Dijeda" else "Arahkan ke QR atau Code 128",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = Color.White
                    )
                }
            }
        }

        if (!scanError.isNullOrBlank()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(JejakColors.ErrorContainer)
                    .padding(horizontal = 12.dp, vertical = 9.dp)
            ) {
                Text(
                    text = scanError!!,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = JejakColors.OnErrorContainer
                )
            }
        }

        // Compact Bottom Manual Input + History Trigger Bar (Konsep Q1)
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            OutlinedTextField(
                value = manualBarcode,
                onValueChange = { manualBarcode = it },
                modifier = Modifier.weight(1f),
                singleLine = true,
                placeholder = {
                    Text(
                        "Ketik NIS / STD:NIS",
                        fontSize = 12.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                },
                leadingIcon = {
                    Icon(
                        Icons.Rounded.Keyboard,
                        contentDescription = null,
                        modifier = Modifier.size(18.dp),
                        tint = JejakColors.OnSurfaceVariant
                    )
                },
                shape = RoundedCornerShape(12.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = JejakColors.SurfaceContainer,
                    unfocusedContainerColor = JejakColors.SurfaceContainer,
                    focusedBorderColor = JejakColors.Primary,
                    unfocusedBorderColor = JejakColors.OutlineVariant
                ),
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
                keyboardActions = KeyboardActions(
                    onSend = {
                        val code = manualBarcode.trim()
                        if (code.isNotEmpty()) {
                            manualBarcode = ""
                            submitBarcode(code)
                        }
                    }
                )
            )

            Button(
                onClick = {
                    val code = manualBarcode.trim()
                    if (code.isNotEmpty()) {
                        manualBarcode = ""
                        submitBarcode(code)
                    }
                },
                enabled = !processing && manualBarcode.isNotBlank() && classId.isNotEmpty(),
                shape = RoundedCornerShape(12.dp),
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 0.dp),
                colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary),
                modifier = Modifier.height(50.dp)
            ) {
                Text("Kirim", fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }

            Surface(
                modifier = Modifier
                    .height(50.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(12.dp))
                    .clickable { historySheetOpen = true },
                shape = RoundedCornerShape(12.dp),
                color = JejakColors.SurfaceContainer
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 11.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Rounded.FormatListBulleted,
                        contentDescription = "Riwayat scan",
                        tint = JejakColors.OnSurface,
                        modifier = Modifier.size(18.dp)
                    )
                    Text(
                        text = "${recentScans.size}",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = JejakColors.OnSurface
                    )
                }
            }
        }
    }

    if (historySheetOpen) {
        ModalBottomSheet(
            onDismissRequest = { historySheetOpen = false },
            containerColor = JejakColors.SurfaceContainer
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp)
                    .padding(bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = "Hasil Scan Terbaru (${recentScans.size})",
                    fontSize = 16.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = JejakColors.OnSurface
                )
                if (recentScans.isEmpty()) {
                    Text(
                        text = "Belum ada scan pada sesi ini. Arahkan kamera ke QR Code atau Code 128 pada kartu siswa.",
                        fontSize = 12.5.sp,
                        color = JejakColors.OnSurfaceVariant,
                        modifier = Modifier.padding(vertical = 12.dp)
                    )
                } else {
                    LazyColumn(
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                        contentPadding = PaddingValues(bottom = 8.dp)
                    ) {
                        items(recentScans, key = { it.id }) { item ->
                            Surface(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .border(
                                        1.dp,
                                        if (item.duplicate) Color(0xFFFCD34D) else Color(0xFFA7F3D0),
                                        RoundedCornerShape(14.dp)
                                    ),
                                shape = RoundedCornerShape(14.dp),
                                color = if (item.duplicate) JejakColors.WarningBg else JejakColors.PrimaryContainer
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(12.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = item.student.fullName,
                                            fontSize = 13.5.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = JejakColors.OnSurface
                                        )
                                        Text(
                                            text = "${item.message} · ${TimeUtils.formatWibTime(item.log.recordedAt)} WIB · ${AttendanceLabels.labelOf(item.log.status)}",
                                            fontSize = 11.5.sp,
                                            color = JejakColors.OnSurfaceVariant
                                        )
                                    }
                                    if (!item.waLink.isNullOrBlank()) {
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Button(
                                            onClick = { WhatsAppHelper.openExternalUrl(context, item.waLink) },
                                            shape = RoundedCornerShape(10.dp),
                                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                            modifier = Modifier.height(34.dp),
                                            colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary)
                                        ) {
                                            Icon(
                                                imageVector = Icons.AutoMirrored.Rounded.Chat,
                                                contentDescription = null,
                                                modifier = Modifier.size(14.dp)
                                            )
                                            Spacer(modifier = Modifier.width(4.dp))
                                            Text("WA", fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ScannerCornerBrackets(
    color: Color,
    modifier: Modifier = Modifier
) {
    Canvas(modifier = modifier) {
        val strokeWidth = 3.5.dp.toPx()
        val cornerLen = 28.dp.toPx()
        val radius = 14.dp.toPx()
        val arcSize = Size(radius * 2, radius * 2)
        val stroke = Stroke(width = strokeWidth, cap = StrokeCap.Round)

        // Top-left
        drawArc(color, 180f, 90f, false, Offset(0f, 0f), arcSize, style = stroke)
        drawLine(color, Offset(radius, 0f), Offset(cornerLen, 0f), strokeWidth, StrokeCap.Round)
        drawLine(color, Offset(0f, radius), Offset(0f, cornerLen), strokeWidth, StrokeCap.Round)

        // Top-right
        drawArc(color, 270f, 90f, false, Offset(size.width - radius * 2, 0f), arcSize, style = stroke)
        drawLine(color, Offset(size.width - cornerLen, 0f), Offset(size.width - radius, 0f), strokeWidth, StrokeCap.Round)
        drawLine(color, Offset(size.width, radius), Offset(size.width, cornerLen), strokeWidth, StrokeCap.Round)

        // Bottom-left
        drawArc(color, 90f, 90f, false, Offset(0f, size.height - radius * 2), arcSize, style = stroke)
        drawLine(color, Offset(radius, size.height), Offset(cornerLen, size.height), strokeWidth, StrokeCap.Round)
        drawLine(color, Offset(0f, size.height - cornerLen), Offset(0f, size.height - radius), strokeWidth, StrokeCap.Round)

        // Bottom-right
        drawArc(color, 0f, 90f, false, Offset(size.width - radius * 2, size.height - radius * 2), arcSize, style = stroke)
        drawLine(color, Offset(size.width - cornerLen, size.height), Offset(size.width - radius, size.height), strokeWidth, StrokeCap.Round)
        drawLine(color, Offset(size.width, size.height - cornerLen), Offset(size.width, size.height - radius), strokeWidth, StrokeCap.Round)
    }
}
