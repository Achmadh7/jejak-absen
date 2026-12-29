import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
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

const BRAND_BLUE_RGB: [number, number, number] = [30, 84, 199];
const RULE_GRAY_RGB: [number, number, number] = [203, 213, 225];
const MUTED_TEXT_RGB: [number, number, number] = [100, 116, 139];

const MATRIX_STATUS_RGB: Record<
  AttendanceStatus,
  { fill: [number, number, number]; text: [number, number, number] }
> = {
  H: { fill: [220, 252, 231], text: [22, 101, 52] },
  T: { fill: [254, 243, 199], text: [146, 64, 14] },
  S: { fill: [219, 234, 254], text: [30, 64, 175] },
  I: { fill: [204, 251, 241], text: [17, 94, 89] },
  A: { fill: [254, 226, 226], text: [153, 27, 27] },
};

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

function drawHeaderRule(doc: jsPDF, y: number, margin = 14) {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setDrawColor(...BRAND_BLUE_RGB);
  doc.setLineWidth(0.6);
  doc.line(margin, y, pageWidth - margin, y);
  doc.setLineWidth(0.2);
}

function appendPrincipalSignatures(
  doc: jsPDF,
  afterY: number,
  dateLabel: string
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const blockHeight = 42;
  let y = afterY + 12;

  if (y + blockHeight > pageHeight - 16) {
    doc.addPage();
    y = 22;
  }

  const leftCenterX = 56;
  const rightCenterX = pageWidth - 56;

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);

  doc.text("Mengetahui,", leftCenterX, y, { align: "center" });
  doc.text(dateLabel, rightCenterX, y, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.text("Kepala Sekolah", leftCenterX, y + 5.5, { align: "center" });
  doc.text("Wakil Kepala Sekolah", rightCenterX, y + 5.5, { align: "center" });

  const lineY = y + 27;
  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.3);
  doc.line(leftCenterX - 32, lineY, leftCenterX + 32, lineY);
  doc.line(rightCenterX - 32, lineY, rightCenterX + 32, lineY);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...MUTED_TEXT_RGB);
  doc.text("NIP. ........................................", leftCenterX, lineY + 4.5, {
    align: "center",
  });
  doc.text("NIP. ........................................", rightCenterX, lineY + 4.5, {
    align: "center",
  });
  doc.setTextColor(15, 23, 42);
}

