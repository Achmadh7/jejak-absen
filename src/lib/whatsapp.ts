import { STATUS_LABELS } from "@/lib/attendance-rules";
import type { AttendanceStatus } from "@/lib/types";

/**
 * Normalizes Indonesian phone numbers to international MSISDN without '+':
 * e.g. "0812-3456-7890" -> "6281234567890", "+62 812 345" -> "62812345".
 * Returns empty string if clearly invalid.
 */
export function normalizeIndonesianPhone(rawPhone: string | null | undefined): string {
  if (!rawPhone) return "";
  let digits = rawPhone.replace(/[^\d]/g, "");
  if (!digits) return "";

  if (digits.startsWith("0")) {
    digits = "62" + digits.slice(1);
  } else if (digits.startsWith("8")) {
    digits = "62" + digits;
  }

  if (digits.length < 10 || digits.length > 15) {
    return "";
  }
  return digits;
}

export interface ParentMessageParams {
  schoolName: string;
  studentName: string;
  classLabel: string;
  status: AttendanceStatus;
  timeText: string;
  dateText: string;
  teacherName: string;
  note?: string | null;
}

export function buildParentWhatsAppMessage(params: ParentMessageParams): string {
  const statusText = STATUS_LABELS[params.status];
  const lines = [
    `Assalamualaikum / Selamat pagi Bapak/Ibu Wali Murid,`,
    `Informasi kehadiran siswa dari ${params.schoolName}:`,
    ``,
    `Nama Siswa: ${params.studentName}`,
    `Kelas/Sesi: ${params.classLabel}`,
    `Tanggal: ${params.dateText}`,
    `Status: ${statusText} (pukul ${params.timeText} WIB)`,
  ];

  if (params.note && params.note.trim()) {
    lines.push(`Keterangan: ${params.note.trim()}`);
  }

  lines.push(``);
  lines.push(`Dicatat oleh ${params.teacherName}. Terima kasih.`);
  return lines.join("\n");
}

export function buildWhatsAppDeepLink(
  rawPhone: string | null | undefined,
  message: string
): string | null {
  const normalized = normalizeIndonesianPhone(rawPhone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
