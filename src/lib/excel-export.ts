import ExcelJS from "exceljs";
import { STATUS_LABELS } from "@/lib/attendance-rules";
import type {
  AttendanceLog,
  AttendanceStatus,
  StudentRecord,
  TeacherClass,
  TeacherProfile,
} from "@/lib/types";

export interface BuildExcelInput {
  teacher: Pick<TeacherProfile, "name" | "email" | "school_name" | "role_type">;
  teacherClass: Pick<
    TeacherClass,
    "class_name" | "grade_level" | "subject_name" | "context_type"
  >;
  month: number; // 1..12
  year: number;
  students: StudentRecord[];
  logs: Array<
    AttendanceLog & {
      session_date: string; // YYYY-MM-DD
    }
  >;
}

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

const STATUS_STYLE: Record<
  AttendanceStatus,
  { fillArgb: string; fontArgb: string }
> = {
  H: { fillArgb: "FFDCFCE7", fontArgb: "FF166534" },
  T: { fillArgb: "FFFEF3C7", fontArgb: "FF92400E" },
  S: { fillArgb: "FFDBEAFE", fontArgb: "FF1E40AF" },
  I: { fillArgb: "FFCCFBF1", fontArgb: "FF115E59" },
  A: { fillArgb: "FFFEE2E2", fontArgb: "FF991B1B" },
};

function columnIndexToLetter(index1Based: number): string {
  let num = index1Based;
  let letters = "";
  while (num > 0) {
    const mod = (num - 1) % 26;
    letters = String.fromCharCode(65 + mod) + letters;
    num = Math.floor((num - mod) / 26);
  }
  return letters;
}

