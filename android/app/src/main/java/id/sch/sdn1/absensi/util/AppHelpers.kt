package id.sch.sdn1.absensi.util

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.ParcelFileDescriptor
import android.print.PageRange
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintDocumentInfo
import android.print.PrintManager
import android.provider.MediaStore
import android.util.LruCache
import androidx.core.content.FileProvider
import androidx.core.content.res.ResourcesCompat
import com.google.zxing.BarcodeFormat
import com.google.zxing.MultiFormatWriter
import com.google.zxing.common.BitMatrix
import id.sch.sdn1.absensi.BuildConfig
import id.sch.sdn1.absensi.R
import id.sch.sdn1.absensi.data.model.StudentRecord
import java.io.File
import java.io.FileOutputStream
import java.net.URLEncoder
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter

object TimeUtils {
    private val jakartaZone = ZoneId.of("Asia/Jakarta")
    private val dateFormatter = DateTimeFormatter.ofPattern("yyyy-MM-dd")
    private val timeFormatter = DateTimeFormatter.ofPattern("HH:mm")

    fun todayDateStr(): String = LocalDate.now(jakartaZone).format(dateFormatter)

    fun currentMonth(): Int = LocalDate.now(jakartaZone).monthValue

    fun currentYear(): Int = LocalDate.now(jakartaZone).year

    fun formatWibTime(isoTimestamp: String): String {
        return runCatching {
            val instant = Instant.parse(isoTimestamp)
            instant.atZone(jakartaZone).format(timeFormatter)
        }.getOrDefault("-")
    }

    val MONTHS_ID = listOf(
        "Januari", "Februari", "Maret", "April", "Mei", "Juni",
        "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    )
}

object AttendanceLabels {
    fun labelOf(status: String): String = when (status) {
        "H", "T" -> "Hadir"
        "S" -> "Sakit"
        "I" -> "Izin"
        "A" -> "Alpa"
        else -> status
    }

    fun normalizeStatusKey(status: String): String = if (status == "T") "H" else status
}

object WhatsAppHelper {
    fun normalizeIndonesianPhone(raw: String?): String {
        if (raw.isNullOrBlank()) return ""
        val digits = raw.filter { it.isDigit() }
        if (digits.length < 8) return ""
        return when {
            digits.startsWith("0") -> "62${digits.drop(1)}"
            digits.startsWith("62") -> digits
            digits.startsWith("8") -> "62$digits"
            else -> digits
        }
    }

    fun buildDeepLink(phone: String?, message: String): String? {
        val normalized = normalizeIndonesianPhone(phone)
        if (normalized.isEmpty()) return null
        val encoded = URLEncoder.encode(message, "UTF-8").replace("+", "%20")
        return "https://wa.me/$normalized?text=$encoded"
    }

    fun buildParentAttendanceMessage(
        schoolName: String,
        studentName: String,
        classLabel: String,
        status: String,
        timeText: String,
        dateText: String,
        teacherName: String,
        note: String?
    ): String {
        val statusLabel = AttendanceLabels.labelOf(status)
        val notePart = if (!note.isNullOrBlank()) "\nKeterangan: $note" else ""
        return """
            Yth. Bapak/Ibu Wali Murid dari *$studentName*
            Kelas: $classLabel ($schoolName)

            Informasi kehadiran tanggal $dateText pukul $timeText WIB:
            Status: *$statusLabel*$notePart

            Dicatat oleh: $teacherName
            Terima kasih.
        """.trimIndent()
    }

    fun openExternalUrl(context: Context, url: String) {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { context.startActivity(intent) }
    }
}

object BarcodeGenerator {
    private val bitmapCache = LruCache<String, Bitmap>(64)

