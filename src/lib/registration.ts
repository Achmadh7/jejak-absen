import { timingSafeEqual } from "node:crypto";
import {
  formatCanonicalClassName,
  normalizeClassKey,
  parseLoginIdentifier,
} from "@/lib/attendance-rules";
import type { SessionContext, TeacherRole } from "@/lib/types";

export interface RegisterClassInput {
  className?: string;
  gradeLevel?: number;
  subjectName?: string | null;
}

export interface RegisterTeacherPayload {
  name?: string;
  email?: string;
  username?: string;
  password?: string;
  roleCategory?: TeacherRole;
  registrationCode?: string;
  homeroomClass?: RegisterClassInput | null;
  subjectClasses?: RegisterClassInput[];
}

export interface ValidatedClassAssignment {
  className: string;
  gradeLevel: number;
  subjectName: string | null;
  contextType: SessionContext;
}

export interface ValidatedTeacherRegistration {
  name: string;
  email: string;
  username: string;
  password: string;
  roleCategory: TeacherRole;
  homeroomClassName: string | null;
  homeroomGrade: number | null;
  assignments: ValidatedClassAssignment[];
}

export function resolveGradeLevel(className: string, provided?: number): number | null {
  if (typeof provided === "number" && Number.isInteger(provided) && provided >= 1 && provided <= 6) {
    return provided;
  }
  const digit = Number.parseInt(className.replace(/[^\d]/g, "").slice(0, 1), 10);
  return digit >= 1 && digit <= 6 ? digit : null;
}

export function verifyRegistrationCode(
  providedCode: string | undefined,
  expectedCode: string | undefined
): { ok: true } | { ok: false; status: number; error: string } {
  const expected = expectedCode?.trim() ?? "";
  if (!expected) {
    return {
      ok: false,
      status: 503,
      error: "Kode pendaftaran sekolah belum dikonfigurasi di server.",
    };
  }

  const provided = providedCode?.trim() ?? "";
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return {
      ok: false,
      status: 403,
      error: "Kode sekolah tidak valid. Hubungi admin sekolah.",
    };
  }

  return { ok: true };
}

export function validateTeacherRegistrationInput(
  body: RegisterTeacherPayload
): { ok: true; data: ValidatedTeacherRegistration } | { ok: false; error: string } {
  const name = body.name?.trim() ?? "";
  if (name.length < 2) {
    return { ok: false, error: "Nama lengkap guru minimal 2 karakter." };
  }

  const parsedEmail = parseLoginIdentifier(body.email ?? "");
  if (!parsedEmail.valid || parsedEmail.kind !== "email") {
    return { ok: false, error: "Format email tidak valid." };
  }

  const parsedUsername = parseLoginIdentifier(body.username ?? "");
  if (
    !parsedUsername.valid ||
    parsedUsername.kind !== "username" ||
    parsedUsername.normalized.length < 12
  ) {
    return {
      ok: false,
      error:
        "Username minimal 12 karakter, boleh memakai spasi, dan tidak boleh menggunakan @.",
    };
  }

  const password = body.password ?? "";
  if (password.length < 6) {
    return { ok: false, error: "Kata sandi minimal 6 karakter." };
  }

  const roleCategory = body.roleCategory;
  if (roleCategory !== "HOMEROOM" && roleCategory !== "SUBJECT" && roleCategory !== "BOTH") {
    return { ok: false, error: "Pilih kategori guru: Wali Kelas, Guru Bidang, atau Keduanya." };
  }

  const assignments: ValidatedClassAssignment[] = [];
  let homeroomClassName: string | null = null;
  let homeroomGrade: number | null = null;

  if (roleCategory === "HOMEROOM" || roleCategory === "BOTH") {
    const rawName = body.homeroomClass?.className?.trim() ?? "";
    const key = normalizeClassKey(rawName);
    const grade = resolveGradeLevel(rawName, body.homeroomClass?.gradeLevel);
    if (!key || !grade) {
      return {
        ok: false,
        error: "Isi kelas Wali Kelas secara valid (contoh: 4A dengan tingkat 1 sampai 6).",
      };
    }
    homeroomClassName = formatCanonicalClassName(rawName);
    homeroomGrade = grade;
    assignments.push({
      className: homeroomClassName,
      gradeLevel: grade,
      subjectName: null,
      contextType: "HOMEROOM",
    });
  }

  if (roleCategory === "SUBJECT" || roleCategory === "BOTH") {
    const rawSubjects = body.subjectClasses ?? [];
    if (rawSubjects.length === 0) {
      return {
        ok: false,
        error: "Tambahkan minimal satu kelas & mata pelajaran untuk Guru Bidang.",
      };
    }

    const seen = new Set<string>();
    for (const item of rawSubjects) {
      const rawClass = item.className?.trim() ?? "";
      const key = normalizeClassKey(rawClass);
      const subject = item.subjectName?.trim() ?? "";
      const grade = resolveGradeLevel(rawClass, item.gradeLevel);
      if (!key || !grade || !subject) {
        return {
          ok: false,
          error: "Setiap baris Guru Bidang wajib memiliki nama kelas (tingkat 1-6) dan mata pelajaran.",
        };
      }
      const dedupeKey = `${key}::${subject.toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      assignments.push({
        className: formatCanonicalClassName(rawClass),
        gradeLevel: grade,
        subjectName: subject,
        contextType: "SUBJECT",
      });
    }
  }

  return {
    ok: true,
    data: {
      name,
      email: parsedEmail.normalized,
      username: parsedUsername.normalized,
      password,
      roleCategory,
      homeroomClassName,
      homeroomGrade,
      assignments,
    },
  };
}
