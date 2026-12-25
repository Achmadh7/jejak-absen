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
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.material.icons.rounded.FlashOff
import androidx.compose.material.icons.rounded.FlashOn
import androidx.compose.material.icons.rounded.Keyboard
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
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

data class ScanFeedEntry(
    val id: String,
    val student: StudentRecord,
    val log: AttendanceLog,
    val duplicate: Boolean,
    val message: String,
    val waLink: String?
)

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
                        recentScans = (listOf(entry) + recentScans).take(10)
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

    DisposableEffect(barcodeScanner, cameraController, hasCameraPermission, lifecycleOwner) {
        if (initFailure != null) {
            cameraInitError = initFailure.localizedMessage ?: initFailure::class.java.simpleName
            cameraBound = false
            return@DisposableEffect onDispose {}
        }

        val scanner = barcodeScanner
        val controller = cameraController
        if (scanner != null && controller != null && hasCameraPermission) {
            val executor = ContextCompat.getMainExecutor(context)
            runCatching {
                controller.setImageAnalysisAnalyzer(
                    executor,
                    MlKitAnalyzer(
                        listOf(scanner),
                        ImageAnalysis.COORDINATE_SYSTEM_VIEW_REFERENCED,
                        executor
                    ) { result ->
                        if (paused || processing) return@MlKitAnalyzer
                        val barcodes = runCatching { result.getValue(scanner) }.getOrNull().orEmpty()
                        val rawValue = barcodes.firstOrNull { !it.rawValue.isNullOrBlank() }?.rawValue
                        if (!rawValue.isNullOrBlank()) {
                            submitBarcode(rawValue)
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

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(20.dp)),
                shape = RoundedCornerShape(20.dp),
                color = JejakColors.SurfaceContainer
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "SCAN BARCODE SISWA",
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.Bold,
                                letterSpacing = 1.sp,
                                color = JejakColors.Primary
                            )
                            Text(
                                text = selectedClass?.className ?: "Pilih Kelas",
                                fontSize = 18.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = JejakColors.OnSurface
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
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
                                    .size(38.dp)
                                    .border(1.dp, JejakColors.OutlineVariant, CircleShape)
                            ) {
                                Icon(
                                    imageVector = if (torchOn) Icons.Rounded.FlashOn else Icons.Rounded.FlashOff,
                                    contentDescription = "Lampu Flash",
                                    tint = if (torchOn) JejakColors.Primary else JejakColors.OnSurface
                                )
                            }
                            OutlinedButton(
                                onClick = { paused = !paused },
                                shape = CircleShape,
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
                                modifier = Modifier.height(38.dp)
                            ) {
                                Icon(
                                    imageVector = if (paused) Icons.Rounded.PlayArrow else Icons.Rounded.Pause,
                                    contentDescription = null,
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = if (paused) "Lanjut" else "Jeda",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }

                    // Camera Preview Box
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(270.dp)
                            .clip(RoundedCornerShape(18.dp))
                            .background(Color(0xFF111827)),
                        contentAlignment = Alignment.Center
                    ) {
                        if (!hasCameraPermission) {
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(10.dp),
                                modifier = Modifier.padding(16.dp)
                            ) {
                                Text(
                                    text = "Izinkan akses kamera untuk memindai QR Code dan Code 128 kartu siswa.",
                                    fontSize = 13.sp,
                                    color = Color.White
                                )
                                Button(
                                    onClick = { permissionLauncher.launch(Manifest.permission.CAMERA) },
                                    shape = CircleShape,
                                    colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary)
                                ) {
                                    Text("Izinkan Kamera", fontWeight = FontWeight.Bold)
                                }
                            }
                        } else if (!cameraInitError.isNullOrBlank() || cameraController == null) {
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(6.dp),
                                modifier = Modifier.padding(16.dp)
                            ) {
                                Text(
                                    text = "Kamera / pemindai gagal dimulai",
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White
                                )
                                Text(
                                    text = "${cameraInitError ?: "Layanan kamera tidak tersedia."}\nGunakan input NIS manual di bawah.",
                                    fontSize = 11.5.sp,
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

                            Box(
                                modifier = Modifier
                                    .size(width = 210.dp, height = 140.dp)
                                    .border(
                                        width = 2.dp,
                                        color = if (paused) Color.Gray else Color(0xFF5EEAD4),
                                        shape = RoundedCornerShape(16.dp)
                                    )
                            )

                            if (paused) {
                                Box(
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(Color.Black.copy(alpha = 0.7f))
                                        .padding(horizontal = 14.dp, vertical = 6.dp)
                                ) {
                                    Text(
                                        text = "Pemindai Dijeda",
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White
                                    )
                                }
                            }
                        }
                    }

                    // Manual Barcode Fallback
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
                            placeholder = { Text("Atau ketik NIS / STD:NIS...", fontSize = 12.5.sp) },
                            leadingIcon = {
                                Icon(Icons.Rounded.Keyboard, contentDescription = null)
                            },
                            shape = CircleShape,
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
                            shape = CircleShape,
                            colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary),
                            modifier = Modifier.height(48.dp)
                        ) {
                            Text("Kirim", fontSize = 12.5.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }

        if (!scanError.isNullOrBlank()) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(JejakColors.ErrorContainer)
                        .padding(14.dp)
                ) {
                    Text(
                        text = scanError!!,
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = JejakColors.OnErrorContainer
                    )
                }
            }
        }

        item {
            Text(
                text = "Hasil Scan Terbaru (${recentScans.size})",
                fontSize = 15.sp,
                fontWeight = FontWeight.Bold,
                color = JejakColors.OnSurface
            )
        }

        if (recentScans.isEmpty()) {
            item {
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(16.dp)),
                    shape = RoundedCornerShape(16.dp),
                    color = JejakColors.SurfaceContainer
                ) {
                    Text(
                        text = "Arahkan kamera ke QR Code atau Code 128 pada kartu siswa.",
                        fontSize = 12.5.sp,
                        color = JejakColors.OnSurfaceVariant,
                        modifier = Modifier.padding(16.dp)
                    )
                }
            }
        } else {
            items(recentScans, key = { it.id }) { item ->
                Surface(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(
                            1.dp,
                            if (item.duplicate) Color(0xFFFCD34D) else Color(0xFFA7F3D0),
                            RoundedCornerShape(16.dp)
                        ),
                    shape = RoundedCornerShape(16.dp),
                    color = if (item.duplicate) JejakColors.WarningBg else JejakColors.PrimaryContainer
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = item.student.fullName,
                                fontSize = 14.sp,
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
                            Button(
                                onClick = { WhatsAppHelper.openExternalUrl(context, item.waLink) },
                                shape = CircleShape,
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp),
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
