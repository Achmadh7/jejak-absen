import fs from "node:fs";
import path from "node:path";
import { jsPDF } from "jspdf";
import autoTable, { type Styles } from "jspdf-autotable";
import { STATUS_LABELS } from "@/lib/attendance-rules";
import type { BuildFullTeacherRecapInput } from "@/lib/excel-export";
import type {
  AttendanceLog,
  AttendanceStatus,
  StudentRecord,
  TeacherClass,
  TeacherProfile,
  TeacherRole,
} from "@/lib/types";

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const ROLE_LABEL: Record<TeacherRole, string> = {
  HOMEROOM: "Wali Kelas",
  SUBJECT: "Guru Bidang",
  BOTH: "Wali Kelas & Bidang",
};

const BRAND_RED_RGB: [number, number, number] = [165, 27, 20];
const BRAND_RED_DARK_RGB: [number, number, number] = [127, 29, 29];
const BRAND_RED_TINT_RGB: [number, number, number] = [253, 236, 234];
const ZEBRA_RGB: [number, number, number] = [248, 250, 252];
const RULE_GRAY_RGB: [number, number, number] = [203, 213, 225];
const TABLE_LINE_RGB: [number, number, number] = [226, 232, 240];
const INK_TEXT_RGB: [number, number, number] = [15, 23, 42];
const MUTED_TEXT_RGB: [number, number, number] = [100, 116, 139];

const MATRIX_STATUS_RGB: Record<
  AttendanceStatus,
  { fill: [number, number, number]; text: [number, number, number] }
> = {
  H: { fill: [220, 252, 231], text: [22, 101, 52] },
  T: { fill: [254, 243, 199], text: [146, 64, 14] },
  S: { fill: [219, 234, 254], text: [30, 64, 175] },
  I: { fill: [236, 232, 247], text: [83, 66, 143] },
  A: { fill: [254, 226, 226], text: [153, 27, 27] },
};

let cachedLogoDataUrl: string | null | undefined;

function getSchoolLogoDataUrl(): string | null {
  if (cachedLogoDataUrl !== undefined) return cachedLogoDataUrl;
  try {
    const logoPath = path.join(process.cwd(), "public", "school-logo.png");
    const buf = fs.readFileSync(logoPath);
    cachedLogoDataUrl = `data:image/png;base64,${buf.toString("base64")}`;
  } catch {
    cachedLogoDataUrl = null;
  }
  return cachedLogoDataUrl;
}

function statusStyleFromLabel(
  label: string
): { fill: [number, number, number]; text: [number, number, number] } | null {
  const upper = label.trim().toUpperCase();
  if (upper.startsWith("H")) return MATRIX_STATUS_RGB.H;
  if (upper.startsWith("S")) return MATRIX_STATUS_RGB.S;
  if (upper.startsWith("I")) return MATRIX_STATUS_RGB.I;
  if (upper.startsWith("A")) return MATRIX_STATUS_RGB.A;
  if (upper.startsWith("T")) return MATRIX_STATUS_RGB.T;
  return null;
}

function formatTimeWib(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

function formatPrintedAtWib(): string {
  return `${new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date())} WIB`;
}

function formatDateId(dateStr: string): string {
  const parts = dateStr.split("-").map((v) => Number.parseInt(v, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return dateStr;
  }
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

function getLastTableY(doc: jsPDF, fallback: number): number {
  return (
    (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? fallback
  );
}

function drawKopHeader(
  doc: jsPDF,
  schoolName: string,
  title: string,
  metaLines: string[],
  margin = 14
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;
  const logoDataUrl = getSchoolLogoDataUrl();

  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, "PNG", margin, 8, 17, 17);
    } catch {
      // Skip logo if image encoding fails in runtime
    }
  }

  doc.setTextColor(...BRAND_RED_RGB);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(schoolName.toUpperCase(), centerX, 12.5, { align: "center" });

  doc.setTextColor(...INK_TEXT_RGB);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13.5);
  doc.text(title, centerX, 18.5, { align: "center" });

  doc.setTextColor(...MUTED_TEXT_RGB);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  let y = 23.5;
  for (const line of metaLines) {
    doc.text(line, centerX, y, { align: "center" });
    y += 4.2;
  }

  const ruleY = Math.max(28, y + 0.5);
  doc.setDrawColor(...BRAND_RED_RGB);
  doc.setLineWidth(0.7);
  doc.line(margin, ruleY, pageWidth - margin, ruleY);
  doc.setLineWidth(0.25);
  doc.line(margin, ruleY + 1.2, pageWidth - margin, ruleY + 1.2);
  doc.setLineWidth(0.2);
  doc.setTextColor(...INK_TEXT_RGB);
  return ruleY + 2;
}

function drawMatrixLegend(doc: jsPDF, rightX: number, y: number) {
  const items: Array<{ code: AttendanceStatus; label: string }> = [
    { code: "H", label: "Hadir" },
    { code: "S", label: "Sakit" },
    { code: "I", label: "Izin" },
    { code: "A", label: "Alpa" },
  ];
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  let x = rightX;
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    const text = `${it.code} ${it.label}`;
    const w = doc.getTextWidth(text) + 4;
    x -= w;
    const style = MATRIX_STATUS_RGB[it.code];
    doc.setFillColor(...style.fill);
    doc.setDrawColor(...TABLE_LINE_RGB);
    doc.roundedRect(x, y - 3.3, w, 4.6, 0.8, 0.8, "FD");
    doc.setTextColor(...style.text);
    doc.text(text, x + 2, y);
    x -= 2;
  }
  doc.setTextColor(...INK_TEXT_RGB);
}