    fun generateBitmap(
        value: String,
        formatStr: String,
        width: Int = 360,
        height: Int = 360
    ): Bitmap? {
        if (value.isBlank()) return null
        val cacheKey = "$formatStr|$width|$height|$value"
        bitmapCache.get(cacheKey)?.let { return it }
        return runCatching {
            val isCode128 = formatStr == "CODE_128"
            val format = if (isCode128) BarcodeFormat.CODE_128 else BarcodeFormat.QR_CODE
            val targetH = if (isCode128) (height / 2).coerceAtLeast(110) else height
            val matrix: BitMatrix = MultiFormatWriter().encode(value, format, width, targetH)
            val w = matrix.width
            val h = matrix.height
            val pixels = IntArray(w * h)
            for (y in 0 until h) {
                val offset = y * w
                for (x in 0 until w) {
                    pixels[offset + x] = if (matrix.get(x, y)) Color.BLACK else Color.WHITE
                }
            }
            Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888).apply {
                setPixels(pixels, 0, w, 0, 0, w, h)
                bitmapCache.put(cacheKey, this)
            }
        }.getOrNull()
    }

    fun saveBarcodePngToGallery(context: Context, student: StudentRecord): Result<String> {
        val bmp = generateBitmap(student.barcodeValue, student.barcodeFormat, 520, 520)
            ?: return Result.failure(IllegalStateException("Gagal membuat gambar barcode."))

        val safeName = student.fullName.lowercase().replace(Regex("[^a-z0-9]+"), "-")
        val filename = "kartu-${student.nis}-$safeName.png"

        return runCatching {
            val values = ContentValues().apply {
                put(MediaStore.Images.Media.DISPLAY_NAME, filename)
                put(MediaStore.Images.Media.MIME_TYPE, "image/png")
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    put(
                        MediaStore.Images.Media.RELATIVE_PATH,
                        "${Environment.DIRECTORY_PICTURES}/JejakAbsen"
                    )
                }
            }
            val uri = context.contentResolver.insert(
                MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
                values
            ) ?: error("Gagal mengakses galeri penyimpanan.")

            context.contentResolver.openOutputStream(uri)?.use { out ->
                bmp.compress(Bitmap.CompressFormat.PNG, 100, out)
            } ?: error("Gagal menulis file PNG.")
            filename
        }
    }
}

object ExportFileHelper {
    fun openOrShareFile(context: Context, file: File, mimeType: String) {
        val uri = FileProvider.getUriForFile(
            context,
            "${BuildConfig.APPLICATION_ID}.fileprovider",
            file
        )
        val viewIntent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, mimeType)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        val started = runCatching { context.startActivity(viewIntent) }.isSuccess
        if (!started) {
            val shareIntent = Intent(Intent.ACTION_SEND).apply {
                type = mimeType
                putExtra(Intent.EXTRA_STREAM, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            context.startActivity(
                Intent.createChooser(shareIntent, "Buka atau Bagikan Laporan").apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
            )
        }
    }
}

object CardPrintHelper {
    fun printA4Cards(
        context: Context,
        schoolName: String,
        className: String,
        students: List<StudentRecord>
    ) {
        val printManager = context.getSystemService(Context.PRINT_SERVICE) as? PrintManager ?: return
        val jobName = "Kartu-Absensi-$className"
        val adapter = StudentCardsPrintAdapter(context.applicationContext, schoolName, className, students)
        val attrs = PrintAttributes.Builder()
            .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
            .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
            .build()
        printManager.print(jobName, adapter, attrs)
    }

