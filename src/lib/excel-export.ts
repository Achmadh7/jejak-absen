import fs from "node:fs";
import path from "node:path";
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

const BRAND_RED_ARGB = "FFA51B14";
const BRAND_RED_DARK_ARGB = "FF7F1D1D";
const BRAND_RED_TINT_ARGB = "FFFDECEA";
const ZEBRA_FILL_ARGB = "FFF8FAFC";
const MUTED_TEXT_ARGB = "FF475569";
const INK_TEXT_ARGB = "FF111827";

const TAB_COLOR_SUMMARY = "FFA51B14";
const TAB_COLOR_LOG = "FF475569";
const TAB_COLOR_DIRECTORY = "FF059669";

const HEADER_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: BRAND_RED_DARK_ARGB } },
  bottom: { style: "thin", color: { argb: BRAND_RED_DARK_ARGB } },
  left: { style: "thin", color: { argb: "FFC53030" } },
  right: { style: "thin", color: { argb: "FFC53030" } },
};

const SUBHEADER_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFFECACA" } },
  bottom: { style: "medium", color: { argb: BRAND_RED_ARGB } },
  left: { style: "thin", color: { argb: "FFFECACA" } },
  right: { style: "thin", color: { argb: "FFFECACA" } },
};

const TOTAL_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: BRAND_RED_ARGB } },
  bottom: { style: "double", color: { argb: BRAND_RED_ARGB } },
  left: { style: "thin", color: { argb: "FFE5E7EB" } },
  right: { style: "thin", color: { argb: "FFE5E7EB" } },
};

const DATA_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFE5E7EB" } },
  bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
  left: { style: "thin", color: { argb: "FFE5E7EB" } },
  right: { style: "thin", color: { argb: "FFE5E7EB" } },
};

const KOP_DOUBLE_BORDER: Partial<ExcelJS.Borders> = {
  bottom: { style: "double", color: { argb: BRAND_RED_ARGB } },
};

const SIGNATURE_LINE_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FF94A3B8" } },
};

const STATUS_STYLE: Record<
  AttendanceStatus,
  { fillArgb: string; fontArgb: string }
> = {
  H: { fillArgb: "FFDCFCE7", fontArgb: "FF166534" },
  T: { fillArgb: "FFFEF3C7", fontArgb: "FF92400E" },
  S: { fillArgb: "FFDBEAFE", fontArgb: "FF1E40AF" },
  I: { fillArgb: "FFECE8F7", fontArgb: "FF53428F" },
  A: { fillArgb: "FFFEE2E2", fontArgb: "FF991B1B" },
};

let cachedLogoBase64: string | null | undefined;

function getSchoolLogoBase64(): string | null {
  if (cachedLogoBase64 !== undefined) return cachedLogoBase64;
  try {
    const logoPath = path.join(process.cwd(), "public", "school-logo.png");
    const buf = fs.readFileSync(logoPath);
    cachedLogoBase64 = `data:image/png;base64,${buf.toString("base64")}`;
  } catch {
    cachedLogoBase64 = null;
  }
  return cachedLogoBase64;
}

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

function buildPrintSetup(printTitlesRow: string): Partial<ExcelJS.PageSetup> {
  return {
    paperSize: 9, // A4
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    horizontalCentered: true,
    printTitlesRow,
    margins: {
      left: 0.35,
      right: 0.35,
      top: 0.45,
      bottom: 0.5,
      header: 0.2,
      footer: 0.22,
    },
  };
}

function applyPrintFooter(sheet: ExcelJS.Worksheet, schoolName: string) {
  sheet.headerFooter = {
    oddFooter: `&L&"Calibri,Regular"&9${schoolName} | Jejak Absen&R&"Calibri,Regular"&9Halaman &P dari &N`,
  };
}

function formatCurrentDateId(): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

function statusStyleFromLabel(
  label: string
): { fillArgb: string; fontArgb: string } | null {
  const upper = label.trim().toUpperCase();
  if (upper.startsWith("H")) return STATUS_STYLE.H;
  if (upper.startsWith("S")) return STATUS_STYLE.S;
  if (upper.startsWith("I")) return STATUS_STYLE.I;
  if (upper.startsWith("A")) return STATUS_STYLE.A;
  if (upper.startsWith("T")) return STATUS_STYLE.T;
  return null;
}

function applyZebraFill(cell: ExcelJS.Cell, isAlt: boolean) {
  if (!isAlt) return;
  cell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: ZEBRA_FILL_ARGB },
  };
}

function writeKopBlock(
  workbook: ExcelJS.Workbook,
  sheet: ExcelJS.Worksheet,
  logoId: number | null,
  colCount: number,
  title: string,
  metaLines: string[],
  legendRight?: string
) {
  const lastCol = columnIndexToLetter(colCount);
  const metaRowCount = Math.max(2, metaLines.length);
  const lastKopRow = 1 + metaRowCount;

  sheet.mergeCells(`A1:${lastCol}1`);
  const titleCell = sheet.getCell("A1");
  titleCell.value = title;
  titleCell.font = {
    bold: true,
    size: 14,
    color: { argb: BRAND_RED_ARGB },
  };
  titleCell.alignment = {
    horizontal: "center",
    vertical: "middle",
  };
  sheet.getRow(1).height = 28;

  for (let i = 0; i < metaRowCount; i++) {
    const rowIdx = 2 + i;
    sheet.mergeCells(`A${rowIdx}:${lastCol}${rowIdx}`);
    const cell = sheet.getCell(`A${rowIdx}`);
    cell.value = metaLines[i] ?? "";
    cell.font = {
      size: 10,
      color: { argb: MUTED_TEXT_ARGB },
    };
    cell.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true,
    };
    sheet.getRow(rowIdx).height = 17;
  }

  for (let col = 1; col <= colCount; col++) {
    sheet.getRow(lastKopRow).getCell(col).border = KOP_DOUBLE_BORDER;
  }

  const spacerRow = lastKopRow + 1;
  if (legendRight) {
    sheet.mergeCells(`A${spacerRow}:${lastCol}${spacerRow}`);
    const legendCell = sheet.getCell(`A${spacerRow}`);
    legendCell.value = legendRight;
    legendCell.font = {
      italic: true,
      size: 9,
      color: { argb: MUTED_TEXT_ARGB },
    };
    legendCell.alignment = {
      horizontal: "right",
      vertical: "middle",
    };
    sheet.getRow(spacerRow).height = 16;
  } else {
    sheet.getRow(spacerRow).height = 10;
  }

  if (logoId !== null) {
    sheet.addImage(logoId, {
      tl: { col: 0.15, row: 0.12 },
      ext: { width: 46, height: 46 },
    });
  }
  void workbook;
}