function appendPrincipalSignatures(
  doc: jsPDF,
  afterY: number,
  dateLabel: string
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const blockHeight = 42;
  let y = afterY + 11;

  if (y + blockHeight > pageHeight - 16) {
    doc.addPage();
    y = 24;
  }

  const leftCenterX = 58;
  const rightCenterX = pageWidth - 58;

  doc.setTextColor(...MUTED_TEXT_RGB);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);

  doc.text("Mengetahui,", leftCenterX, y, { align: "center" });
  doc.text(`Tangerang, ${dateLabel}`, rightCenterX, y, { align: "center" });

  doc.setTextColor(...INK_TEXT_RGB);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("Kepala Sekolah", leftCenterX, y + 5, { align: "center" });
  doc.text("Wakil Kepala Sekolah", rightCenterX, y + 5, { align: "center" });

  const lineY = y + 26;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(leftCenterX - 32, lineY, leftCenterX + 32, lineY);
  doc.line(rightCenterX - 32, lineY, rightCenterX + 32, lineY);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED_TEXT_RGB);
  doc.text("NIP. ........................................", leftCenterX, lineY + 4.5, {
    align: "center",
  });
  doc.text("NIP. ........................................", rightCenterX, lineY + 4.5, {
    align: "center",
  });
  doc.setTextColor(...INK_TEXT_RGB);
}

function appendRunningChrome(
  doc: jsPDF,
  schoolName: string,
  runningLabel: string,
  periodLabel: string,
  printedAt: string
) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const logoDataUrl = getSchoolLogoDataUrl();

  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);

    if (p > 1) {
      doc.setFillColor(...ZEBRA_RGB);
      doc.rect(0, 0, pageWidth, 12.5, "F");
      doc.setDrawColor(...RULE_GRAY_RGB);
      doc.setLineWidth(0.25);
      doc.line(14, 12.5, pageWidth - 14, 12.5);

      let textX = 14;
      if (logoDataUrl) {
        try {
          doc.addImage(logoDataUrl, "PNG", 14, 2.2, 8, 8);
          textX = 24;
        } catch {
          // Keep textX = 14 if logo add fails
        }
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...BRAND_RED_RGB);
      doc.text(schoolName.toUpperCase(), textX, 7.6);
      const nameWidth = doc.getTextWidth(schoolName.toUpperCase());

      doc.setFont("helvetica", "normal");
      doc.setTextColor(...MUTED_TEXT_RGB);
      doc.text(`  |  ${runningLabel}`, textX + nameWidth, 7.6);
      doc.text(periodLabel, pageWidth - 14, 7.6, { align: "right" });
    }

    doc.setDrawColor(...RULE_GRAY_RGB);
    doc.setLineWidth(0.25);
    doc.line(14, pageHeight - 11, pageWidth - 14, pageHeight - 11);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED_TEXT_RGB);
    doc.text(
      `Dicetak: ${printedAt}  |  Jejak Absen ${schoolName}`,
      14,
      pageHeight - 7
    );
    doc.text(
      `Halaman ${p} dari ${totalPages}`,
      pageWidth - 14,
      pageHeight - 7,
      { align: "right" }
    );
  }
  doc.setTextColor(...INK_TEXT_RGB);
}

const BASE_TABLE_DEFAULTS = {
  alternateRowStyles: { fillColor: ZEBRA_RGB },
  styles: {
    lineColor: TABLE_LINE_RGB,
    lineWidth: 0.2,
    textColor: INK_TEXT_RGB,
    valign: "middle" as const,
  },
  headStyles: {
    fillColor: BRAND_RED_RGB,
    textColor: 255,
    halign: "center" as const,
    fontStyle: "bold" as const,
    lineColor: BRAND_RED_DARK_RGB,
    lineWidth: 0.2,
  },
};

function styleTotalHookCell(cellStyles: Styles) {
  cellStyles.fillColor = BRAND_RED_TINT_RGB;
  cellStyles.textColor = BRAND_RED_DARK_RGB;
  cellStyles.fontStyle = "bold";
}

export interface BuildTeacherPdfInput {
  teacher: Pick<
    TeacherProfile,
    "name" | "email" | "school_name" | "role_type" | "email_prefix"
  >;
  teacherClass: Pick<
    TeacherClass,
    "class_name" | "grade_level" | "subject_name" | "context_type"
  >;
  month: number;
  year: number;
  students: StudentRecord[];
  logs: Array<
    AttendanceLog & {
      session_date: string;
    }
  >;
}