export async function buildAttendanceWorkbookBuffer(
  input: BuildExcelInput
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = input.teacher.name;
  workbook.created = new Date();

  const monthName = MONTH_NAMES_ID[input.month - 1] ?? `Bulan-${input.month}`;
  const daysInMonth = new Date(input.year, input.month, 0).getDate();
  const classTitle = input.teacherClass.subject_name
    ? `${input.teacherClass.class_name} - ${input.teacherClass.subject_name}`
    : input.teacherClass.class_name;

  // Map logs by student_id + day of month
  const statusByStudentDay = new Map<string, AttendanceStatus>();
  for (const log of input.logs) {
    const dayNum = Number.parseInt(log.session_date.split("-")[2] ?? "0", 10);
    if (dayNum >= 1 && dayNum <= daysInMonth) {
      const normalizedStatus: AttendanceStatus =
        log.status === "T" ? "H" : log.status;
      statusByStudentDay.set(`${log.student_id}:${dayNum}`, normalizedStatus);
    }
  }

  const sortedStudents = [...input.students].sort((a, b) =>
    a.full_name.localeCompare(b.full_name, "id")
  );

  // =========================================================================
  // Sheet 1: Rekap Bulanan
  // =========================================================================
  const sheet1 = workbook.addWorksheet("Rekap Bulanan", {
    views: [{ state: "frozen", xSplit: 3, ySplit: 6 }],
  });

  sheet1.getCell("A1").value = `${input.teacher.school_name} - Rekap Absensi Bulanan`;
  sheet1.getCell("A1").font = { bold: true, size: 14, color: { argb: "FF0D6E6E" } };
  sheet1.getCell("A2").value = `Guru: ${input.teacher.name} (${input.teacher.email})`;
  sheet1.getCell("A3").value = `Kelas / Sesi: ${classTitle} | Periode: ${monthName} ${input.year}`;
  sheet1.getCell("A4").value = "Kode: H = Hadir, S = Sakit, I = Izin, A = Alpa";
  sheet1.getCell("A4").font = { italic: true, size: 10, color: { argb: "FF525252" } };

  const headerRowIndex = 6;
  const headerValues: (string | number)[] = ["No", "NIS", "Nama Siswa"];
  for (let d = 1; d <= daysInMonth; d++) {
    headerValues.push(d);
  }
  headerValues.push("H", "S", "I", "A", "Persen Hadir");

  const headerRow = sheet1.getRow(headerRowIndex);
  headerRow.values = headerValues;
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0D6E6E" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = {
      top: { style: "thin", color: { argb: "FFD1D5DB" } },
      bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
      left: { style: "thin", color: { argb: "FFD1D5DB" } },
      right: { style: "thin", color: { argb: "FFD1D5DB" } },
    };
  });

  sheet1.getColumn(1).width = 5;
  sheet1.getColumn(2).width = 14;
  sheet1.getColumn(3).width = 28;
  for (let d = 1; d <= daysInMonth; d++) {
    sheet1.getColumn(3 + d).width = 4.2;
  }
  const summaryStartCol = 4 + daysInMonth;
  for (let k = 0; k < 4; k++) {
    sheet1.getColumn(summaryStartCol + k).width = 5.5;
  }
  sheet1.getColumn(summaryStartCol + 4).width = 13;

  const firstDayLetter = columnIndexToLetter(4);
  const lastDayLetter = columnIndexToLetter(3 + daysInMonth);

  sortedStudents.forEach((student, idx) => {
    const rowNum = headerRowIndex + 1 + idx;
    const row = sheet1.getRow(rowNum);
    row.getCell(1).value = idx + 1;
    row.getCell(2).value = student.nis;
    row.getCell(3).value = student.full_name;
    row.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
    row.getCell(2).alignment = { horizontal: "center", vertical: "middle" };
    row.getCell(3).alignment = { horizontal: "left", vertical: "middle" };

    for (let d = 1; d <= daysInMonth; d++) {
      const st = statusByStudentDay.get(`${student.id}:${d}`);
      const cell = row.getCell(3 + d);
      cell.value = st ?? "";
      cell.alignment = { horizontal: "center", vertical: "middle" };
      if (st) {
        const style = STATUS_STYLE[st];
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: style.fillArgb },
        };
        cell.font = { bold: true, size: 10, color: { argb: style.fontArgb } };
      }
    }

    const dayRange = `${firstDayLetter}${rowNum}:${lastDayLetter}${rowNum}`;
    const statuses: AttendanceStatus[] = ["H", "S", "I", "A"];
    statuses.forEach((code, sIdx) => {
      const sCell = row.getCell(summaryStartCol + sIdx);
      sCell.value = { formula: `COUNTIF(${dayRange},"${code}")` };
      sCell.alignment = { horizontal: "center", vertical: "middle" };
      sCell.font = { bold: true, size: 10 };
    });

    const hCol = columnIndexToLetter(summaryStartCol);
    const sCol = columnIndexToLetter(summaryStartCol + 1);
    const iCol = columnIndexToLetter(summaryStartCol + 2);
    const aCol = columnIndexToLetter(summaryStartCol + 3);
    const pctCell = row.getCell(summaryStartCol + 4);
    pctCell.value = {
      formula: `IF((${hCol}${rowNum}+${sCol}${rowNum}+${iCol}${rowNum}+${aCol}${rowNum})=0,0,${hCol}${rowNum}/(${hCol}${rowNum}+${sCol}${rowNum}+${iCol}${rowNum}+${aCol}${rowNum}))`,
    };
    pctCell.numFmt = "0%";
    pctCell.alignment = { horizontal: "center", vertical: "middle" };

    row.eachCell((cell) => {
      cell.border = {
        top: { style: "thin", color: { argb: "FFE5E7EB" } },
        bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
        left: { style: "thin", color: { argb: "FFE5E7EB" } },
        right: { style: "thin", color: { argb: "FFE5E7EB" } },
      };
    });
  });

  // =========================================================================
  // Sheet 2: Log Harian & Keterangan
  // =========================================================================
  const sheet2 = workbook.addWorksheet("Log Harian & Keterangan");
  sheet2.columns = [
    { header: "Tanggal", key: "date", width: 14 },
    { header: "Waktu (WIB)", key: "time", width: 12 },
    { header: "NIS", key: "nis", width: 14 },
    { header: "Nama Siswa", key: "name", width: 28 },
    { header: "Kelas / Sesi", key: "classTitle", width: 22 },
    { header: "Status", key: "status", width: 14 },
    { header: "Metode Input", key: "method", width: 16 },
    { header: "Keterangan", key: "note", width: 34 },
    { header: "Notifikasi WA", key: "wa", width: 15 },
  ];

  const s2Header = sheet2.getRow(1);
  s2Header.height = 24;
  s2Header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0D6E6E" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });

  const studentById = new Map(input.students.map((s) => [s.id, s]));
  const sortedLogs = [...input.logs].sort((a, b) =>
    a.recorded_at.localeCompare(b.recorded_at)
  );

  for (const log of sortedLogs) {
    const stu = studentById.get(log.student_id);
    const timeText = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(log.recorded_at));

    const displayCode = log.status === "T" ? "H" : log.status;
    sheet2.addRow({
      date: log.session_date,
      time: timeText,
      nis: stu?.nis ?? "-",
      name: stu?.full_name ?? "Siswa Tidak Ditemukan",
      classTitle,
      status: `${displayCode} (${STATUS_LABELS[log.status]})`,
      method: log.input_method === "BARCODE_SCAN" ? "Scan Barcode" : "Input Manual",
      note: log.note ?? "-",
      wa: log.wa_status,
    });
  }

  // =========================================================================
  // Sheet 3: Data Siswa & Barcode
  // =========================================================================
  const sheet3 = workbook.addWorksheet("Data Siswa & Barcode");
  sheet3.columns = [
    { header: "No", key: "no", width: 6 },
    { header: "NIS", key: "nis", width: 14 },
    { header: "Nama Siswa", key: "name", width: 28 },
    { header: "Tingkat", key: "grade", width: 10 },
    { header: "Kode Barcode Statis", key: "barcode", width: 20 },
    { header: "Format", key: "format", width: 12 },
    { header: "Nama Orang Tua", key: "parentName", width: 24 },
    { header: "No. WhatsApp Orang Tua", key: "parentWa", width: 20 },
  ];

  const s3Header = sheet3.getRow(1);
  s3Header.height = 24;
  s3Header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0D6E6E" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });

  sortedStudents.forEach((student, idx) => {
    sheet3.addRow({
      no: idx + 1,
      nis: student.nis,
      name: student.full_name,
      grade: `Kelas ${student.grade_level}`,
      barcode: student.barcode_value,
      format: student.barcode_format,
      parentName: student.parent_name ?? "-",
      parentWa: student.parent_wa_number ?? "-",
    });
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export interface BuildSchoolExcelInput {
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
  classStudents: Array<{
    className: string;
    gradeLevel: number;
    teachersLabel: string;
    nis: string;
    studentName: string;
    barcodeValue: string;
    parentName: string;
    parentWa: string;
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

export async function buildSchoolWorkbookBuffer(
  input: BuildSchoolExcelInput
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = input.adminName;
  workbook.created = new Date();

  const sheetTeachers = workbook.addWorksheet("Ringkasan Semua Guru");
  sheetTeachers.columns = [
    { header: "Nama Guru", key: "name", width: 28 },
    { header: "Username", key: "username", width: 18 },
    { header: "Peran", key: "roleLabel", width: 22 },
    { header: "Kelas / Bidang", key: "classesLabel", width: 32 },
    { header: "Total Siswa", key: "totalStudents", width: 12 },
    { header: "Hadir", key: "hadir", width: 10 },
    { header: "Sakit", key: "sakit", width: 10 },
    { header: "Izin", key: "izin", width: 10 },
    { header: "Alpa", key: "alpa", width: 10 },
    { header: "Belum Scan", key: "unrecorded", width: 12 },
  ];
  sheetTeachers.getRow(1).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0D6E6E" },
    };
  });
  for (const row of input.teacherRows) {
    sheetTeachers.addRow(row);
  }

  const sheetClasses = workbook.addWorksheet("Semua Kelas & Siswa");
  sheetClasses.columns = [
    { header: "Kelas", key: "className", width: 16 },
    { header: "Tingkat", key: "gradeLevel", width: 10 },
    { header: "Pengampu (Wali & Bidang)", key: "teachersLabel", width: 34 },
    { header: "NIS", key: "nis", width: 14 },
    { header: "Nama Siswa", key: "studentName", width: 28 },
    { header: "Barcode Statis", key: "barcodeValue", width: 18 },
    { header: "Wali Murid", key: "parentName", width: 22 },
    { header: "No. WA", key: "parentWa", width: 18 },
  ];
  sheetClasses.getRow(1).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0D6E6E" },
    };
  });
  for (const row of input.classStudents) {
    sheetClasses.addRow(row);
  }

  const sheetLogs = workbook.addWorksheet("Log Scan Sekolah");
  sheetLogs.columns = [
    { header: "Tanggal", key: "date", width: 14 },
    { header: "Waktu (WIB)", key: "timeWib", width: 12 },
    { header: "Guru Pencatat", key: "teacherName", width: 26 },
    { header: "Kelas", key: "className", width: 16 },
    { header: "NIS", key: "nis", width: 14 },
    { header: "Nama Siswa", key: "studentName", width: 28 },
    { header: "Status", key: "statusLabel", width: 14 },
    { header: "Metode", key: "methodLabel", width: 15 },
    { header: "Keterangan", key: "note", width: 32 },
  ];
  sheetLogs.getRow(1).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0D6E6E" },
    };
  });
  for (const row of input.detailLogs) {
    sheetLogs.addRow(row);
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