function addLogoIfAvailable(workbook: ExcelJS.Workbook): number | null {
  const base64 = getSchoolLogoBase64();
  if (!base64) return null;
  try {
    return workbook.addImage({
      base64,
      extension: "png",
    });
  } catch {
    return null;
  }
}

function styleHeaderRow(row: ExcelJS.Row, colCount: number) {
  row.height = 26;
  for (let col = 1; col <= colCount; col++) {
    const cell = row.getCell(col);
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: BRAND_RED_ARGB },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: "center",
      wrapText: true,
    };
    cell.border = HEADER_BORDER;
  }
}

function styleSubHeaderRow(row: ExcelJS.Row, colCount: number) {
  row.height = 24;
  for (let col = 1; col <= colCount; col++) {
    const cell = row.getCell(col);
    cell.font = {
      bold: true,
      color: { argb: BRAND_RED_DARK_ARGB },
      size: 9.5,
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: BRAND_RED_TINT_ARGB },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: col === 3 ? "left" : "center",
      wrapText: true,
    };
    cell.border = SUBHEADER_BORDER;
  }
}

function styleDataRow(
  row: ExcelJS.Row,
  colCount: number,
  centeredCols: number[] = [],
  options?: { isAlt?: boolean; wrapCols?: number[]; statusCol?: number }
) {
  const centered = new Set(centeredCols);
  const wrapped = new Set(options?.wrapCols ?? []);
  row.height = 21;
  for (let col = 1; col <= colCount; col++) {
    const cell = row.getCell(col);
    cell.font = cell.font ?? { size: 10, color: { argb: INK_TEXT_ARGB } };
    cell.alignment = {
      vertical: "middle",
      horizontal: centered.has(col) ? "center" : "left",
      wrapText: wrapped.has(col),
    };
    if (options?.statusCol === col) {
      const style = statusStyleFromLabel(String(cell.value ?? ""));
      if (style) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: style.fillArgb },
        };
        cell.font = { bold: true, size: 9.5, color: { argb: style.fontArgb } };
      } else {
        applyZebraFill(cell, Boolean(options?.isAlt));
      }
    } else {
      applyZebraFill(cell, Boolean(options?.isAlt));
    }
    cell.border = DATA_BORDER;
  }
}

function styleTotalRow(
  row: ExcelJS.Row,
  colCount: number,
  centeredFromCol: number
) {
  row.height = 24;
  for (let col = 1; col <= colCount; col++) {
    const cell = row.getCell(col);
    cell.font = { bold: true, size: 10, color: { argb: BRAND_RED_DARK_ARGB } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: BRAND_RED_TINT_ARGB },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: col >= centeredFromCol ? "center" : "left",
    };
    cell.border = TOTAL_BORDER;
  }
}

function addEmptyNoticeRow(
  sheet: ExcelJS.Worksheet,
  rowIndex: number,
  colCount: number,
  message: string
) {
  const lastColLetter = columnIndexToLetter(colCount);
  sheet.mergeCells(`A${rowIndex}:${lastColLetter}${rowIndex}`);
  const cell = sheet.getCell(`A${rowIndex}`);
  cell.value = message;
  cell.font = { italic: true, size: 10, color: { argb: MUTED_TEXT_ARGB } };
  cell.alignment = { horizontal: "center", vertical: "middle" };
  cell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: ZEBRA_FILL_ARGB },
  };
  for (let col = 1; col <= colCount; col++) {
    sheet.getRow(rowIndex).getCell(col).border = DATA_BORDER;
  }
  sheet.getRow(rowIndex).height = 24;
}

function addSignatureBlock(
  sheet: ExcelJS.Worksheet,
  startRow: number,
  colCount: number,
  signerTitle: string,
  signerName: string,
  dateLabel: string
) {
  const leftEnd = Math.max(2, Math.floor(colCount * 0.35));
  const rightStart = Math.max(leftEnd + 2, colCount - leftEnd + 1);

  const lStart = "A";
  const lEnd = columnIndexToLetter(leftEnd);
  const rStart = columnIndexToLetter(rightStart);
  const rEnd = columnIndexToLetter(colCount);

  const r1 = startRow + 1;
  const r2 = startRow + 2;
  const rLine = startRow + 6;

  sheet.mergeCells(`${lStart}${r1}:${lEnd}${r1}`);
  sheet.getCell(`${lStart}${r1}`).value = "Mengetahui,";
  sheet.getCell(`${lStart}${r1}`).font = {
    size: 10,
    color: { argb: MUTED_TEXT_ARGB },
  };
  sheet.getCell(`${lStart}${r1}`).alignment = { horizontal: "center" };

  sheet.mergeCells(`${lStart}${r2}:${lEnd}${r2}`);
  sheet.getCell(`${lStart}${r2}`).value = "Kepala Sekolah";
  sheet.getCell(`${lStart}${r2}`).font = {
    bold: true,
    size: 10,
    color: { argb: INK_TEXT_ARGB },
  };
  sheet.getCell(`${lStart}${r2}`).alignment = { horizontal: "center" };

  sheet.mergeCells(`${lStart}${rLine}:${lEnd}${rLine}`);
  const leftNameCell = sheet.getCell(`${lStart}${rLine}`);
  leftNameCell.value = "Kepala Sekolah";
  leftNameCell.font = { size: 9.5, color: { argb: MUTED_TEXT_ARGB } };
  leftNameCell.alignment = { horizontal: "center", vertical: "top" };
  for (let col = 1; col <= leftEnd; col++) {
    sheet.getRow(rLine).getCell(col).border = SIGNATURE_LINE_BORDER;
  }

  sheet.mergeCells(`${rStart}${r1}:${rEnd}${r1}`);
  sheet.getCell(`${rStart}${r1}`).value = `Tangerang, ${dateLabel}`;
  sheet.getCell(`${rStart}${r1}`).font = {
    size: 10,
    color: { argb: MUTED_TEXT_ARGB },
  };
  sheet.getCell(`${rStart}${r1}`).alignment = { horizontal: "center" };

  sheet.mergeCells(`${rStart}${r2}:${rEnd}${r2}`);
  sheet.getCell(`${rStart}${r2}`).value = signerTitle;
  sheet.getCell(`${rStart}${r2}`).font = {
    bold: true,
    size: 10,
    color: { argb: INK_TEXT_ARGB },
  };
  sheet.getCell(`${rStart}${r2}`).alignment = { horizontal: "center" };

  sheet.mergeCells(`${rStart}${rLine}:${rEnd}${rLine}`);
  const rightNameCell = sheet.getCell(`${rStart}${rLine}`);
  rightNameCell.value = signerName;
  rightNameCell.font = { bold: true, size: 10, color: { argb: INK_TEXT_ARGB } };
  rightNameCell.alignment = { horizontal: "center", vertical: "top" };
  for (let col = rightStart; col <= colCount; col++) {
    sheet.getRow(rLine).getCell(col).border = SIGNATURE_LINE_BORDER;
  }
}