export function buildTeacherAttendancePdfBuffer(
  input: BuildTeacherPdfInput
): Buffer {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const monthName = MONTH_NAMES_ID[input.month - 1] ?? `Bulan-${input.month}`;
  const daysInMonth = new Date(input.year, input.month, 0).getDate();
  const classTitle = input.teacherClass.subject_name
    ? `${input.teacherClass.class_name} (${input.teacherClass.subject_name})`
    : input.teacherClass.class_name;
  const roleLabel = ROLE_LABEL[input.teacher.role_type] ?? input.teacher.role_type;
  const printedAt = formatPrintedAtWib();
  const periodLabel = `${monthName} ${input.year}`;

  const afterKopY = drawKopHeader(
    doc,
    input.teacher.school_name,
    "LAPORAN KEHADIRAN SISWA BULANAN",
    [
      `Guru: ${input.teacher.name} (@${input.teacher.email_prefix})  |  Peran: ${roleLabel}`,
      `Kelas / Sesi: ${classTitle}  |  Periode: ${periodLabel}`,
    ]
  );

  const sortedStudents = [...input.students].sort((a, b) =>
    a.full_name.localeCompare(b.full_name, "id")
  );

  const countsByStudent = new Map<
    string,
    { H: number; S: number; I: number; A: number }
  >();
  const statusByStudentDay = new Map<string, AttendanceStatus>();
  let totH = 0;
  let totS = 0;
  let totI = 0;
  let totA = 0;
  for (const log of input.logs) {
    const cur = countsByStudent.get(log.student_id) ?? {
      H: 0,
      S: 0,
      I: 0,
      A: 0,
    };
    const key: AttendanceStatus = log.status === "T" ? "H" : log.status;
    cur[key]++;
    countsByStudent.set(log.student_id, cur);
    if (key === "H") totH++;
    else if (key === "S") totS++;
    else if (key === "I") totI++;
    else if (key === "A") totA++;

    const dayNum = Number.parseInt(log.session_date.split("-")[2] ?? "0", 10);
    if (dayNum >= 1 && dayNum <= daysInMonth) {
      statusByStudentDay.set(`${log.student_id}:${dayNum}`, key);
    }
  }
  const totAll = totH + totS + totI + totA;
  const totPct = totAll > 0 ? `${Math.round((totH / totAll) * 100)}%` : "0%";

  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...INK_TEXT_RGB);
  doc.text("1. Rekap Kehadiran per Siswa", 14, afterKopY + 5);

  const recapRows = sortedStudents.map((stu, idx) => {
    const c = countsByStudent.get(stu.id) ?? { H: 0, S: 0, I: 0, A: 0 };
    const total = c.H + c.S + c.I + c.A;
    const pct = total > 0 ? `${Math.round((c.H / total) * 100)}%` : "0%";
    return [
      String(idx + 1),
      stu.nis,
      stu.full_name,
      `Kls ${stu.grade_level}`,
      String(c.H),
      String(c.S),
      String(c.I),
      String(c.A),
      pct,
    ];
  });
  const recapBody =
    recapRows.length > 0
      ? [
          ...recapRows,
          [
            "",
            "",
            "TOTAL",
            "",
            String(totH),
            String(totS),
            String(totI),
            String(totA),
            totPct,
          ],
        ]
      : [["-", "-", "Belum ada siswa terdaftar", "-", "0", "0", "0", "0", "0%"]];

  autoTable(doc, {
    ...BASE_TABLE_DEFAULTS,
    startY: afterKopY + 8,
    margin: { top: 18, left: 14, right: 14, bottom: 16 },
    head: [["No", "NIS", "Nama Siswa", "Tingkat", "H", "S", "I", "A", "% Hadir"]],
    body: recapBody,
    styles: {
      ...BASE_TABLE_DEFAULTS.styles,
      fontSize: 8,
      cellPadding: 2,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      1: { halign: "center", cellWidth: 26 },
      3: { halign: "center", cellWidth: 18 },
      4: { halign: "center", cellWidth: 14 },
      5: { halign: "center", cellWidth: 14 },
      6: { halign: "center", cellWidth: 14 },
      7: { halign: "center", cellWidth: 14 },
      8: { halign: "center", cellWidth: 22 },
    },
    didParseCell: (hookData) => {
      if (
        hookData.section === "body" &&
        recapRows.length > 0 &&
        hookData.row.index === recapBody.length - 1
      ) {
        styleTotalHookCell(hookData.cell.styles);
      }
    },
  });

  const afterRecapY = getLastTableY(doc, 60);
  if (afterRecapY > 140) doc.addPage();
  const matrixHeadingY = afterRecapY > 140 ? 20 : afterRecapY + 9;
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...INK_TEXT_RGB);
  doc.text(`2. Matriks Kehadiran Harian (${periodLabel})`, 14, matrixHeadingY);
  drawMatrixLegend(doc, doc.internal.pageSize.getWidth() - 14, matrixHeadingY);

  const matrixHeadRow1 = [
    { content: "SISWA", colSpan: 2, styles: { halign: "center" as const } },
    {
      content: `TANGGAL (${periodLabel.toUpperCase()})`,
      colSpan: daysInMonth,
      styles: { halign: "center" as const },
    },
    { content: "REKAP", colSpan: 4, styles: { halign: "center" as const } },
  ];
  const matrixHeadRow2 = [
    "No",
    "Nama Siswa",
    ...Array.from({ length: daysInMonth }, (_, i) => String(i + 1)),
    "H",
    "S",
    "I",
    "A",
  ];
  const matrixBody =
    sortedStudents.length > 0
      ? [
          ...sortedStudents.map((stu, idx) => {
            const c = countsByStudent.get(stu.id) ?? { H: 0, S: 0, I: 0, A: 0 };
            return [
              String(idx + 1),
              stu.full_name,
              ...Array.from(
                { length: daysInMonth },
                (_, i) => statusByStudentDay.get(`${stu.id}:${i + 1}`) ?? ""
              ),
              String(c.H),
              String(c.S),
              String(c.I),
              String(c.A),
            ];
          }),
          [
            "",
            "TOTAL",
            ...Array.from({ length: daysInMonth }, () => ""),
            String(totH),
            String(totS),
            String(totI),
            String(totA),
          ],
        ]
      : [
          [
            "-",
            "Belum ada siswa terdaftar",
            ...Array.from({ length: daysInMonth }, () => ""),
            "0",
            "0",
            "0",
            "0",
          ],
        ];

  autoTable(doc, {
    ...BASE_TABLE_DEFAULTS,
    startY: matrixHeadingY + 3,
    margin: { top: 18, left: 14, right: 14, bottom: 16 },
    head: [matrixHeadRow1, matrixHeadRow2],
    body: matrixBody,
    styles: {
      ...BASE_TABLE_DEFAULTS.styles,
      fontSize: 6.5,
      cellPadding: 1.1,
      halign: "center",
    },
    columnStyles: {
      0: { cellWidth: 7 },
      1: { halign: "left", cellWidth: 40 },
    },
    didParseCell: (hookData) => {
      if (hookData.section === "head" && hookData.row.index === 1) {
        hookData.cell.styles.fillColor = BRAND_RED_TINT_RGB;
        hookData.cell.styles.textColor = BRAND_RED_DARK_RGB;
        hookData.cell.styles.lineColor = [254, 202, 202];
      }
      if (hookData.section === "body") {
        if (
          sortedStudents.length > 0 &&
          hookData.row.index === matrixBody.length - 1
        ) {
          styleTotalHookCell(hookData.cell.styles);
          return;
        }
        if (
          hookData.column.index >= 2 &&
          hookData.column.index < 2 + daysInMonth
        ) {
          const val = String(hookData.cell.raw ?? "") as AttendanceStatus;
          const style = MATRIX_STATUS_RGB[val];
          if (style) {
            hookData.cell.styles.fillColor = style.fill;
            hookData.cell.styles.textColor = style.text;
            hookData.cell.styles.fontStyle = "bold";
          }
        }
      }
    },
  });

  const afterMatrixY = getLastTableY(doc, 90);
  if (afterMatrixY > 150) doc.addPage();
  const logHeadingY = afterMatrixY > 150 ? 20 : afterMatrixY + 9;
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...INK_TEXT_RGB);
  doc.text("3. Log Detail Scan Barcode & Input Manual", 14, logHeadingY);

  const studentById = new Map(input.students.map((s) => [s.id, s]));
  const sortedLogs = [...input.logs].sort((a, b) =>
    b.recorded_at.localeCompare(a.recorded_at)
  );

  const logRows = sortedLogs.map((log) => {
    const stu = studentById.get(log.student_id);
    return [
      log.session_date,
      `${formatTimeWib(log.recorded_at)} WIB`,
      stu?.nis ?? "-",
      stu?.full_name ?? "Siswa",
      STATUS_LABELS[log.status],
      log.input_method === "BARCODE_SCAN" ? "Scan Barcode" : "Input Manual",
      log.note || "-",
    ];
  });

  autoTable(doc, {
    ...BASE_TABLE_DEFAULTS,
    startY: logHeadingY + 3,
    margin: { top: 18, left: 14, right: 14, bottom: 16 },
    head: [["Tanggal", "Waktu", "NIS", "Nama Siswa", "Status", "Metode", "Keterangan"]],
    body:
      logRows.length > 0
        ? logRows
        : [["-", "-", "-", "Belum ada catatan kehadiran pada periode ini", "-", "-", "-"]],
    styles: {
      ...BASE_TABLE_DEFAULTS.styles,
      fontSize: 8,
      cellPadding: 2,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 24 },
      1: { halign: "center", cellWidth: 22 },
      2: { halign: "center", cellWidth: 24 },
      4: { halign: "center", cellWidth: 22 },
      5: { halign: "center", cellWidth: 26 },
    },
    didParseCell: (hookData) => {
      if (
        hookData.section === "body" &&
        logRows.length > 0 &&
        hookData.column.index === 4
      ) {
        const style = statusStyleFromLabel(String(hookData.cell.raw ?? ""));
        if (style) {
          hookData.cell.styles.fillColor = style.fill;
          hookData.cell.styles.textColor = style.text;
          hookData.cell.styles.fontStyle = "bold";
        }
      }
    },
  });

  const lastY = getLastTableY(doc, 100);
  appendPrincipalSignatures(doc, lastY, periodLabel);
  appendRunningChrome(
    doc,
    input.teacher.school_name,
    `Laporan Kehadiran (${classTitle})`,
    periodLabel,
    printedAt
  );

  return Buffer.from(doc.output("arraybuffer"));
}