    private class StudentCardsPrintAdapter(
        private val context: Context,
        private val schoolName: String,
        private val className: String,
        private val students: List<StudentRecord>
    ) : PrintDocumentAdapter() {

        private val cardsPerPage = 8 // 2 columns x 4 rows per A4 page
        private val totalPages = ((students.size + cardsPerPage - 1) / cardsPerPage).coerceAtLeast(1)

        override fun onLayout(
            oldAttributes: PrintAttributes?,
            newAttributes: PrintAttributes,
            cancellationSignal: android.os.CancellationSignal?,
            callback: LayoutResultCallback,
            extras: android.os.Bundle?
        ) {
            if (cancellationSignal?.isCanceled == true) {
                callback.onLayoutCancelled()
                return
            }
            val info = PrintDocumentInfo.Builder("kartu-siswa-$className.pdf")
                .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                .setPageCount(totalPages)
                .build()
            callback.onLayoutFinished(info, true)
        }

        override fun onWrite(
            pages: Array<out PageRange>?,
            destination: ParcelFileDescriptor,
            cancellationSignal: android.os.CancellationSignal?,
            callback: WriteResultCallback
        ) {
            val pdf = PdfDocument()
            val pageWidth = 595 // A4 width in 72dpi points
            val pageHeight = 842 // A4 height in 72dpi points

            val borderPaint = Paint().apply {
                color = Color.parseColor("#CBD5E1")
                style = Paint.Style.STROKE
                strokeWidth = 1.5f
            }
            val interRegular = ResourcesCompat.getFont(context, R.font.inter_regular) ?: Typeface.DEFAULT
            val interBold = ResourcesCompat.getFont(context, R.font.inter_bold) ?: Typeface.create(interRegular, Typeface.BOLD)
            val schoolPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#0D6E6E")
                textSize = 9.5f
                typeface = interBold
            }
            val namePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#111827")
                textSize = 13f
                typeface = interBold
            }
            val metaPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#4B5563")
                textSize = 10f
                typeface = interRegular
            }
            val codePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#374151")
                textSize = 9.5f
                typeface = interRegular
            }

            try {
                for (pageIndex in 0 until totalPages) {
                    if (cancellationSignal?.isCanceled == true) {
                        callback.onWriteCancelled()
                        pdf.close()
                        return
                    }
                    val pageInfo = PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageIndex + 1).create()
                    val page = pdf.startPage(pageInfo)
                    val canvas: Canvas = page.canvas
                    canvas.drawColor(Color.WHITE)

                    val margin = 28f
                    val gap = 14f
                    val cardW = (pageWidth - margin * 2 - gap) / 2f
                    val cardH = (pageHeight - margin * 2 - gap * 3) / 4f

                    val start = pageIndex * cardsPerPage
                    val slice = students.drop(start).take(cardsPerPage)

                    slice.forEachIndexed { idx, stu ->
                        val col = idx % 2
                        val row = idx / 2
                        val left = margin + col * (cardW + gap)
                        val top = margin + row * (cardH + gap)
                        val right = left + cardW
                        val bottom = top + cardH

                        canvas.drawRoundRect(left, top, right, bottom, 14f, 14f, borderPaint)

                        val textLeft = left + 14f
                        canvas.drawText(schoolName.take(28), textLeft, top + 24f, schoolPaint)
                        canvas.drawText(stu.fullName.take(22), textLeft, top + 46f, namePaint)
                        canvas.drawText("$className · Tingkat ${stu.gradeLevel}", textLeft, top + 64f, metaPaint)
                        canvas.drawText(stu.barcodeValue, textLeft, top + 84f, codePaint)
                        canvas.drawText("Tempel di buku / kartu pelajar", textLeft, bottom - 18f, metaPaint)

                        val bmp = BarcodeGenerator.generateBitmap(
                            value = stu.barcodeValue,
                            formatStr = stu.barcodeFormat,
                            width = 220,
                            height = 220
                        )
                        if (bmp != null) {
                            val size = if (stu.barcodeFormat == "CODE_128") 92f else 84f
                            val imgW = if (stu.barcodeFormat == "CODE_128") 108f else size
                            val imgH = if (stu.barcodeFormat == "CODE_128") 54f else size
                            val imgLeft = right - imgW - 12f
                            val imgTop = top + (cardH - imgH) / 2f
                            val dst = android.graphics.RectF(imgLeft, imgTop, imgLeft + imgW, imgTop + imgH)
                            canvas.drawBitmap(bmp, null, dst, null)
                        }
                    }
                    pdf.finishPage(page)
                }

                FileOutputStream(destination.fileDescriptor).use { out ->
                    pdf.writeTo(out)
                }
                callback.onWriteFinished(arrayOf(PageRange.ALL_PAGES))
            } catch (e: Exception) {
                callback.onWriteFailed(e.localizedMessage)
            } finally {
                pdf.close()
            }
        }
    }
}
