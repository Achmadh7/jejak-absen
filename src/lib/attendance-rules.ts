import type {
  AttendanceLog,
  AttendanceStatus,
  BarcodeFormat,
  ClassAttendanceSummary,
  SessionContext,
  StudentRecord,
} from "@/lib/types";

export const STATUS_LABELS: Record<AttendanceStatus, string> = {
  H: "Hadir",
  T: "Terlambat",
  S: "Sakit",
  I: "Izin",
  A: "Alpa",
};

/**
 * Extracts normalized barcode value or student NIS from a scanned string.
 * Supports static "STD:<NIS>" format as well as bare NIS strings.
 */
export function parseStudentBarcode(rawInput: string): {
  valid: boolean;
  normalizedBarcode: string;
  nisCandidate: string;
} {
  const cleaned = rawInput.trim().replace(/[\r\n\t]+/g, "");
  if (!cleaned) {
    return { valid: false, normalizedBarcode: "", nisCandidate: "" };
  }

  const upper = cleaned.toUpperCase();
  if (upper.startsWith("STD:")) {
    const nisPart = cleaned.slice(4).trim();
    if (!nisPart || nisPart.length < 3 || /\s/.test(nisPart)) {
      return { valid: false, normalizedBarcode: "", nisCandidate: "" };
    }
    return {
      valid: true,
      normalizedBarcode: `STD:${nisPart}`,
      nisCandidate: nisPart,
    };
  }

  if (/^[A-Za-z0-9._-]{3,32}$/.test(cleaned)) {
    return {
      valid: true,
      normalizedBarcode: `STD:${cleaned}`,
      nisCandidate: cleaned,
    };
  }

  return { valid: false, normalizedBarcode: "", nisCandidate: "" };
}

/**
 * Parses "HH:MM" time into minutes since midnight. Defaults to 07:15 (435).
 */
