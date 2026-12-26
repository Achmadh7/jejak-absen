import { isValidIsoDate } from "@/lib/parent-registration";
import type { SchoolAnnouncementCategory } from "@/lib/types";

export const TEACHER_ANNOUNCEMENT_CATEGORIES: SchoolAnnouncementCategory[] = [
  "TUGAS",
  "INFO",
  "KEGIATAN",
  "PENTING",
];

export interface CreateTeacherAnnouncementPayload {
  classId?: string;
  title?: string;
  body?: string;
  category?: string;
  dueDate?: string | null;
}

export interface ValidatedTeacherAnnouncement {
  classId: string;
  title: string;
  body: string;
  category: SchoolAnnouncementCategory;
  dueDate: string | null;
}

export function validateTeacherAnnouncementInput(
  input: CreateTeacherAnnouncementPayload
): { ok: true; data: ValidatedTeacherAnnouncement } | { ok: false; error: string } {
  const classId = input.classId?.trim() ?? "";
  if (!classId) {
    return { ok: false, error: "Pilih kelas tujuan terlebih dahulu." };
  }

  const title = input.title?.trim() ?? "";
  if (title.length < 3 || title.length > 120) {
    return {
      ok: false,
      error: "Judul harus antara 3 hingga 120 karakter.",
    };
  }

  const body = input.body?.trim() ?? "";
  if (body.length < 5 || body.length > 1000) {
    return {
      ok: false,
      error: "Isi pesan harus antara 5 hingga 1000 karakter.",
    };
  }

  const rawCategory = (input.category?.trim().toUpperCase() || "INFO") as SchoolAnnouncementCategory;
  if (!TEACHER_ANNOUNCEMENT_CATEGORIES.includes(rawCategory)) {
    return {
      ok: false,
      error: "Kategori guru hanya boleh Tugas, Info, Kegiatan, atau Penting.",
    };
  }

  const rawDueDate = input.dueDate?.trim() ?? "";
  let dueDate: string | null = null;
  if (rawDueDate) {
    if (!isValidIsoDate(rawDueDate)) {
      return {
        ok: false,
        error: "Format tanggal tenggat tidak valid (YYYY-MM-DD).",
      };
    }
    dueDate = rawDueDate;
  }

  return {
    ok: true,
    data: { classId, title, body, category: rawCategory, dueDate },
  };
}