function appendPageFooters(doc: jsPDF, printedAt: string) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...RULE_GRAY_RGB);
    doc.setLineWidth(0.25);
    doc.line(14, pageHeight - 11, pageWidth - 14, pageHeight - 11);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED_TEXT_RGB);
    doc.text(`Dicetak: ${printedAt}  |  Jejak Absen`, 14, pageHeight - 7);
    doc.text(
      `Halaman ${p} dari ${totalPages}`,
      pageWidth - 14,
      pageHeight - 7,
      { align: "right" }
    );
  }
  doc.setTextColor(15, 23, 42);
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

  doc.setTextColor(...BRAND_BLUE_RGB);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(`JEJAK ABSEN - ${input.teacher.school_name.toUpperCase()}`, 14, 14);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Laporan Kehadiran Siswa Bulanan  |  Periode: ${monthName} ${input.year}`,
    14,
    20
  );
  doc.text(
    `Guru: ${input.teacher.name} (@${input.teacher.email_prefix})  |  Peran: ${roleLabel}  |  Kelas / Sesi: ${classTitle}`,
    14,
    25
  );
  drawHeaderRule(doc, 28, 14);

  const sortedStudents = [...input.students].sort((a, b) =>
    a.full_name.localeCompare(b.full_name, "id")
  );

  const countsByStudent = new Map<
    string,
    { H: number; S: number; I: number; A: number }
  >();
  const statusByStudentDay = new Map<string, AttendanceStatus>();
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

    const dayNum = Number.parseInt(log.session_date.split("-")[2] ?? "0", 10);
    if (dayNum >= 1 && dayNum <= daysInMonth) {
      statusByStudentDay.set(`${log.student_id}:${dayNum}`, key);
    }
  }

  // Rekap kehadiran per siswa
  doc.setFontSize(10.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text("1. Rekap Kehadiran per Siswa", 14, 35);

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

  autoTable(doc, {
    startY: 38,
    margin: { left: 14, right: 14, bottom: 16 },
    head: [["No", "NIS", "Nama Siswa", "Tingkat", "H", "S", "I", "A", "% Hadir"]],
    body:
      recapRows.length > 0
        ? recapRows
        : [["-", "-", "Belum ada siswa terdaftar", "-", "0", "0", "0", "0", "0%"]],
    styles: { fontSize: 8, cellPadding: 2, valign: "middle" },
    headStyles: { fillColor: BRAND_BLUE_RGB, textColor: 255, halign: "center" },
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
  });

  // Matriks kehadiran harian (1..daysInMonth)
  const afterRecapY = getLastTableY(doc, 60);
  if (afterRecapY > 140) {
    doc.addPage();
  }
  const matrixHeadingY = afterRecapY > 140 ? 18 : afterRecapY + 9;
  doc.setFontSize(10.5);
  doc.setFont("helvetica", "bold");
  doc.text(
    `2. Matriks Kehadiran Harian (${monthName} ${input.year})`,
    14,
    matrixHeadingY
  );

  const matrixHead = [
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
      ? sortedStudents.map((stu, idx) => {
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
        })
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
    startY: matrixHeadingY + 3,
    margin: { left: 10, right: 10, bottom: 16 },
    head: [matrixHead],
    body: matrixBody,
    styles: {
      fontSize: 6.5,
      cellPadding: 1.1,
      halign: "center",
      valign: "middle",
    },
    headStyles: { fillColor: BRAND_BLUE_RGB, textColor: 255, halign: "center" },
    columnStyles: {
      0: { cellWidth: 7 },
      1: { halign: "left", cellWidth: 42 },
    },
    didParseCell: (hookData) => {
      if (
        hookData.section === "body" &&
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
    },
  });

  // Log detail scan barcode dan input manual
  const afterMatrixY = getLastTableY(doc, 90);
  if (afterMatrixY > 150) {
    doc.addPage();
  }
  const logHeadingY = afterMatrixY > 150 ? 18 : afterMatrixY + 9;
  doc.setFontSize(10.5);
  doc.setFont("helvetica", "bold");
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
    startY: logHeadingY + 3,
    margin: { left: 14, right: 14, bottom: 16 },
    head: [["Tanggal", "Waktu", "NIS", "Nama Siswa", "Status", "Metode", "Keterangan"]],
    body:
      logRows.length > 0
        ? logRows
        : [["-", "-", "-", "Belum ada catatan kehadiran pada periode ini", "-", "-", "-"]],
    styles: { fontSize: 8, cellPadding: 2, valign: "middle" },
    headStyles: { fillColor: BRAND_BLUE_RGB, textColor: 255, halign: "center" },
    columnStyles: {
      0: { halign: "center", cellWidth: 24 },
      1: { halign: "center", cellWidth: 22 },
      2: { halign: "center", cellWidth: 24 },
      4: { halign: "center", cellWidth: 22 },
      5: { halign: "center", cellWidth: 26 },
    },
  });

  const lastY = getLastTableY(doc, 100);
  appendPrincipalSignatures(doc, lastY, `${monthName} ${input.year}`);
  appendPageFooters(doc, printedAt);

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

  doc.setTextColor(...BRAND_BLUE_RGB);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(
    `JEJAK ABSEN - LAPORAN ADMIN SEKOLAH (${input.schoolName.toUpperCase()})`,
    14,
    14
  );

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Tanggal Pantau: ${formattedDate}  |  Dicetak oleh Admin: ${input.adminName}`,
    14,
    20
  );
  drawHeaderRule(doc, 23, 14);

  doc.setFontSize(10.5);
  doc.setFont("helvetica", "bold");
  doc.text("1. Rekap Aktivitas Semua Guru (Wali Kelas & Guru Bidang)", 14, 30);

  autoTable(doc, {
    startY: 33,
    margin: { left: 14, right: 14, bottom: 16 },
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
    body:
      input.teacherRows.length > 0
        ? input.teacherRows.map((t) => [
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
          ])
        : [["Belum ada guru terdaftar", "-", "-", "-", "0", "0", "0", "0", "0", "0"]],
    styles: { fontSize: 8, cellPadding: 2, valign: "middle" },
    headStyles: { fillColor: BRAND_BLUE_RGB, textColor: 255, halign: "center" },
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
  });

  const afterTeachersY = getLastTableY(doc, 55);

  doc.setFontSize(10.5);
  doc.setFont("helvetica", "bold");
  doc.text("2. Daftar Semua Kelas & Pengampu", 14, afterTeachersY + 9);

  autoTable(doc, {
    startY: afterTeachersY + 12,
    margin: { left: 14, right: 14, bottom: 16 },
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
    styles: { fontSize: 8, cellPadding: 2, valign: "middle" },
    headStyles: { fillColor: BRAND_BLUE_RGB, textColor: 255, halign: "center" },
    columnStyles: {
      0: { halign: "center", cellWidth: 28 },
      1: { halign: "center", cellWidth: 24 },
      2: { halign: "center", cellWidth: 28 },
    },
  });

  doc.addPage();
  doc.setFontSize(10.5);
  doc.setFont("helvetica", "bold");
  doc.text(
    `3. Log Detail Kehadiran Hasil Scan Barcode & Manual (${formattedDate})`,
    14,
    16
  );

  autoTable(doc, {
    startY: 20,
    margin: { left: 14, right: 14, bottom: 16 },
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
    styles: { fontSize: 8, cellPadding: 2, valign: "middle" },
    headStyles: { fillColor: BRAND_BLUE_RGB, textColor: 255, halign: "center" },
    columnStyles: {
      0: { halign: "center", cellWidth: 22 },
      1: { halign: "center", cellWidth: 20 },
      3: { halign: "center", cellWidth: 18 },
      4: { halign: "center", cellWidth: 22 },
      6: { halign: "center", cellWidth: 20 },
      7: { halign: "center", cellWidth: 24 },
    },
  });

  const lastY = getLastTableY(doc, 60);
  appendPrincipalSignatures(doc, lastY, formattedDate);
  appendPageFooters(doc, printedAt);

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
    ? `JEJAK ABSEN - FULL REKAP GURU (${input.focusTeacherName!.toUpperCase()})`
    : `JEJAK ABSEN - FULL REKAP SEMUA GURU (${input.schoolName.toUpperCase()})`;

  doc.setTextColor(...BRAND_BLUE_RGB);
  doc.setFontSize(13.5);
  doc.setFont("helvetica", "bold");
  doc.text(titleLine, 14, 14);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  let ruleY = 23;
  if (isSingle) {
    doc.text(
      `Sekolah: ${input.schoolName}  |  Guru: ${input.focusTeacherName} (@${input.focusTeacherUsername ?? "-"})  |  Peran: ${input.focusTeacherRole ?? "-"}`,
      14,
      20
    );
    doc.text(
      `Periode: ${periodLabel}  |  Dicetak oleh Admin: ${input.adminName}`,
      14,
      25
    );
    ruleY = 28;
  } else {
    doc.text(
      `Periode: ${periodLabel}  |  Dicetak oleh Admin: ${input.adminName}`,
      14,
      20
    );
  }
  drawHeaderRule(doc, ruleY, 14);

  // 1. Ringkasan Guru
  doc.setFontSize(10.5);
  doc.setFont("helvetica", "bold");
  doc.text("1. Ringkasan Aktivitas Guru", 14, ruleY + 7);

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
    startY: ruleY + 10,
    margin: { left: 14, right: 14, bottom: 16 },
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
    styles: { fontSize: 7.5, cellPadding: 1.8, valign: "middle" },
    headStyles: { fillColor: BRAND_BLUE_RGB, textColor: 255, halign: "center" },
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
        hookData.cell.styles.fillColor = [234, 241, 255];
        hookData.cell.styles.textColor = BRAND_BLUE_RGB;
        hookData.cell.styles.fontStyle = "bold";
      }
    },
  });

  // 2. Rekap per Kelas & Bidang
  const afterS1Y = getLastTableY(doc, 60);
  if (afterS1Y > 150) doc.addPage();
  const s2HeadingY = afterS1Y > 150 ? 16 : afterS1Y + 9;
  doc.setFontSize(10.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text("2. Rekap per Kelas & Bidang (Wali & Guru Bidang)", 14, s2HeadingY);

  autoTable(doc, {
    startY: s2HeadingY + 3,
    margin: { left: 14, right: 14, bottom: 16 },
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
    body:
      input.classRows.length > 0
        ? input.classRows.map((c) => [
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
          ])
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
          ],
    styles: { fontSize: 7.5, cellPadding: 1.8, valign: "middle" },
    headStyles: { fillColor: BRAND_BLUE_RGB, textColor: 255, halign: "center" },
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
  });

  // 3. Rekap per Siswa
  doc.addPage();
  doc.setFontSize(10.5);
  doc.setFont("helvetica", "bold");
  doc.text("3. Rekap Kehadiran per Siswa", 14, 16);

  autoTable(doc, {
    startY: 19,
    margin: { left: 14, right: 14, bottom: 16 },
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
    body:
      input.studentRows.length > 0
        ? input.studentRows.map((st) => [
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
          ])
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
          ],
    styles: { fontSize: 7.5, cellPadding: 1.7, valign: "middle" },
    headStyles: { fillColor: BRAND_BLUE_RGB, textColor: 255, halign: "center" },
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
  });

  // 4. Log Detail Absensi
  doc.addPage();
  doc.setFontSize(10.5);
  doc.setFont("helvetica", "bold");
  doc.text("4. Log Detail Scan Barcode & Input Manual", 14, 16);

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
    startY: 19,
    margin: { left: 14, right: 14, bottom: 16 },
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
    styles: { fontSize: 7.3, cellPadding: 1.6, valign: "middle" },
    headStyles: { fillColor: BRAND_BLUE_RGB, textColor: 255, halign: "center" },
    columnStyles: {
      0: { halign: "center", cellWidth: 21 },
      1: { halign: "center", cellWidth: 18 },
      4: { halign: "center", cellWidth: 20 },
      6: { halign: "center", cellWidth: 16 },
      7: { halign: "center", cellWidth: 22 },
    },
  });

  const lastY = getLastTableY(doc, 60);
  appendPrincipalSignatures(doc, lastY, formatDateId(input.endDate));
  appendPageFooters(doc, printedAt);

  return Buffer.from(doc.output("arraybuffer"));
}