export interface BuildSchoolPdfInput {
  schoolName: string;
  adminName: string;
  dateStr: string;
  teacherRows: Array<{
    name: string;
    username: string;
    roleLabel: string;
    classesLabel: string;
    totalStudents: number;
    hadir: number;
    sakit: number;
    izin: number;
    alpa: number;
    unrecorded: number;
  }>;
  classRows: Array<{
    className: string;
    gradeLevel: number;
    teachersLabel: string;
    studentCount: number;
  }>;
  detailLogs: Array<{
    date: string;
    timeWib: string;
    teacherName: string;
    className: string;
    nis: string;
    studentName: string;
    statusLabel: string;
    methodLabel: string;
    note: string;
  }>;
}

export function buildSchoolSummaryPdfBuffer(
  input: BuildSchoolPdfInput
): Buffer {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const printedAt = formatPrintedAtWib();
  const formattedDate = formatDateId(input.dateStr);

  const afterKopY = drawKopHeader(
    doc,
    input.schoolName,
    "LAPORAN ADMIN SEKOLAH",
    [
      `Tanggal Pantau: ${formattedDate}  |  Dicetak oleh Admin: ${input.adminName}`,
    ]
  );

  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...INK_TEXT_RGB);
  doc.text("1. Rekap Aktivitas Semua Guru (Wali Kelas & Guru Bidang)", 14, afterKopY + 5);

  const totSiswa = input.teacherRows.reduce((s, t) => s + t.totalStudents, 0);
  const totH = input.teacherRows.reduce((s, t) => s + t.hadir, 0);
  const totS = input.teacherRows.reduce((s, t) => s + t.sakit, 0);
  const totI = input.teacherRows.reduce((s, t) => s + t.izin, 0);
  const totA = input.teacherRows.reduce((s, t) => s + t.alpa, 0);
  const totBelum = input.teacherRows.reduce((s, t) => s + t.unrecorded, 0);

  const teacherBody =
    input.teacherRows.length > 0
      ? [
          ...input.teacherRows.map((t) => [
            t.name,
            `@${t.username}`,
            t.roleLabel,
            t.classesLabel || "-",
            String(t.totalStudents),
            String(t.hadir),
            String(t.sakit),
            String(t.izin),
            String(t.alpa),
            String(t.unrecorded),
          ]),
          [
            "TOTAL",
            "-",
            "-",
            "-",
            String(totSiswa),
            String(totH),
            String(totS),
            String(totI),
            String(totA),
            String(totBelum),
          ],
        ]
      : [["Belum ada guru terdaftar", "-", "-", "-", "0", "0", "0", "0", "0", "0"]];

  autoTable(doc, {
    ...BASE_TABLE_DEFAULTS,
    startY: afterKopY + 8,
    margin: { top: 18, left: 14, right: 14, bottom: 16 },
    head: [
      [
        "Nama Guru",
        "Username",
        "Peran",
        "Kelas / Bidang",
        "Siswa",
        "H",
        "S",
        "I",
        "A",
        "Belum",
      ],
    ],
    body: teacherBody,
    styles: {
      ...BASE_TABLE_DEFAULTS.styles,
      fontSize: 8,
      cellPadding: 2,
    },
    columnStyles: {
      1: { halign: "center" },
      2: { halign: "center" },
      4: { halign: "center", cellWidth: 15 },
      5: { halign: "center", cellWidth: 12 },
      6: { halign: "center", cellWidth: 12 },
      7: { halign: "center", cellWidth: 12 },
      8: { halign: "center", cellWidth: 12 },
      9: { halign: "center", cellWidth: 15 },
    },
    didParseCell: (hookData) => {
      if (
        hookData.section === "body" &&
        input.teacherRows.length > 0 &&
        hookData.row.index === teacherBody.length - 1
      ) {
        styleTotalHookCell(hookData.cell.styles);
      }
    },
  });

  const afterTeachersY = getLastTableY(doc, 55);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...INK_TEXT_RGB);
  doc.text("2. Daftar Semua Kelas & Pengampu", 14, afterTeachersY + 9);

  autoTable(doc, {
    ...BASE_TABLE_DEFAULTS,
    startY: afterTeachersY + 12,
    margin: { top: 18, left: 14, right: 14, bottom: 16 },
    head: [["Kelas", "Tingkat", "Jumlah Siswa", "Wali Kelas & Guru Bidang"]],
    body:
      input.classRows.length > 0
        ? input.classRows.map((c) => [
            c.className,
            `Kelas ${c.gradeLevel}`,
            String(c.studentCount),
            c.teachersLabel || "-",
          ])
        : [["-", "-", "0", "Belum ada kelas terdaftar"]],
    styles: {
      ...BASE_TABLE_DEFAULTS.styles,
      fontSize: 8,
      cellPadding: 2,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 28 },
      1: { halign: "center", cellWidth: 24 },
      2: { halign: "center", cellWidth: 28 },
    },
  });

  doc.addPage();
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...INK_TEXT_RGB);
  doc.text(
    `3. Log Detail Kehadiran Hasil Scan Barcode & Manual (${formattedDate})`,
    14,
    20
  );

  autoTable(doc, {
    ...BASE_TABLE_DEFAULTS,
    startY: 23,
    margin: { top: 18, left: 14, right: 14, bottom: 16 },
    head: [
      [
        "Tanggal",
        "Jam",
        "Guru Pencatat",
        "Kelas",
        "NIS",
        "Nama Siswa",
        "Status",
        "Metode",
        "Keterangan",
      ],
    ],
    body:
      input.detailLogs.length > 0
        ? input.detailLogs.map((l) => [
            l.date,
            l.timeWib,
            l.teacherName,
            l.className,
            l.nis,
            l.studentName,
            l.statusLabel,
            l.methodLabel,
            l.note || "-",
          ])
        : [["-", "-", "-", "-", "-", "Belum ada scan pada tanggal ini", "-", "-", "-"]],
    styles: {
      ...BASE_TABLE_DEFAULTS.styles,
      fontSize: 8,
      cellPadding: 2,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 22 },
      1: { halign: "center", cellWidth: 20 },
      3: { halign: "center", cellWidth: 18 },
      4: { halign: "center", cellWidth: 22 },
      6: { halign: "center", cellWidth: 20 },
      7: { halign: "center", cellWidth: 24 },
    },
    didParseCell: (hookData) => {
      if (
        hookData.section === "body" &&
        input.detailLogs.length > 0 &&
        hookData.column.index === 6
      ) {
        const style = statusStyleFromLabel(String(hookData.cell.raw ?? ""));
        if (style) {
          hookData.cell.styles.fillColor = style.fill;
          hookData.cell.styles.textColor = style.text;
          hookData.cell.styles.fontStyle = "bold";
        }
      }
    },
  });

  const lastY = getLastTableY(doc, 60);
  appendPrincipalSignatures(doc, lastY, formattedDate);
  appendRunningChrome(
    doc,
    input.schoolName,
    "Laporan Admin Sekolah",
    formattedDate,
    printedAt
  );

  return Buffer.from(doc.output("arraybuffer"));
}