export function parseCutoffMinutes(cutoffTime: string): number {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(cutoffTime.trim());
  if (!match) {
    return 7 * 60 + 15;
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Determines attendance status from current local minutes and teacher context.
 * Homeroom teachers use cutoff (Hadir vs Terlambat). Subject teachers always record Hadir.
 */
export function determineScanStatusFromMinutes(
  currentMinutes: number,
  lateCutoffTime: string,
  contextType: SessionContext
): "H" | "T" {
  if (contextType === "SUBJECT") {
    return "H";
  }
  const cutoff = parseCutoffMinutes(lateCutoffTime);
  return currentMinutes <= cutoff ? "H" : "T";
}

/**
 * Returns minutes since midnight in Asia/Jakarta (WIB) or specified IANA timeZone.
 */
export function getMinutesInTimeZone(
  date: Date,
  timeZone = "Asia/Jakarta"
): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return (hour % 24) * 60 + minute;
}

/**
 * Returns YYYY-MM-DD in Asia/Jakarta (WIB) so Indonesia school days never shift at UTC midnight.
 */
export function getDateStringInTimeZone(
  date: Date = new Date(),
  timeZone = "Asia/Jakarta"
): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export function determineScanStatus(
  now: Date,
  lateCutoffTime: string,
  contextType: SessionContext,
  timeZone = "Asia/Jakarta"
): "H" | "T" {
  const minutes = getMinutesInTimeZone(now, timeZone);
  return determineScanStatusFromMinutes(minutes, lateCutoffTime, contextType);
}

export function calculateClassSummary(
  students: Pick<StudentRecord, "id" | "is_active">[],
  logs: Pick<AttendanceLog, "student_id" | "status">[]
): ClassAttendanceSummary {
  const activeIds = new Set(students.filter((s) => s.is_active).map((s) => s.id));
  const latestByStudent = new Map<string, AttendanceStatus>();

  for (const log of logs) {
    if (activeIds.has(log.student_id)) {
      latestByStudent.set(log.student_id, log.status);
    }
  }

  let hadirCount = 0;
  let terlambatCount = 0;
  let sakitCount = 0;
  let izinCount = 0;
  let alpaCount = 0;

  for (const status of latestByStudent.values()) {
    if (status === "H") hadirCount++;
    else if (status === "T") terlambatCount++;
    else if (status === "S") sakitCount++;
    else if (status === "I") izinCount++;
    else if (status === "A") alpaCount++;
  }

  const totalStudents = activeIds.size;
  const recordedCount = latestByStudent.size;
  const unrecordedCount = Math.max(0, totalStudents - recordedCount);
  const presentPercentage =
    totalStudents > 0
      ? Math.round(((hadirCount + terlambatCount) / totalStudents) * 100)
      : 0;

  return {
    totalStudents,
    recordedCount,
    unrecordedCount,
    hadirCount,
    terlambatCount,
    sakitCount,
    izinCount,
    alpaCount,
    presentPercentage,
  };
}

export interface CsvStudentRow {
  nis: string;
  full_name: string;
  class_name: string;
  grade_level: number;
  parent_name: string;
  parent_wa_number: string;
  barcode_format: BarcodeFormat;
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

/**
 * Parses CSV or semicolon-delimited student roster imports.
 * Supported columns: nis, full_name (or nama), grade_level (or kelas/tingkat), parent_name, parent_wa_number, barcode_format.
 */
export function parseStudentsCsv(
  csvText: string,
  defaultGrade = 1
): { rows: CsvStudentRow[]; errors: string[] } {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { rows: [], errors: ["File CSV kosong."] };
  }

  const firstLine = lines[0];
  const delimiter =
    (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0)
      ? ";"
      : ",";

  const rawHeaders = splitDelimitedLine(firstLine, delimiter).map((h) =>
    h.toLowerCase().replace(/[^a-z0-9_]/g, "")
  );

  const hasHeader =
    rawHeaders.includes("nis") ||
    rawHeaders.includes("full_name") ||
    rawHeaders.includes("nama") ||
    rawHeaders.includes("namasiswa");

  const startIndex = hasHeader ? 1 : 0;

  const colIndex = {
    nis: hasHeader ? rawHeaders.findIndex((h) => h === "nis") : 0,
    full_name: hasHeader
      ? rawHeaders.findIndex((h) =>
          ["full_name", "nama", "namasiswa", "name"].includes(h)
        )
      : 1,
    class_name: hasHeader
      ? rawHeaders.findIndex((h) =>
          ["class_name", "namakelas", "rombel", "kelas_nama"].includes(h)
        )
      : -1,
    grade_level: hasHeader
      ? rawHeaders.findIndex((h) =>
          ["grade_level", "grade", "kelas", "tingkat"].includes(h)
        )
      : 2,
    parent_name: hasHeader
      ? rawHeaders.findIndex((h) =>
          ["parent_name", "orangtua", "wali", "namaorangtua"].includes(h)
        )
      : 3,
    parent_wa_number: hasHeader
      ? rawHeaders.findIndex((h) =>
          ["parent_wa_number", "wa", "nowa", "whatsapp", "hp", "telepon"].includes(h)
        )
      : 4,
    barcode_format: hasHeader
      ? rawHeaders.findIndex((h) => ["barcode_format", "format"].includes(h))
      : 5,
  };

  const rows: CsvStudentRow[] = [];
  const errors: string[] = [];

  for (let i = startIndex; i < lines.length; i++) {
    const cells = splitDelimitedLine(lines[i], delimiter);
    const nis = (colIndex.nis >= 0 ? cells[colIndex.nis] : "")?.trim() ?? "";
    const fullName =
      (colIndex.full_name >= 0 ? cells[colIndex.full_name] : "")?.trim() ?? "";

    if (!nis || !fullName) {
      errors.push(`Baris ${i + 1}: NIS dan Nama Siswa wajib diisi.`);
      continue;
    }

    const rawClass =
      (colIndex.class_name >= 0 ? cells[colIndex.class_name] : "")?.trim() ??
      "";
    const rawGrade =
      colIndex.grade_level >= 0 ? cells[colIndex.grade_level] : "";
    const gradeCandidateSource =
      rawGrade || rawClass;
    const parsedGradeNum = Number.parseInt(
      String(gradeCandidateSource ?? "").replace(/[^\d]/g, ""),
      10
    );
    const grade_level =
      parsedGradeNum >= 1 && parsedGradeNum <= 6 ? parsedGradeNum : defaultGrade;
    const class_name =
      rawClass ||
      (rawGrade && /[a-zA-Z]/.test(rawGrade)
        ? formatCanonicalClassName(rawGrade)
        : "");

    const parent_name =
      (colIndex.parent_name >= 0 ? cells[colIndex.parent_name] : "")?.trim() ??
      "";
    const parent_wa_number =
      (colIndex.parent_wa_number >= 0
        ? cells[colIndex.parent_wa_number]
        : "")?.trim() ?? "";
    const rawFormat =
      (colIndex.barcode_format >= 0
        ? cells[colIndex.barcode_format]
        : ""
      )?.toUpperCase() ?? "";
    const barcode_format: BarcodeFormat =
      rawFormat === "CODE_128" || rawFormat === "CODE128"
        ? "CODE_128"
        : "QR_CODE";

    rows.push({
      nis,
      full_name: fullName,
      class_name,
      grade_level,
      parent_name,
      parent_wa_number,
      barcode_format,
    });
  }

  return { rows, errors };
}

export function normalizeClassKey(className: string): string {
  return className
    .trim()
    .toLowerCase()
    .replace(/^kelas\s*/i, "")
    .replace(/\s+/g, "");
}

export function formatCanonicalClassName(className: string): string {
  const key = normalizeClassKey(className);
  if (!key) return className.trim();
  return `Kelas ${key.toUpperCase()}`;
}

export function formatTeacherClassLabel(tc: {
  class_name: string;
  subject_name: string | null;
  context_type: SessionContext;
}): string {
  if (tc.context_type === "HOMEROOM" && tc.subject_name) {
    return `Wali + ${tc.subject_name}: ${tc.class_name}`;
  }
  if (tc.context_type === "HOMEROOM") {
    return `Wali: ${tc.class_name}`;
  }
  return tc.subject_name
    ? `Bidang ${tc.subject_name}: ${tc.class_name}`
    : `Bidang: ${tc.class_name}`;
}

export function parseLoginIdentifier(rawInput: string): {
  valid: boolean;
  kind: "email" | "username" | "invalid";
  normalized: string;
} {
  const cleaned = rawInput.trim().toLowerCase();
  if (!cleaned || /\s/.test(cleaned)) {
    return { valid: false, kind: "invalid", normalized: "" };
  }

  if (cleaned.includes("@")) {
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned);
    return emailOk
      ? { valid: true, kind: "email", normalized: cleaned }
      : { valid: false, kind: "invalid", normalized: "" };
  }

  if (/^[a-z0-9._-]{2,64}$/.test(cleaned)) {
    return { valid: true, kind: "username", normalized: cleaned };
  }

  return { valid: false, kind: "invalid", normalized: "" };
}

