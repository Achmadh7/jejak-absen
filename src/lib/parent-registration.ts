import { parseLoginIdentifier } from "@/lib/attendance-rules";
import type { LeaveRequestStatus } from "@/lib/types";
import { normalizeIndonesianPhone } from "@/lib/whatsapp";

export interface RegisterParentPayload {
  nis?: string;
  parentWaNumber?: string;
  fullName?: string;
  email?: string;
  username?: string;
  password?: string;
}

export interface ValidatedParentRegistration {
  nis: string;
  parentWaNumber: string;
  fullName: string;
  email: string;
  username: string;
  password: string;
}

export interface CreateLeaveRequestPayload {
  requestDate?: string;
  status?: string;
  reason?: string;
}

export interface ValidatedLeaveRequest {
  requestDate: string;
  status: LeaveRequestStatus;
  reason: string;
}

/**
 * Strictly compares two Indonesian phone numbers after normalization.
 * Returns false if either side is empty or invalid so blank records never match.
 */
export function phonesMatch(
  registeredPhone: string | null | undefined,
  candidatePhone: string | null | undefined
): boolean {
  const a = normalizeIndonesianPhone(registeredPhone);
  const b = normalizeIndonesianPhone(candidatePhone);
  if (!a || !b) return false;
  return a === b;
}

export function validateParentRegistrationInput(
  body: RegisterParentPayload
):
  | { ok: true; data: ValidatedParentRegistration }
  | { ok: false; error: string } {
  const nis = body.nis?.trim() ?? "";
  if (!nis || nis.length < 3 || /\s/.test(nis)) {
    return {
      ok: false,
      error: "Masukkan NIS siswa yang valid (minimal 3 karakter tanpa spasi).",
    };
  }

  const normalizedWa = normalizeIndonesianPhone(body.parentWaNumber);
  if (!normalizedWa) {
    return {
      ok: false,
      error: "Masukkan nomor WhatsApp wali murid yang valid (contoh: 081234567890).",
    };
  }

  const fullName = body.fullName?.trim() ?? "";
  if (fullName.length < 2) {
    return {
      ok: false,
      error: "Nama lengkap wali murid minimal 2 karakter.",
    };
  }

  const parsedEmail = parseLoginIdentifier(body.email ?? "");
  if (!parsedEmail.valid || parsedEmail.kind !== "email") {
    return { ok: false, error: "Format email tidak valid." };
  }

  const parsedUsername = parseLoginIdentifier(body.username ?? "");
  if (
    !parsedUsername.valid ||
    parsedUsername.kind !== "username" ||
    parsedUsername.normalized.length < 4
  ) {
    return {
      ok: false,
      error: "Username minimal 4 karakter, boleh memakai spasi, dan tanpa tanda @.",
    };
  }

  const password = body.password ?? "";
  if (password.length < 6) {
    return { ok: false, error: "Kata sandi minimal 6 karakter." };
  }

  return {
    ok: true,
    data: {
      nis,
      parentWaNumber: normalizedWa,
      fullName,
      email: parsedEmail.normalized,
      username: parsedUsername.normalized,
      password,
    },
  };
}

export function isValidIsoDate(raw: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  const parsed = new Date(`${raw}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === raw;
}

export function validateLeaveRequestInput(
  body: CreateLeaveRequestPayload
): { ok: true; data: ValidatedLeaveRequest } | { ok: false; error: string } {
  const requestDate = body.requestDate?.trim() ?? "";
  if (!isValidIsoDate(requestDate)) {
    return {
      ok: false,
      error: "Format tanggal pengajuan tidak valid (YYYY-MM-DD).",
    };
  }

  const rawStatus = body.status?.trim().toUpperCase() ?? "";
  if (rawStatus !== "S" && rawStatus !== "I") {
    return {
      ok: false,
      error: "Jenis pengajuan hanya boleh Sakit (S) atau Izin (I).",
    };
  }

  const reason = body.reason?.trim() ?? "";
  if (reason.length < 5) {
    return {
      ok: false,
      error: "Alasan/keterangan minimal 5 karakter.",
    };
  }
  if (reason.length > 300) {
    return {
      ok: false,
      error: "Alasan/keterangan maksimal 300 karakter.",
    };
  }

  return {
    ok: true,
    data: {
      requestDate,
      status: rawStatus,
      reason,
    },
  };
}