const MAX_PDF_DETAIL_LOGS = 1000;

export function buildFullTeacherRecapPdfBuffer(
  input: BuildFullTeacherRecapInput
): Buffer {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const printedAt = formatPrintedAtWib();
  const periodLabel = `${formatDateId(input.startDate)} s.d. ${formatDateId(input.endDate)} (${input.dayCount} hari)`;
  const isSingle = input.mode === "TEACHER_FULL" && Boolean(input.focusTeacherName);
  const titleLine = isSingle
    ? `FULL REKAP GURU (${input.focusTeacherName!.toUpperCase()})`
    : "FULL REKAP SEMUA GURU";
  const metaLines = isSingle
    ? [
        `Guru: ${input.focusTeacherName} (@${input.focusTeacherUsername ?? "-"})  |  Peran: ${input.focusTeacherRole ?? "-"}`,
        `Periode: ${periodLabel}  |  Dicetak oleh Admin: ${input.adminName}`,
      ]
    : [`Periode: ${periodLabel}  |  Dicetak oleh Admin: ${input.adminName}`];

  const afterKopY = drawKopHeader(doc, input.schoolName, titleLine, metaLines);

  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...INK_TEXT_RGB);
  doc.text("1. Ringkasan Aktivitas Guru", 14, afterKopY + 5);

  const totalTeachersLogs = input.teacherSummaries.reduce(
    (sum, t) => sum + t.totalLogs,
    0
  );
  const totalTeachersHadir = input.teacherSummaries.reduce(
    (sum, t) => sum + t.hadir,
    0
  );
  const totalTeachersSakit = input.teacherSummaries.reduce(
    (sum, t) => sum + t.sakit,
    0
  );
  const totalTeachersIzin = input.teacherSummaries.reduce(
    (sum, t) => sum + t.izin,
    0
  );
  const totalTeachersAlpa = input.teacherSummaries.reduce(
    (sum, t) => sum + t.alpa,
    0
  );
  const totalTeachersScan = input.teacherSummaries.reduce(
    (sum, t) => sum + t.scanCount,
    0
  );
  const totalTeachersManual = input.teacherSummaries.reduce(
    (sum, t) => sum + t.manualCount,
    0
  );
  const totalTeachersClasses = input.teacherSummaries.reduce(
    (sum, t) => sum + t.classCount,
    0
  );
  const totalTeachersPct =
    totalTeachersLogs > 0
      ? `${Math.round((totalTeachersHadir / totalTeachersLogs) * 100)}%`
      : "0%";

  const s1Body =
    input.teacherSummaries.length > 0
      ? [
          ...input.teacherSummaries.map((t) => [
            t.name,
            `@${t.username}`,
            t.roleLabel,
            String(t.classCount),
            t.classesLabel,
            String(t.activeDays),
            String(t.totalLogs),
            String(t.hadir),
            String(t.sakit),
            String(t.izin),
            String(t.alpa),
            `${t.scanCount}/${t.manualCount}`,
            `${t.presentRate}%`,
          ]),
          [
            "TOTAL",
            "-",
            "-",
            String(totalTeachersClasses),
            "-",
            "-",
            String(totalTeachersLogs),
            String(totalTeachersHadir),
            String(totalTeachersSakit),
            String(totalTeachersIzin),
            String(totalTeachersAlpa),
            `${totalTeachersScan}/${totalTeachersManual}`,
            totalTeachersPct,
          ],
        ]
      : [
          [
            "Belum ada guru terdaftar",
            "-",
            "-",
            "0",
            "-",
            "0",
            "0",
            "0",
            "0",
            "0",
            "0",
            "0/0",
            "0%",
          ],
        ];

  autoTable(doc, {
    ...BASE_TABLE_DEFAULTS,
    startY: afterKopY + 8,
    margin: { top: 18, left: 14, right: 14, bottom: 16 },
    head: [
      [
        "Nama Guru",
        "Username",
        "Peran",
        "Kls",
        "Kelas / Bidang",
        "Hari",
        "Log",
        "H",
        "S",
        "I",
        "A",
        "Scan/Man",
        "% H",
      ],
    ],
    body: s1Body,
    styles: {
      ...BASE_TABLE_DEFAULTS.styles,
      fontSize: 7.5,
      cellPadding: 1.8,
    },
    columnStyles: {
      1: { halign: "center", cellWidth: 20 },
      2: { halign: "center", cellWidth: 26 },
      3: { halign: "center", cellWidth: 10 },
      5: { halign: "center", cellWidth: 11 },
      6: { halign: "center", cellWidth: 12 },
      7: { halign: "center", cellWidth: 10 },
      8: { halign: "center", cellWidth: 10 },
      9: { halign: "center", cellWidth: 10 },
      10: { halign: "center", cellWidth: 10 },
      11: { halign: "center", cellWidth: 18 },
      12: { halign: "center", cellWidth: 12 },
    },
    didParseCell: (hookData) => {
      if (
        hookData.section === "body" &&
        input.teacherSummaries.length > 0 &&
        hookData.row.index === s1Body.length - 1
      ) {
        styleTotalHookCell(hookData.cell.styles);
      }
    },
  });

  const afterS1Y = getLastTableY(doc, 60);
  if (afterS1Y > 150) doc.addPage();
  const s2HeadingY = afterS1Y > 150 ? 20 : afterS1Y + 9;
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...INK_TEXT_RGB);
  doc.text("2. Rekap per Kelas & Bidang (Wali & Guru Bidang)", 14, s2HeadingY);

  const cTotSiswa = input.classRows.reduce((s, c) => s + c.activeStudentCount, 0);
  const cTotLog = input.classRows.reduce((s, c) => s + c.totalLogs, 0);
  const cTotH = input.classRows.reduce((s, c) => s + c.hadir, 0);
  const cTotS = input.classRows.reduce((s, c) => s + c.sakit, 0);
  const cTotI = input.classRows.reduce((s, c) => s + c.izin, 0);
  const cTotA = input.classRows.reduce((s, c) => s + c.alpa, 0);
  const cTotScan = input.classRows.reduce((s, c) => s + c.scanCount, 0);
  const cTotMan = input.classRows.reduce((s, c) => s + c.manualCount, 0);
  const cTotPct = cTotLog > 0 ? `${Math.round((cTotH / cTotLog) * 100)}%` : "0%";

  const s2Body =
    input.classRows.length > 0
      ? [
          ...input.classRows.map((c) => [
            c.teacherName,
            c.contextLabel,
            c.classLabel,
            String(c.activeStudentCount),
            String(c.activeDays),
            String(c.totalLogs),
            String(c.hadir),
            String(c.sakit),
            String(c.izin),
            String(c.alpa),
            `${c.scanCount}/${c.manualCount}`,
            `${c.presentRate}%`,
          ]),
          [
            "TOTAL",
            "-",
            "-",
            String(cTotSiswa),
            "-",
            String(cTotLog),
            String(cTotH),
            String(cTotS),
            String(cTotI),
            String(cTotA),
            `${cTotScan}/${cTotMan}`,
            cTotPct,
          ],
        ]
      : [
          [
            "-",
            "-",
            "Belum ada kelas atau penugasan guru",
            "0",
            "0",
            "0",
            "0",
            "0",
            "0",
            "0",
            "0/0",
            "0%",
          ],
        ];

  autoTable(doc, {
    ...BASE_TABLE_DEFAULTS,
    startY: s2HeadingY + 3,
    margin: { top: 18, left: 14, right: 14, bottom: 16 },
    head: [
      [
        "Guru",
        "Tipe Sesi",
        "Kelas / Bidang",
        "Siswa",
        "Hari",
        "Log",
        "H",
        "S",
        "I",
        "A",
        "Scan/Man",
        "% H",
      ],
    ],
    body: s2Body,
    styles: {
      ...BASE_TABLE_DEFAULTS.styles,
      fontSize: 7.5,
      cellPadding: 1.8,
    },
    columnStyles: {
      1: { halign: "center", cellWidth: 22 },
      3: { halign: "center", cellWidth: 13 },
      4: { halign: "center", cellWidth: 11 },
      5: { halign: "center", cellWidth: 12 },
      6: { halign: "center", cellWidth: 10 },
      7: { halign: "center", cellWidth: 10 },
      8: { halign: "center", cellWidth: 10 },
      9: { halign: "center", cellWidth: 10 },
      10: { halign: "center", cellWidth: 18 },
      11: { halign: "center", cellWidth: 12 },
    },
    didParseCell: (hookData) => {
      if (
        hookData.section === "body" &&
        input.classRows.length > 0 &&
        hookData.row.index === s2Body.length - 1
      ) {
        styleTotalHookCell(hookData.cell.styles);
      }
    },
  });

  doc.addPage();
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...INK_TEXT_RGB);
  doc.text("3. Rekap Kehadiran per Siswa", 14, 20);

  const stTotH = input.studentRows.reduce((s, st) => s + st.hadir, 0);
  const stTotS = input.studentRows.reduce((s, st) => s + st.sakit, 0);
  const stTotI = input.studentRows.reduce((s, st) => s + st.izin, 0);
  const stTotA = input.studentRows.reduce((s, st) => s + st.alpa, 0);
  const stTotLog = input.studentRows.reduce((s, st) => s + st.totalLogs, 0);
  const stTotPct = stTotLog > 0 ? `${Math.round((stTotH / stTotLog) * 100)}%` : "0%";

  const s3Body =
    input.studentRows.length > 0
      ? [
          ...input.studentRows.map((st) => [
            st.teacherName,
            st.contextLabel,
            st.classLabel,
            st.nis,
            st.studentName,
            String(st.hadir),
            String(st.sakit),
            String(st.izin),
            String(st.alpa),
            String(st.totalLogs),
            `${st.presentRate}%`,
          ]),
          [
            "TOTAL",
            "-",
            "-",
            "-",
            "-",
            String(stTotH),
            String(stTotS),
            String(stTotI),
            String(stTotA),
            String(stTotLog),
            stTotPct,
          ],
        ]
      : [
          [
            "-",
            "-",
            "-",
            "-",
            "Belum ada data siswa pada kelas yang diampu",
            "0",
            "0",
            "0",
            "0",
            "0",
            "0%",
          ],
        ];

  autoTable(doc, {
    ...BASE_TABLE_DEFAULTS,
    startY: 23,
    margin: { top: 18, left: 14, right: 14, bottom: 16 },
    head: [
      [
        "Guru",
        "Tipe Sesi",
        "Kelas / Bidang",
        "NIS",
        "Nama Siswa",
        "H",
        "S",
        "I",
        "A",
        "Total",
        "% H",
      ],
    ],
    body: s3Body,
    styles: {
      ...BASE_TABLE_DEFAULTS.styles,
      fontSize: 7.5,
      cellPadding: 1.7,
    },
    columnStyles: {
      1: { halign: "center", cellWidth: 20 },
      3: { halign: "center", cellWidth: 22 },
      5: { halign: "center", cellWidth: 11 },
      6: { halign: "center", cellWidth: 11 },
      7: { halign: "center", cellWidth: 11 },
      8: { halign: "center", cellWidth: 11 },
      9: { halign: "center", cellWidth: 13 },
      10: { halign: "center", cellWidth: 13 },
    },
    didParseCell: (hookData) => {
      if (
        hookData.section === "body" &&
        input.studentRows.length > 0 &&
        hookData.row.index === s3Body.length - 1
      ) {
        styleTotalHookCell(hookData.cell.styles);
      }
    },
  });

  doc.addPage();
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...INK_TEXT_RGB);
  doc.text("4. Log Detail Scan Barcode & Input Manual", 14, 20);

  const visibleLogs = input.detailLogs.slice(0, MAX_PDF_DETAIL_LOGS);
  const omittedCount = Math.max(0, input.detailLogs.length - visibleLogs.length);
  const logBody =
    visibleLogs.length > 0
      ? visibleLogs.map((l) => [
          l.date,
          l.timeWib,
          l.teacherName,
          l.classLabel,
          l.nis,
          l.studentName,
          l.statusLabel,
          l.methodLabel,
          l.note || "-",
        ])
      : [
          [
            "-",
            "-",
            "-",
            "-",
            "-",
            "Belum ada log absensi pada rentang tanggal ini",
            "-",
            "-",
            "-",
          ],
        ];

  if (omittedCount > 0) {
    logBody.push([
      "-",
      "-",
      "-",
      "-",
      "-",
      `+${omittedCount} log lainnya tersedia lengkap di file Excel (.xlsx)`,
      "-",
      "-",
      "-",
    ]);
  }

  autoTable(doc, {
    ...BASE_TABLE_DEFAULTS,
    startY: 23,
    margin: { top: 18, left: 14, right: 14, bottom: 16 },
    head: [
      [
        "Tanggal",
        "Jam",
        "Guru Pencatat",
        "Kelas / Bidang",
        "NIS",
        "Nama Siswa",
        "Status",
        "Metode",
        "Keterangan",
      ],
    ],
    body: logBody,
    styles: {
      ...BASE_TABLE_DEFAULTS.styles,
      fontSize: 7.3,
      cellPadding: 1.6,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 21 },
      1: { halign: "center", cellWidth: 18 },
      4: { halign: "center", cellWidth: 20 },
      6: { halign: "center", cellWidth: 16 },
      7: { halign: "center", cellWidth: 22 },
    },
    didParseCell: (hookData) => {
      if (
        hookData.section === "body" &&
        visibleLogs.length > 0 &&
        hookData.row.index < visibleLogs.length &&
        hookData.column.index === 6
      ) {
        const style = statusStyleFromLabel(String(hookData.cell.raw ?? ""));
        if (style) {
          hookData.cell.styles.fillColor = style.fill;
          hookData.cell.styles.textColor = style.text;
          hookData.cell.styles.fontStyle = "bold";
        }
      }
    },
  });

  const lastY = getLastTableY(doc, 60);
  appendPrincipalSignatures(doc, lastY, formatDateId(input.endDate));
  appendRunningChrome(doc, input.schoolName, titleLine, periodLabel, printedAt);

  return Buffer.from(doc.output("arraybuffer"));
}
