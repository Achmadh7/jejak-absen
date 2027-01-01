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
import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.FormatListBulleted
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.FlashOff
import androidx.compose.material.icons.rounded.FlashOn
import androidx.compose.material.icons.rounded.Keyboard
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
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
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextStyle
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
import id.sch.sdn1.absensi.ui.theme.InterFontFamily
import id.sch.sdn1.absensi.ui.theme.JejakColors
import id.sch.sdn1.absensi.ui.theme.LocalCouiBottomBarInset
import io.github.suqi8.coui.kmp.basic.TopTips
import io.github.suqi8.coui.kmp.basic.TopTipsDefaults
import io.github.suqi8.coui.kmp.overlay.OverlayBottomSheet
import id.sch.sdn1.absensi.util.AttendanceLabels
import id.sch.sdn1.absensi.util.TimeUtils
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

data class ScanFeedEntry(
    val id: String,
    val student: StudentRecord,
    val log: AttendanceLog,
    val duplicate: Boolean,
    val message: String
)

// Shared daemon executor prevents RejectedExecutionException when CameraX posts late cleanup tasks after leaving the Scan tab.
private val scannerAnalysisExecutor = Executors.newSingleThreadExecutor { runnable ->
    Thread(runnable, "jejak-scanner-analysis").apply { isDaemon = true }
}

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
                            message = data.message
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

    val currentPaused by rememberUpdatedState(paused)
    val currentProcessing by rememberUpdatedState(processing)

    var activeController by remember { mutableStateOf<LifecycleCameraController?>(null) }
    val cameraController = activeController

    // Wait briefly for tab transition to settle before allocating CameraX / ML Kit.
    // Rapid tab switches cancel this coroutine before opening hardware camera.
    DisposableEffect(hasCameraPermission, lifecycleOwner) {
        if (!hasCameraPermission) {
            activeController = null
            cameraBound = false
            return@DisposableEffect onDispose {}
        }

        val isDisposed = AtomicBoolean(false)
        val executor = scannerAnalysisExecutor
        var scannerRef: com.google.mlkit.vision.barcode.BarcodeScanner? = null
        var controllerRef: LifecycleCameraController? = null

        val bindJob = scope.launch {
            delay(200L)
            if (isDisposed.get()) return@launch

            val scannerRes = runCatching {
                val options = BarcodeScannerOptions.Builder()
                    .setBarcodeFormats(Barcode.FORMAT_QR_CODE, Barcode.FORMAT_CODE_128)
                    .build()
                BarcodeScanning.getClient(options)
            }
            val controllerRes = runCatching {
                LifecycleCameraController(context).apply {
                    cameraSelector = CameraSelector.DEFAULT_BACK_CAMERA
                }
            }

            val failure = scannerRes.exceptionOrNull() ?: controllerRes.exceptionOrNull()
            if (failure != null) {
                scannerRes.getOrNull()?.let { s -> runCatching { executor.execute { runCatching { s.close() } } } }
                if (!isDisposed.get()) {
                    cameraInitError = failure.localizedMessage ?: failure::class.java.simpleName
                    cameraBound = false
                }
                return@launch
            }

            val scanner = scannerRes.getOrThrow()
            val controller = controllerRes.getOrThrow()
            scannerRef = scanner
            controllerRef = controller

            if (isDisposed.get()) {
                runCatching { executor.execute { runCatching { scanner.close() } } }
                return@launch
            }

            runCatching {
                val mainExecutor = ContextCompat.getMainExecutor(context)
                controller.setImageAnalysisAnalyzer(
                    executor,
                    MlKitAnalyzer(
                        listOf(scanner),
                        ImageAnalysis.COORDINATE_SYSTEM_VIEW_REFERENCED,
                        mainExecutor
                    ) { result ->
                        if (isDisposed.get() || currentPaused || currentProcessing) return@MlKitAnalyzer
                        val barcodes = runCatching { result.getValue(scanner) }.getOrNull().orEmpty()
                        val rawValue = barcodes.firstOrNull { !it.rawValue.isNullOrBlank() }?.rawValue
                        if (!rawValue.isNullOrBlank()) {
                            submitBarcode(rawValue)
                        }
                    }
                )
                controller.bindToLifecycle(lifecycleOwner)
                activeController = controller
                cameraInitError = null
                cameraBound = true
            }.onFailure { err ->
                cameraBound = false
                activeController = null
                cameraInitError = err.localizedMessage ?: err::class.java.simpleName
            }
        }

        onDispose {
            isDisposed.set(true)
            bindJob.cancel()
            cameraBound = false
            torchOn = false
            activeController = null
            runCatching { controllerRef?.enableTorch(false) }
            runCatching { controllerRef?.clearImageAnalysisAnalyzer() }
            runCatching { controllerRef?.unbind() }
            val s = scannerRef
            if (s != null) {
                // Close on the same single-thread executor so any in-flight frame finishes first.
                runCatching { executor.execute { runCatching { s.close() } } }
            }
        }
    }

    val bottomInset = LocalCouiBottomBarInset.current
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(JejakColors.Surface)
            .padding(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 14.dp + bottomInset),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .background(JejakColors.ScannerSurface),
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
                        shape = CircleShape,
                        colors = ButtonDefaults.buttonColors(containerColor = JejakColors.Primary),
                        modifier = Modifier.height(44.dp)
                    ) {
                        Text("Izinkan Kamera", fontWeight = FontWeight.Bold)
                    }
                }
            } else if (!cameraInitError.isNullOrBlank()) {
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
            } else if (cameraController != null) {
                AndroidView(
                    factory = { ctx ->
                        PreviewView(ctx).apply {
                            // COMPATIBLE (TextureView) avoids SurfaceView crashes inside AnimatedContent transitions.
                            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
                            scaleType = PreviewView.ScaleType.FILL_CENTER
                            controller = cameraController
                        }
                    },
                    update = { preview ->
                        if (preview.controller !== cameraController) {
                            preview.controller = cameraController
                        }
                    },
                    onRelease = { preview ->
                        preview.controller = null
                    },
                    modifier = Modifier.fillMaxSize()
                )

                ScannerCornerBrackets(
                    color = if (paused) JejakColors.ScannerMuted else JejakColors.ScannerAccent,
                    modifier = Modifier.size(width = 230.dp, height = 180.dp)
                )
            } else {
                ScannerCornerBrackets(
                    color = JejakColors.ScannerAccent.copy(alpha = 0.5f),
                    modifier = Modifier.size(width = 230.dp, height = 180.dp)
                )
            }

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
                        .weight(1f, fill = false)
                        .padding(end = 8.dp)
                        .clip(CircleShape)
                        .background(Color.Black.copy(alpha = 0.50f))
                        .padding(horizontal = 12.dp, vertical = 6.dp)
                ) {
                    Text(
                        text = "${selectedClass?.displayLabel() ?: "Pilih Kelas"} · ${if (paused) "Dijeda" else "Aktif"}",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = Color.White,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    val flashEnabled = hasCameraPermission && cameraBound && cameraController != null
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
                        enabled = flashEnabled,
                        modifier = Modifier
                            .size(44.dp)
                            .clip(CircleShape)
                            .background(Color.Black.copy(alpha = 0.62f))
                    ) {
                        Icon(
                            imageVector = if (torchOn) Icons.Rounded.FlashOn else Icons.Rounded.FlashOff,
                            contentDescription = "Lampu Flash",
                            tint = when {
                                !flashEnabled -> Color.White.copy(alpha = 0.4f)
                                torchOn -> JejakColors.ScannerAccent
                                else -> Color.White
                            },
                            modifier = Modifier.size(20.dp)
                        )
                    }

                    IconButton(
                        onClick = { paused = !paused },
                        modifier = Modifier
                            .size(44.dp)
                            .clip(CircleShape)
                            .background(Color.Black.copy(alpha = 0.62f))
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
                            .clickable { historySheetOpen = true },
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(
                            1.dp,
                            if (latest.duplicate) JejakColors.WarningBorder else JejakColors.OkBorder
                        ),
                        color = JejakColors.ScannerSurface.copy(alpha = 0.94f)
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = latest.student.fullName,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = Color.White,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "${latest.message} · ${TimeUtils.formatWibTime(latest.log.recordedAt)} WIB",
                                    fontSize = 12.sp,
                                    color = if (latest.duplicate) Color(0xFFFCD34D) else Color(0xFF6EE7B7),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            Icon(
                                imageVector = Icons.Rounded.ChevronRight,
                                contentDescription = "Lihat riwayat scan",
                                tint = Color.White.copy(alpha = 0.78f),
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                }

                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(Color.Black.copy(alpha = 0.62f))
                        .padding(horizontal = 12.dp, vertical = 6.dp)
                ) {
                    Text(
                        text = if (paused) "Pemindai Dijeda" else "Arahkan ke QR atau Code 128",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        color = Color.White
                    )
                }
            }
        }

        if (!scanError.isNullOrBlank()) {
            TopTips(
                text = scanError.orEmpty(),
                visible = true,
                onClose = { scanError = null },
                colors = TopTipsDefaults.topTipsColors(
                    containerColor = JejakColors.ErrorContainer,
                    titleColor = JejakColors.OnErrorContainer,
                    contentColor = JejakColors.OnErrorContainer,
                    closeIconColor = JejakColors.OnErrorContainer
                )
            )
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            var manualFocused by remember { mutableStateOf(false) }
            Row(
                modifier = Modifier
                    .weight(1f)
                    .height(48.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(JejakColors.SurfaceContainer)
                    .border(
                        width = if (manualFocused) 1.5.dp else 1.dp,
                        color = if (manualFocused) JejakColors.Primary else JejakColors.OutlineVariant,
                        shape = RoundedCornerShape(14.dp)
                    )
                    .padding(horizontal = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(
                    Icons.Rounded.Keyboard,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp),
                    tint = JejakColors.OnSurfaceVariant
                )
                Box(modifier = Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
                    if (manualBarcode.isEmpty()) {
                        Text(
                            "Ketik NIS / STD:NIS",
                            fontSize = 13.sp,
                            color = JejakColors.OnSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    BasicTextField(
                        value = manualBarcode,
                        onValueChange = { manualBarcode = it },
                        singleLine = true,
                        textStyle = TextStyle(
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Medium,
                            fontFamily = InterFontFamily,
                            color = JejakColors.OnSurface
                        ),
                        cursorBrush = SolidColor(JejakColors.Primary),
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
                        keyboardActions = KeyboardActions(
                            onSend = {
                                val code = manualBarcode.trim()
                                if (code.isNotEmpty()) {
                                    manualBarcode = ""
                                    submitBarcode(code)
                                }
                            }
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .onFocusChanged { manualFocused = it.isFocused }
                    )
                }
            }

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
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 0.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = JejakColors.Primary,
                    contentColor = JejakColors.OnPrimary,
                    disabledContainerColor = JejakColors.DisabledBg,
                    disabledContentColor = JejakColors.DisabledFg
                ),
                modifier = Modifier.height(48.dp)
            ) {
                Text("Kirim", fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }

            Surface(
                modifier = Modifier
                    .height(48.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .border(1.dp, JejakColors.OutlineVariant, RoundedCornerShape(14.dp))
                    .clickable { historySheetOpen = true },
                shape = RoundedCornerShape(14.dp),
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

    val maxHistorySheetHeight = (LocalConfiguration.current.screenHeightDp * 0.58f).dp.coerceAtLeast(260.dp)

    OverlayBottomSheet(
        show = historySheetOpen,
        title = "Hasil Scan Terbaru (${recentScans.size})",
        showDragHandle = true,
        onDismissRequest = { historySheetOpen = false }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = maxHistorySheetHeight)
                .padding(horizontal = 20.dp)
                .padding(top = 4.dp, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = "Sesi pemindaian aktif saat ini.",
                fontSize = 12.sp,
                color = JejakColors.OnSurfaceVariant
            )

            if (recentScans.isEmpty()) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(20.dp),
                    color = JejakColors.Surface
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(44.dp)
                                .clip(CircleShape)
                                .background(JejakColors.PrimaryContainer),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.QrCodeScanner,
                                contentDescription = null,
                                tint = JejakColors.OnPrimaryContainer,
                                modifier = Modifier.size(22.dp)
                            )
                        }
                        Text(
                            text = "Belum ada hasil scan",
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = JejakColors.OnSurface
                        )
                        Text(
                            text = "Arahkan kamera ke QR Code atau Code 128 kartu siswa untuk mulai mencatat kehadiran.",
                            fontSize = 12.sp,
                            color = JejakColors.OnSurfaceVariant
                        )
                    }
                }
            } else {
                LazyColumn(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f, fill = false),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    contentPadding = PaddingValues(bottom = 4.dp)
                ) {
                    items(recentScans, key = { it.id }) { item ->
                        val rowBg = if (item.duplicate) JejakColors.WarningBg else JejakColors.OkContainer
                        val accentFg = if (item.duplicate) JejakColors.WarningText else JejakColors.Ok
                        val statusBadge = if (item.duplicate) "Duplikat" else AttendanceLabels.labelOf(item.log.status)

                        Surface(
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(16.dp),
                            color = rowBg
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 14.dp, vertical = 12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(
                                    modifier = Modifier
                                        .weight(1f)
                                        .padding(end = 10.dp),
                                    verticalArrangement = Arrangement.spacedBy(2.dp)
                                ) {
                                    Text(
                                        text = item.student.fullName,
                                        fontSize = 13.5.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = JejakColors.OnSurface,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "${TimeUtils.formatWibTime(item.log.recordedAt)} WIB · ${item.message}",
                                        fontSize = 12.sp,
                                        color = accentFg,
                                        style = androidx.compose.material3.LocalTextStyle.current.copy(
                                            fontFeatureSettings = "tnum"
                                        ),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                Box(
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(JejakColors.SurfaceContainer)
                                        .padding(horizontal = 10.dp, vertical = 4.dp)
                                ) {
                                    Text(
                                        text = statusBadge,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = accentFg
                                    )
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

        drawArc(color, 180f, 90f, false, Offset(0f, 0f), arcSize, style = stroke)
        drawLine(color, Offset(radius, 0f), Offset(cornerLen, 0f), strokeWidth, StrokeCap.Round)
        drawLine(color, Offset(0f, radius), Offset(0f, cornerLen), strokeWidth, StrokeCap.Round)

        drawArc(color, 270f, 90f, false, Offset(size.width - radius * 2, 0f), arcSize, style = stroke)
        drawLine(color, Offset(size.width - cornerLen, 0f), Offset(size.width - radius, 0f), strokeWidth, StrokeCap.Round)
        drawLine(color, Offset(size.width, radius), Offset(size.width, cornerLen), strokeWidth, StrokeCap.Round)

        drawArc(color, 90f, 90f, false, Offset(0f, size.height - radius * 2), arcSize, style = stroke)
        drawLine(color, Offset(radius, size.height), Offset(cornerLen, size.height), strokeWidth, StrokeCap.Round)
        drawLine(color, Offset(0f, size.height - cornerLen), Offset(0f, size.height - radius), strokeWidth, StrokeCap.Round)

        drawArc(color, 0f, 90f, false, Offset(size.width - radius * 2, size.height - radius * 2), arcSize, style = stroke)
        drawLine(color, Offset(size.width - cornerLen, size.height), Offset(size.width - radius, size.height), strokeWidth, StrokeCap.Round)
        drawLine(color, Offset(size.width, size.height - cornerLen), Offset(size.width, size.height - radius), strokeWidth, StrokeCap.Round)
    }
}
