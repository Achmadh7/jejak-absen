import type {
  BarcodeFormat,
  HistoricalStudentRecord,
  SchoolClass,
  StudentMutationTag,
  StudentRecord,
} from "@/lib/types";
import { normalizeIndonesianPhone } from "@/lib/whatsapp";

export interface AdminCreateStudentInput {
  school_class_id?: string;
  nis?: string;
  full_name?: string;
  barcode_format?: BarcodeFormat;
  parent_name?: string | null;
  parent_wa_number?: string | null;
}

export interface AdminUpdateStudentInput {
  full_name?: string;
  nis?: string;
  barcode_format?: BarcodeFormat;
  parent_name?: string | null;
  parent_wa_number?: string | null;
  is_active?: boolean;
  target_school_class_id?: string;
}

export function buildAdminStudentInsertPayload(
  input: AdminCreateStudentInput,
  schoolClass: Pick<SchoolClass, "id" | "grade_level">
):
  | { ok: false; error: string }
  | {
      ok: true;
      payload: {
        teacher_id: null;
        class_id: null;
        school_class_id: string;
        grade_level: number;
        nis: string;
        full_name: string;
        barcode_value: string;
        barcode_format: BarcodeFormat;
        parent_name: string;
        parent_wa_number: string;
        is_active: boolean;
      };
    } {
  const nis = input.nis?.trim() ?? "";
  const fullName = input.full_name?.trim() ?? "";

  if (!nis || !fullName) {
    return {
      ok: false,
      error: "NIS dan Nama Lengkap siswa wajib diisi.",
    };
  }

  const barcodeFormat: BarcodeFormat =
    input.barcode_format === "CODE_128" ? "CODE_128" : "QR_CODE";
  const normalizedWa = normalizeIndonesianPhone(input.parent_wa_number);

  return {
    ok: true,
    payload: {
      teacher_id: null,
      class_id: null,
      school_class_id: schoolClass.id,
      grade_level: schoolClass.grade_level,
      nis,
      full_name: fullName,
      barcode_value: `STD:${nis}`,
      barcode_format: barcodeFormat,
      parent_name: input.parent_name?.trim() || "",
      parent_wa_number: normalizedWa || input.parent_wa_number?.trim() || "",
      is_active: true,
    },
  };
}

export function buildAdminStudentUpdatePatch(
  input: AdminUpdateStudentInput,
  targetClass?: Pick<SchoolClass, "id" | "grade_level"> | null
):
  | { ok: false; error: string }
  | { ok: true; patch: Record<string, string | number | boolean | null> } {
  const patch: Record<string, string | number | boolean | null> = {};

  if (typeof input.full_name === "string") {
    const trimmed = input.full_name.trim();
    if (!trimmed) {
      return { ok: false, error: "Nama lengkap siswa tidak boleh kosong." };
    }
    patch.full_name = trimmed;
  }

  if (typeof input.nis === "string") {
    const trimmedNis = input.nis.trim();
    if (!trimmedNis) {
      return { ok: false, error: "NIS siswa tidak boleh kosong." };
    }
    patch.nis = trimmedNis;
    patch.barcode_value = `STD:${trimmedNis}`;
  }

  if (input.barcode_format === "QR_CODE" || input.barcode_format === "CODE_128") {
    patch.barcode_format = input.barcode_format;
  }

  if (input.parent_name !== undefined) {
    patch.parent_name = input.parent_name?.trim() || "";
  }

  if (input.parent_wa_number !== undefined) {
    const normalizedWa = normalizeIndonesianPhone(input.parent_wa_number);
    patch.parent_wa_number = normalizedWa || input.parent_wa_number?.trim() || "";
  }

  if (typeof input.is_active === "boolean") {
    patch.is_active = input.is_active;
  }

  if (targetClass) {
    patch.school_class_id = targetClass.id;
    patch.grade_level = targetClass.grade_level;
    patch.class_id = null;
  }

  if (Object.keys(patch).length === 0) {
    return {
      ok: false,
      error: "Tidak ada perubahan data siswa yang dikirim.",
    };
  }

  return { ok: true, patch };
}

export function formatStudentConstraintError(
  message: string,
  nis?: string
): string {
  if (message.includes("uq_students_school_class_nis")) {
    return nis
      ? `NIS ${nis} sudah dipakai oleh siswa lain di kelas tujuan.`
      : "NIS tersebut sudah dipakai oleh siswa lain di kelas tujuan.";
  }
  if (message.includes("uq_students_barcode_value")) {
    return nis
      ? `NIS / barcode STD:${nis} sudah terdaftar pada siswa lain di sekolah.`
      : "NIS / barcode siswa sudah terdaftar di sekolah.";
  }
  return message;
}

export function getStudentMutationTag(
  student: Pick<StudentRecord, "is_active" | "school_class_id">,
  currentSchoolClassIds: string[]
): StudentMutationTag | null {
  if (!student.is_active) return "Keluar";
  if (!currentSchoolClassIds.includes(student.school_class_id)) {
    return "Pindah Kelas";
  }
  return null;
}

export function toHistoricalStudents(
  fetchedStudents: StudentRecord[],
  currentSchoolClassIds: string[]
): HistoricalStudentRecord[] {
  const result: HistoricalStudentRecord[] = [];
  for (const stu of fetchedStudents) {
    const tag = getStudentMutationTag(stu, currentSchoolClassIds);
    if (tag) {
      result.push({
        ...stu,
        mutation_tag: tag,
      });
    }
  }
  return result.sort((a, b) => a.full_name.localeCompare(b.full_name, "id"));
}