export async function buildAttendanceWorkbookBuffer(
  input: BuildExcelInput
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = input.teacher.name;
  workbook.created = new Date();
  const logoId = addLogoIfAvailable(workbook);
  const printDate = formatCurrentDateId();

  const monthName = MONTH_NAMES_ID[input.month - 1] ?? `Bulan-${input.month}`;
  const daysInMonth = new Date(input.year, input.month, 0).getDate();
  const classTitle = input.teacherClass.subject_name
    ? `${input.teacherClass.class_name} - ${input.teacherClass.subject_name}`
    : input.teacherClass.class_name;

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

  const totalCols = 3 + daysInMonth + 5;
  const summaryStartCol = 4 + daysInMonth;
  const firstDayLetter = columnIndexToLetter(4);
  const lastDayLetter = columnIndexToLetter(3 + daysInMonth);
  const sumStartLetter = columnIndexToLetter(summaryStartCol);
  const lastColLetter = columnIndexToLetter(totalCols);

  const sheet1 = workbook.addWorksheet("Rekap Bulanan", {
    views: [
      { state: "frozen", xSplit: 3, ySplit: 6, showGridLines: false },
    ],
    properties: { tabColor: { argb: TAB_COLOR_SUMMARY } },
    pageSetup: buildPrintSetup("1:6"),
  });
  applyPrintFooter(sheet1, input.teacher.school_name);

  sheet1.getColumn(1).width = 5;
  sheet1.getColumn(2).width = 14;
  sheet1.getColumn(3).width = 28;
  for (let d = 1; d <= daysInMonth; d++) {
    sheet1.getColumn(3 + d).width = 4.1;
  }
  for (let k = 0; k < 4; k++) {
    sheet1.getColumn(summaryStartCol + k).width = 5.5;
  }
  sheet1.getColumn(summaryStartCol + 4).width = 12;

  writeKopBlock(
    workbook,
    sheet1,
    logoId,
    totalCols,
    `${input.teacher.school_name} - Rekap Absensi Bulanan`,
    [
      `Guru: ${input.teacher.name} (${input.teacher.email})`,
      `Kelas / Sesi: ${classTitle} | Periode: ${monthName} ${input.year}`,
    ],
    "Kode: H = Hadir | S = Sakit | I = Izin | A = Alpa"
  );

  const superRow = sheet1.getRow(5);
  sheet1.mergeCells("A5:C5");
  sheet1.getCell("A5").value = "IDENTITAS SISWA";
  sheet1.mergeCells(`D5:${lastDayLetter}5`);
  sheet1.getCell("D5").value =
    `TANGGAL KEHADIRAN (${monthName.toUpperCase()} ${input.year})`;
  sheet1.mergeCells(`${sumStartLetter}5:${lastColLetter}5`);
  sheet1.getCell(`${sumStartLetter}5`).value = "REKAPITULASI";
  styleHeaderRow(superRow, totalCols);
  superRow.height = 22;

  const headerValues: (string | number)[] = ["No", "NIS", "Nama Siswa"];
  for (let d = 1; d <= daysInMonth; d++) {
    headerValues.push(d);
  }
  headerValues.push("H", "S", "I", "A", "% Hadir");

  const headerRow = sheet1.getRow(6);
  headerRow.values = headerValues;
  styleSubHeaderRow(headerRow, totalCols);
  sheet1.autoFilter = `A6:${lastColLetter}6`;

  let lastDataRow1 = 7;
  if (sortedStudents.length === 0) {
    addEmptyNoticeRow(
      sheet1,
      7,
      totalCols,
      "Belum ada siswa terdaftar pada kelas/sesi ini."
    );
  } else {
    sortedStudents.forEach((student, idx) => {
      const rowNum = 7 + idx;
      const isAlt = idx % 2 === 1;
      const row = sheet1.getRow(rowNum);
      row.height = 21;
      row.getCell(1).value = idx + 1;
      row.getCell(2).value = student.nis;
      row.getCell(3).value = student.full_name;
      row.getCell(1).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(2).alignment = { horizontal: "center", vertical: "middle" };
      row.getCell(3).alignment = {
        horizontal: "left",
        vertical: "middle",
        wrapText: true,
      };
      for (let col = 1; col <= 3; col++) {
        row.getCell(col).font = { size: 10, color: { argb: INK_TEXT_ARGB } };
        applyZebraFill(row.getCell(col), isAlt);
      }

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
          cell.font = { bold: true, size: 9.5, color: { argb: style.fontArgb } };
        } else {
          applyZebraFill(cell, isAlt);
        }
      }

      const dayRange = `${firstDayLetter}${rowNum}:${lastDayLetter}${rowNum}`;
      const statuses: AttendanceStatus[] = ["H", "S", "I", "A"];
      statuses.forEach((code, sIdx) => {
        const sCell = row.getCell(summaryStartCol + sIdx);
        sCell.value = { formula: `COUNTIF(${dayRange},"${code}")` };
        sCell.alignment = { horizontal: "center", vertical: "middle" };
        sCell.font = { bold: true, size: 10, color: { argb: INK_TEXT_ARGB } };
        applyZebraFill(sCell, isAlt);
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
      pctCell.font = { bold: true, size: 10, color: { argb: INK_TEXT_ARGB } };
      applyZebraFill(pctCell, isAlt);

      for (let col = 1; col <= totalCols; col++) {
        row.getCell(col).border = DATA_BORDER;
      }
      lastDataRow1 = rowNum;
    });

    const totIdx = lastDataRow1 + 1;
    const totRow = sheet1.getRow(totIdx);
    sheet1.mergeCells(`A${totIdx}:${lastDayLetter}${totIdx}`);
    totRow.getCell(1).value = "TOTAL KEHADIRAN";
    for (let k = 0; k < 4; k++) {
      const col = summaryStartCol + k;
      const letter = columnIndexToLetter(col);
      totRow.getCell(col).value = {
        formula: `SUM(${letter}7:${letter}${lastDataRow1})`,
      };
    }
    const hTot = columnIndexToLetter(summaryStartCol);
    const sTot = columnIndexToLetter(summaryStartCol + 1);
    const iTot = columnIndexToLetter(summaryStartCol + 2);
    const aTot = columnIndexToLetter(summaryStartCol + 3);
    totRow.getCell(summaryStartCol + 4).value = {
      formula: `IF((${hTot}${totIdx}+${sTot}${totIdx}+${iTot}${totIdx}+${aTot}${totIdx})=0,0,${hTot}${totIdx}/(${hTot}${totIdx}+${sTot}${totIdx}+${iTot}${totIdx}+${aTot}${totIdx}))`,
    };
    totRow.getCell(summaryStartCol + 4).numFmt = "0%";
    styleTotalRow(totRow, totalCols, summaryStartCol);
    lastDataRow1 = totIdx;
  }

  addSignatureBlock(
    sheet1,
    lastDataRow1 + 1,
    totalCols,
    "Wali Kelas / Guru Pengampu",
    input.teacher.name,
    printDate
  );

  const sheet2 = workbook.addWorksheet("Log Harian & Keterangan", {
    views: [{ state: "frozen", ySplit: 5, showGridLines: false }],
    properties: { tabColor: { argb: TAB_COLOR_LOG } },
    pageSetup: buildPrintSetup("1:5"),
  });
  applyPrintFooter(sheet2, input.teacher.school_name);

  const s2Cols = [
    { key: "date", header: "Tanggal", width: 14 },
    { key: "time", header: "Waktu (WIB)", width: 12 },
    { key: "nis", header: "NIS", width: 14 },
    { key: "name", header: "Nama Siswa", width: 28 },
    { key: "classTitle", header: "Kelas / Sesi", width: 24 },
    { key: "status", header: "Status", width: 16 },
    { key: "method", header: "Metode Input", width: 16 },
    { key: "note", header: "Keterangan", width: 34 },
  ];
  sheet2.columns = s2Cols.map((c) => ({ key: c.key, width: c.width }));
  writeKopBlock(
    workbook,
    sheet2,
    logoId,
    s2Cols.length,
    `${input.teacher.school_name} - Log Harian & Keterangan`,
    [
      `Guru: ${input.teacher.name} (${input.teacher.email})`,
      `Kelas / Sesi: ${classTitle} | Periode: ${monthName} ${input.year}`,
    ]
  );

  const s2Header = sheet2.getRow(5);
  s2Header.values = s2Cols.map((c) => c.header);
  styleHeaderRow(s2Header, s2Cols.length);
  sheet2.autoFilter = `A5:${columnIndexToLetter(s2Cols.length)}5`;

  const studentById = new Map(input.students.map((s) => [s.id, s]));
  const sortedLogs = [...input.logs].sort((a, b) =>
    a.recorded_at.localeCompare(b.recorded_at)
  );

  if (sortedLogs.length === 0) {
    addEmptyNoticeRow(
      sheet2,
      6,
      s2Cols.length,
      "Belum ada catatan kehadiran pada periode ini."
    );
  } else {
    sortedLogs.forEach((log, idx) => {
      const stu = studentById.get(log.student_id);
      const timeText = new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date(log.recorded_at));

      const displayCode = log.status === "T" ? "H" : log.status;
      const row = sheet2.getRow(6 + idx);
      row.values = [
        log.session_date,
        timeText,
        stu?.nis ?? "-",
        stu?.full_name ?? "Siswa Tidak Ditemukan",
        classTitle,
        `${displayCode} (${STATUS_LABELS[log.status]})`,
        log.input_method === "BARCODE_SCAN" ? "Scan Barcode" : "Input Manual",
        log.note ?? "-",
      ];
      styleDataRow(row, s2Cols.length, [1, 2, 3, 6, 7], {
        isAlt: idx % 2 === 1,
        wrapCols: [4, 5, 8],
        statusCol: 6,
      });
    });
  }

  const sheet3 = workbook.addWorksheet("Data Siswa & Barcode", {
    views: [{ state: "frozen", ySplit: 5, showGridLines: false }],
    properties: { tabColor: { argb: TAB_COLOR_DIRECTORY } },
    pageSetup: buildPrintSetup("1:5"),
  });
  applyPrintFooter(sheet3, input.teacher.school_name);

  const s3Cols = [
    { key: "no", header: "No", width: 6 },
    { key: "nis", header: "NIS", width: 14 },
    { key: "name", header: "Nama Siswa", width: 28 },
    { key: "grade", header: "Tingkat", width: 11 },
    { key: "barcode", header: "Kode Barcode Statis", width: 22 },
    { key: "format", header: "Format", width: 12 },
    { key: "parentName", header: "Nama Orang Tua", width: 24 },
    { key: "parentWa", header: "No. WhatsApp Orang Tua", width: 22 },
  ];
  sheet3.columns = s3Cols.map((c) => ({ key: c.key, width: c.width }));
  writeKopBlock(
    workbook,
    sheet3,
    logoId,
    s3Cols.length,
    `${input.teacher.school_name} - Data Siswa & Barcode`,
    [
      `Guru: ${input.teacher.name} (${input.teacher.email})`,
      `Kelas / Sesi: ${classTitle} | Periode: ${monthName} ${input.year}`,
    ]
  );

  const s3Header = sheet3.getRow(5);
  s3Header.values = s3Cols.map((c) => c.header);
  styleHeaderRow(s3Header, s3Cols.length);
  sheet3.autoFilter = `A5:${columnIndexToLetter(s3Cols.length)}5`;

  if (sortedStudents.length === 0) {
    addEmptyNoticeRow(
      sheet3,
      6,
      s3Cols.length,
      "Belum ada siswa terdaftar pada kelas/sesi ini."
    );
  } else {
    sortedStudents.forEach((student, idx) => {
      const row = sheet3.getRow(6 + idx);
      row.values = [
        idx + 1,
        student.nis,
        student.full_name,
        `Kelas ${student.grade_level}`,
        student.barcode_value,
        student.barcode_format,
        student.parent_name ?? "-",
        student.parent_wa_number ?? "-",
      ];
      styleDataRow(row, s3Cols.length, [1, 2, 4, 5, 6, 8], {
        isAlt: idx % 2 === 1,
        wrapCols: [3, 7],
      });
    });
  }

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
  const logoId = addLogoIfAvailable(workbook);
  const printDate = formatCurrentDateId();

  const metaLines = [
    `Tanggal Pantau: ${input.dateStr}`,
    `Dicetak oleh Admin: ${input.adminName}`,
  ];

  const sheetTeachers = workbook.addWorksheet("Ringkasan Semua Guru", {
    views: [{ state: "frozen", ySplit: 5, showGridLines: false }],
    properties: { tabColor: { argb: TAB_COLOR_SUMMARY } },
    pageSetup: buildPrintSetup("1:5"),
  });
  applyPrintFooter(sheetTeachers, input.schoolName);

  const teacherCols = [
    { key: "name", header: "Nama Guru", width: 28 },
    { key: "username", header: "Username", width: 18 },
    { key: "roleLabel", header: "Peran", width: 22 },
    { key: "classesLabel", header: "Kelas / Bidang", width: 32 },
    { key: "totalStudents", header: "Total Siswa", width: 12 },
    { key: "hadir", header: "Hadir", width: 10 },
    { key: "sakit", header: "Sakit", width: 10 },
    { key: "izin", header: "Izin", width: 10 },
    { key: "alpa", header: "Alpa", width: 10 },
    { key: "unrecorded", header: "Belum Scan", width: 12 },
  ];
  sheetTeachers.columns = teacherCols.map((c) => ({
    key: c.key,
    width: c.width,
  }));
  writeKopBlock(
    workbook,
    sheetTeachers,
    logoId,
    teacherCols.length,
    `${input.schoolName} - Ringkasan Semua Guru`,
    metaLines
  );

  const tHeader = sheetTeachers.getRow(5);
  tHeader.values = teacherCols.map((c) => c.header);
  styleHeaderRow(tHeader, teacherCols.length);
  sheetTeachers.autoFilter = `A5:${columnIndexToLetter(teacherCols.length)}5`;

  let lastRowTeachers = 6;
  if (input.teacherRows.length === 0) {
    addEmptyNoticeRow(
      sheetTeachers,
      6,
      teacherCols.length,
      "Belum ada guru terdaftar."
    );
  } else {
    input.teacherRows.forEach((data, idx) => {
      const row = sheetTeachers.getRow(6 + idx);
      row.values = [
        data.name,
        data.username,
        data.roleLabel,
        data.classesLabel || "-",
        data.totalStudents,
        data.hadir,
        data.sakit,
        data.izin,
        data.alpa,
        data.unrecorded,
      ];
      styleDataRow(row, teacherCols.length, [2, 3, 5, 6, 7, 8, 9, 10], {
        isAlt: idx % 2 === 1,
        wrapCols: [1, 4],
      });
    });

    const lastDataRow = 5 + input.teacherRows.length;
    const totalRowIdx = lastDataRow + 1;
    const totalRow = sheetTeachers.getRow(totalRowIdx);
    totalRow.getCell(1).value = "TOTAL";
    for (let col = 5; col <= 10; col++) {
      const letter = columnIndexToLetter(col);
      totalRow.getCell(col).value = {
        formula: `SUM(${letter}6:${letter}${lastDataRow})`,
      };
    }
    styleTotalRow(totalRow, teacherCols.length, 5);
    lastRowTeachers = totalRowIdx;
  }

  addSignatureBlock(
    sheetTeachers,
    lastRowTeachers + 1,
    teacherCols.length,
    "Administrator Sekolah",
    input.adminName,
    printDate
  );

  const sheetClasses = workbook.addWorksheet("Semua Kelas & Siswa", {
    views: [{ state: "frozen", ySplit: 5, showGridLines: false }],
    properties: { tabColor: { argb: TAB_COLOR_DIRECTORY } },
    pageSetup: buildPrintSetup("1:5"),
  });
  applyPrintFooter(sheetClasses, input.schoolName);

  const classCols = [
    { key: "className", header: "Kelas", width: 16 },
    { key: "gradeLevel", header: "Tingkat", width: 11 },
    { key: "teachersLabel", header: "Pengampu (Wali & Bidang)", width: 34 },
    { key: "nis", header: "NIS", width: 14 },
    { key: "studentName", header: "Nama Siswa", width: 28 },
    { key: "barcodeValue", header: "Barcode Statis", width: 20 },
    { key: "parentName", header: "Wali Murid", width: 22 },
    { key: "parentWa", header: "No. WA", width: 18 },
  ];
  sheetClasses.columns = classCols.map((c) => ({ key: c.key, width: c.width }));
  writeKopBlock(
    workbook,
    sheetClasses,
    logoId,
    classCols.length,
    `${input.schoolName} - Semua Kelas & Siswa`,
    metaLines
  );

  const cHeader = sheetClasses.getRow(5);
  cHeader.values = classCols.map((c) => c.header);
  styleHeaderRow(cHeader, classCols.length);
  sheetClasses.autoFilter = `A5:${columnIndexToLetter(classCols.length)}5`;

  if (input.classStudents.length === 0) {
    addEmptyNoticeRow(
      sheetClasses,
      6,
      classCols.length,
      "Belum ada kelas atau siswa terdaftar."
    );
  } else {
    input.classStudents.forEach((data, idx) => {
      const row = sheetClasses.getRow(6 + idx);
      row.values = [
        data.className,
        `Kelas ${data.gradeLevel}`,
        data.teachersLabel || "-",
        data.nis,
        data.studentName,
        data.barcodeValue,
        data.parentName,
        data.parentWa,
      ];
      styleDataRow(row, classCols.length, [1, 2, 4, 6, 8], {
        isAlt: idx % 2 === 1,
        wrapCols: [3, 5, 7],
      });
    });
  }

  const sheetLogs = workbook.addWorksheet("Log Scan Sekolah", {
    views: [{ state: "frozen", ySplit: 5, showGridLines: false }],
    properties: { tabColor: { argb: TAB_COLOR_LOG } },
    pageSetup: buildPrintSetup("1:5"),
  });
  applyPrintFooter(sheetLogs, input.schoolName);

  const logCols = [
    { key: "date", header: "Tanggal", width: 14 },
    { key: "timeWib", header: "Waktu (WIB)", width: 13 },
    { key: "teacherName", header: "Guru Pencatat", width: 26 },
    { key: "className", header: "Kelas", width: 16 },
    { key: "nis", header: "NIS", width: 14 },
    { key: "studentName", header: "Nama Siswa", width: 28 },
    { key: "statusLabel", header: "Status", width: 14 },
    { key: "methodLabel", header: "Metode", width: 16 },
    { key: "note", header: "Keterangan", width: 32 },
  ];
  sheetLogs.columns = logCols.map((c) => ({ key: c.key, width: c.width }));
  writeKopBlock(
    workbook,
    sheetLogs,
    logoId,
    logCols.length,
    `${input.schoolName} - Log Scan Sekolah`,
    metaLines
  );

  const lHeader = sheetLogs.getRow(5);
  lHeader.values = logCols.map((c) => c.header);
  styleHeaderRow(lHeader, logCols.length);
  sheetLogs.autoFilter = `A5:${columnIndexToLetter(logCols.length)}5`;

  if (input.detailLogs.length === 0) {
    addEmptyNoticeRow(
      sheetLogs,
      6,
      logCols.length,
      "Belum ada log scan pada tanggal ini."
    );
  } else {
    input.detailLogs.forEach((data, idx) => {
      const row = sheetLogs.getRow(6 + idx);
      row.values = [
        data.date,
        data.timeWib,
        data.teacherName,
        data.className,
        data.nis,
        data.studentName,
        data.statusLabel,
        data.methodLabel,
        data.note,
      ];
      styleDataRow(row, logCols.length, [1, 2, 4, 5, 7, 8], {
        isAlt: idx % 2 === 1,
        wrapCols: [3, 6, 9],
        statusCol: 7,
      });
    });
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export interface BuildFullTeacherRecapInput {
  mode: "ALL_TEACHERS" | "TEACHER_FULL";
  schoolName: string;
  adminName: string;
  startDate: string;
  endDate: string;
  dayCount: number;
  focusTeacherName?: string;
  focusTeacherUsername?: string;
  focusTeacherRole?: string;
  teacherSummaries: Array<{
    name: string;
    username: string;
    roleLabel: string;
    classCount: number;
    classesLabel: string;
    activeDays: number;
    totalLogs: number;
    hadir: number;
    sakit: number;
    izin: number;
    alpa: number;
    scanCount: number;
    manualCount: number;
    presentRate: number;
  }>;
  classRows: Array<{
    teacherName: string;
    roleLabel: string;
    contextLabel: string;
    classLabel: string;
    activeStudentCount: number;
    activeDays: number;
    totalLogs: number;
    hadir: number;
    sakit: number;
    izin: number;
    alpa: number;
    scanCount: number;
    manualCount: number;
    presentRate: number;
  }>;
  studentRows: Array<{
    teacherName: string;
    contextLabel: string;
    classLabel: string;
    nis: string;
    studentName: string;
    hadir: number;
    sakit: number;
    izin: number;
    alpa: number;
    totalLogs: number;
    presentRate: number;
  }>;
  detailLogs: Array<{
    date: string;
    timeWib: string;
    teacherName: string;
    roleLabel: string;
    classLabel: string;
    nis: string;
    studentName: string;
    statusLabel: string;
    methodLabel: string;
    note: string;
  }>;
}

export async function buildFullTeacherRecapWorkbookBuffer(
  input: BuildFullTeacherRecapInput
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = input.adminName;
  workbook.created = new Date();
  const logoId = addLogoIfAvailable(workbook);
  const printDate = formatCurrentDateId();

  const headingSuffix =
    input.mode === "TEACHER_FULL" && input.focusTeacherName
      ? `Full Rekap Guru: ${input.focusTeacherName}`
      : "Full Rekap Semua Guru";
  const metaLines = [
    ...(input.mode === "TEACHER_FULL" && input.focusTeacherName
      ? [
          `Guru: ${input.focusTeacherName}${input.focusTeacherUsername ? ` (@${input.focusTeacherUsername})` : ""} | Peran: ${input.focusTeacherRole ?? "-"}`,
        ]
      : []),
    `Periode: ${input.startDate} s.d. ${input.endDate} (${input.dayCount} hari)`,
    `Dicetak oleh Admin: ${input.adminName}`,
  ];
  const headerRowIdx = metaLines.length + 3;
  const printTitles = `1:${headerRowIdx}`;

  const s1 = workbook.addWorksheet("Ringkasan Guru", {
    views: [{ state: "frozen", ySplit: headerRowIdx, showGridLines: false }],
    properties: { tabColor: { argb: TAB_COLOR_SUMMARY } },
    pageSetup: buildPrintSetup(printTitles),
  });
  applyPrintFooter(s1, input.schoolName);

  const s1Cols = [
    { header: "Nama Guru", width: 26 },
    { header: "Username", width: 16 },
    { header: "Peran", width: 20 },
    { header: "Jml Kelas", width: 11 },
    { header: "Kelas / Bidang", width: 34 },
    { header: "Hari Aktif", width: 11 },
    { header: "Total Log", width: 11 },
    { header: "Hadir", width: 9 },
    { header: "Sakit", width: 9 },
    { header: "Izin", width: 9 },
    { header: "Alpa", width: 9 },
    { header: "Scan Barcode", width: 13 },
    { header: "Input Manual", width: 13 },
    { header: "% Hadir", width: 11 },
  ];
  s1.columns = s1Cols.map((c) => ({ width: c.width }));
  writeKopBlock(
    workbook,
    s1,
    logoId,
    s1Cols.length,
    `${input.schoolName} - ${headingSuffix}`,
    metaLines
  );

  const s1Header = s1.getRow(headerRowIdx);
  s1Header.values = s1Cols.map((c) => c.header);
  styleHeaderRow(s1Header, s1Cols.length);
  s1.autoFilter = `A${headerRowIdx}:${columnIndexToLetter(s1Cols.length)}${headerRowIdx}`;

  let lastRowS1 = headerRowIdx + 1;
  if (input.teacherSummaries.length === 0) {
    addEmptyNoticeRow(
      s1,
      headerRowIdx + 1,
      s1Cols.length,
      "Belum ada guru terdaftar pada rentang ini."
    );
  } else {
    input.teacherSummaries.forEach((t, idx) => {
      const rIdx = headerRowIdx + 1 + idx;
      const row = s1.getRow(rIdx);
      row.values = [
        t.name,
        t.username,
        t.roleLabel,
        t.classCount,
        t.classesLabel,
        t.activeDays,
        t.totalLogs,
        t.hadir,
        t.sakit,
        t.izin,
        t.alpa,
        t.scanCount,
        t.manualCount,
        { formula: `IF(G${rIdx}=0,0,H${rIdx}/G${rIdx})` },
      ];
      row.getCell(14).numFmt = "0%";
      styleDataRow(
        row,
        s1Cols.length,
        [2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14],
        { isAlt: idx % 2 === 1, wrapCols: [1, 5] }
      );
    });

    const firstDataRow = headerRowIdx + 1;
    const lastDataRow = headerRowIdx + input.teacherSummaries.length;
    const totIdx = lastDataRow + 1;
    const totRow = s1.getRow(totIdx);
    totRow.getCell(1).value = "TOTAL";
    totRow.getCell(4).value = {
      formula: `SUM(D${firstDataRow}:D${lastDataRow})`,
    };
    for (let col = 7; col <= 13; col++) {
      const letter = columnIndexToLetter(col);
      totRow.getCell(col).value = {
        formula: `SUM(${letter}${firstDataRow}:${letter}${lastDataRow})`,
      };
    }
    totRow.getCell(14).value = {
      formula: `IF(G${totIdx}=0,0,H${totIdx}/G${totIdx})`,
    };
    totRow.getCell(14).numFmt = "0%";
    styleTotalRow(totRow, s1Cols.length, 4);
    lastRowS1 = totIdx;
  }

  addSignatureBlock(
    s1,
    lastRowS1 + 1,
    s1Cols.length,
    "Administrator Sekolah",
    input.adminName,
    printDate
  );

  const s2 = workbook.addWorksheet("Rekap per Kelas & Guru", {
    views: [{ state: "frozen", ySplit: headerRowIdx, showGridLines: false }],
    properties: { tabColor: { argb: TAB_COLOR_SUMMARY } },
    pageSetup: buildPrintSetup(printTitles),
  });
  applyPrintFooter(s2, input.schoolName);

  const s2Cols = [
    { header: "Nama Guru", width: 24 },
    { header: "Peran", width: 19 },
    { header: "Tipe Sesi", width: 14 },
    { header: "Kelas / Bidang", width: 28 },
    { header: "Siswa Aktif", width: 12 },
    { header: "Hari Aktif", width: 11 },
    { header: "Total Log", width: 11 },
    { header: "Hadir", width: 9 },
    { header: "Sakit", width: 9 },
    { header: "Izin", width: 9 },
    { header: "Alpa", width: 9 },
    { header: "Scan", width: 9 },
    { header: "Manual", width: 9 },
    { header: "% Hadir", width: 11 },
  ];
  s2.columns = s2Cols.map((c) => ({ width: c.width }));
  writeKopBlock(
    workbook,
    s2,
    logoId,
    s2Cols.length,
    `${input.schoolName} - Rekap per Kelas & Guru`,
    metaLines
  );

  const s2Header = s2.getRow(headerRowIdx);
  s2Header.values = s2Cols.map((c) => c.header);
  styleHeaderRow(s2Header, s2Cols.length);
  s2.autoFilter = `A${headerRowIdx}:${columnIndexToLetter(s2Cols.length)}${headerRowIdx}`;

  if (input.classRows.length === 0) {
    addEmptyNoticeRow(
      s2,
      headerRowIdx + 1,
      s2Cols.length,
      "Belum ada kelas atau penugasan guru."
    );
  } else {
    input.classRows.forEach((c, idx) => {
      const rIdx = headerRowIdx + 1 + idx;
      const row = s2.getRow(rIdx);
      row.values = [
        c.teacherName,
        c.roleLabel,
        c.contextLabel,
        c.classLabel,
        c.activeStudentCount,
        c.activeDays,
        c.totalLogs,
        c.hadir,
        c.sakit,
        c.izin,
        c.alpa,
        c.scanCount,
        c.manualCount,
        { formula: `IF(G${rIdx}=0,0,H${rIdx}/G${rIdx})` },
      ];
      row.getCell(14).numFmt = "0%";
      styleDataRow(
        row,
        s2Cols.length,
        [2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
        { isAlt: idx % 2 === 1, wrapCols: [1, 4] }
      );
    });

    const firstDataRow = headerRowIdx + 1;
    const lastDataRow = headerRowIdx + input.classRows.length;
    const totIdx = lastDataRow + 1;
    const totRow = s2.getRow(totIdx);
    totRow.getCell(1).value = "TOTAL";
    totRow.getCell(5).value = {
      formula: `SUM(E${firstDataRow}:E${lastDataRow})`,
    };
    for (let col = 7; col <= 13; col++) {
      const letter = columnIndexToLetter(col);
      totRow.getCell(col).value = {
        formula: `SUM(${letter}${firstDataRow}:${letter}${lastDataRow})`,
      };
    }
    totRow.getCell(14).value = {
      formula: `IF(G${totIdx}=0,0,H${totIdx}/G${totIdx})`,
    };
    totRow.getCell(14).numFmt = "0%";
    styleTotalRow(totRow, s2Cols.length, 5);
  }

  const s3 = workbook.addWorksheet("Rekap per Siswa", {
    views: [{ state: "frozen", ySplit: headerRowIdx, showGridLines: false }],
    properties: { tabColor: { argb: TAB_COLOR_DIRECTORY } },
    pageSetup: buildPrintSetup(printTitles),
  });
  applyPrintFooter(s3, input.schoolName);

  const s3Cols = [
    { header: "Guru", width: 24 },
    { header: "Tipe Sesi", width: 14 },
    { header: "Kelas / Bidang", width: 26 },
    { header: "NIS", width: 14 },
    { header: "Nama Siswa", width: 28 },
    { header: "Hadir", width: 9 },
    { header: "Sakit", width: 9 },
    { header: "Izin", width: 9 },
    { header: "Alpa", width: 9 },
    { header: "Total Catatan", width: 13 },
    { header: "% Hadir", width: 11 },
  ];
  s3.columns = s3Cols.map((c) => ({ width: c.width }));
  writeKopBlock(
    workbook,
    s3,
    logoId,
    s3Cols.length,
    `${input.schoolName} - Rekap per Siswa`,
    metaLines
  );

  const s3Header = s3.getRow(headerRowIdx);
  s3Header.values = s3Cols.map((c) => c.header);
  styleHeaderRow(s3Header, s3Cols.length);
  s3.autoFilter = `A${headerRowIdx}:${columnIndexToLetter(s3Cols.length)}${headerRowIdx}`;

  if (input.studentRows.length === 0) {
    addEmptyNoticeRow(
      s3,
      headerRowIdx + 1,
      s3Cols.length,
      "Belum ada data siswa pada kelas yang diampu."
    );
  } else {
    input.studentRows.forEach((st, idx) => {
      const rIdx = headerRowIdx + 1 + idx;
      const row = s3.getRow(rIdx);
      row.values = [
        st.teacherName,
        st.contextLabel,
        st.classLabel,
        st.nis,
        st.studentName,
        st.hadir,
        st.sakit,
        st.izin,
        st.alpa,
        { formula: `SUM(F${rIdx}:I${rIdx})` },
        { formula: `IF(J${rIdx}=0,0,F${rIdx}/J${rIdx})` },
      ];
      row.getCell(11).numFmt = "0%";
      styleDataRow(row, s3Cols.length, [2, 4, 6, 7, 8, 9, 10, 11], {
        isAlt: idx % 2 === 1,
        wrapCols: [1, 3, 5],
      });
    });

    const firstDataRow = headerRowIdx + 1;
    const lastDataRow = headerRowIdx + input.studentRows.length;
    const totIdx = lastDataRow + 1;
    const totRow = s3.getRow(totIdx);
    totRow.getCell(1).value = "TOTAL";
    for (let col = 6; col <= 10; col++) {
      const letter = columnIndexToLetter(col);
      totRow.getCell(col).value = {
        formula: `SUM(${letter}${firstDataRow}:${letter}${lastDataRow})`,
      };
    }
    totRow.getCell(11).value = {
      formula: `IF(J${totIdx}=0,0,F${totIdx}/J${totIdx})`,
    };
    totRow.getCell(11).numFmt = "0%";
    styleTotalRow(totRow, s3Cols.length, 6);
  }

  const s4 = workbook.addWorksheet("Log Detail Absensi", {
    views: [{ state: "frozen", ySplit: headerRowIdx, showGridLines: false }],
    properties: { tabColor: { argb: TAB_COLOR_LOG } },
    pageSetup: buildPrintSetup(printTitles),
  });
  applyPrintFooter(s4, input.schoolName);

  const s4Cols = [
    { header: "Tanggal", width: 14 },
    { header: "Waktu (WIB)", width: 13 },
    { header: "Guru Pencatat", width: 24 },
    { header: "Peran", width: 19 },
    { header: "Kelas / Bidang", width: 26 },
    { header: "NIS", width: 14 },
    { header: "Nama Siswa", width: 28 },
    { header: "Status", width: 12 },
    { header: "Metode Input", width: 16 },
    { header: "Keterangan", width: 32 },
  ];
  s4.columns = s4Cols.map((c) => ({ width: c.width }));
  writeKopBlock(
    workbook,
    s4,
    logoId,
    s4Cols.length,
    `${input.schoolName} - Log Detail Absensi`,
    metaLines
  );

  const s4Header = s4.getRow(headerRowIdx);
  s4Header.values = s4Cols.map((c) => c.header);
  styleHeaderRow(s4Header, s4Cols.length);
  s4.autoFilter = `A${headerRowIdx}:${columnIndexToLetter(s4Cols.length)}${headerRowIdx}`;

  if (input.detailLogs.length === 0) {
    addEmptyNoticeRow(
      s4,
      headerRowIdx + 1,
      s4Cols.length,
      "Belum ada log absensi pada rentang tanggal ini."
    );
  } else {
    input.detailLogs.forEach((l, idx) => {
      const row = s4.getRow(headerRowIdx + 1 + idx);
      row.values = [
        l.date,
        l.timeWib,
        l.teacherName,
        l.roleLabel,
        l.classLabel,
        l.nis,
        l.studentName,
        l.statusLabel,
        l.methodLabel,
        l.note,
      ];
      styleDataRow(row, s4Cols.length, [1, 2, 4, 6, 8, 9], {
        isAlt: idx % 2 === 1,
        wrapCols: [3, 5, 7, 10],
        statusCol: 8,
      });
    });
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
