import type { SupabaseClient } from "@supabase/supabase-js";
import type { SessionContext, TeacherClass, TeacherRole } from "@/lib/types";

export interface DerivedTeacherRole {
  roleType: TeacherRole;
  homeroomClassName: string | null;
  homeroomGrade: number | null;
}

/**
 * Computes canonical teachers.role_type and homeroom metadata from a teacher's
 * current teacher_classes assignments.
 */
export function computeTeacherRoleFromClasses(
  classes: ReadonlyArray<
    Pick<TeacherClass, "context_type" | "class_name" | "grade_level">
  >,
  fallbackRole: TeacherRole = "SUBJECT"
): DerivedTeacherRole {
  const homeroom = classes.find((c) => c.context_type === "HOMEROOM") ?? null;
  const hasSubject = classes.some((c) => c.context_type === "SUBJECT");

  let roleType: TeacherRole = fallbackRole;
  if (homeroom && hasSubject) {
    roleType = "BOTH";
  } else if (homeroom) {
    roleType = "HOMEROOM";
  } else if (hasSubject) {
    roleType = "SUBJECT";
  }

  return {
    roleType,
    homeroomClassName: homeroom ? homeroom.class_name : null,
    homeroomGrade: homeroom ? homeroom.grade_level : null,
  };
}

/**
 * Groups a teacher's class assignments into HOMEROOM and SUBJECT lists
 * for consistent separated rendering across Web Admin screens.
 */
export function splitClassesByContext<T extends { context_type: SessionContext }>(
  classes: ReadonlyArray<T>
): { homeroom: T[]; subject: T[] } {
  const homeroom: T[] = [];
  const subject: T[] = [];
  for (const item of classes) {
    if (item.context_type === "HOMEROOM") homeroom.push(item);
    else subject.push(item);
  }
  return { homeroom, subject };
}

/**
 * Recomputes and persists teachers.role_type, homeroom_class_name, and homeroom_grade
 * after any admin assignment change. Uses service-role client.
 */
export async function syncTeacherRoleInDb(
  adminClient: SupabaseClient,
  teacherId: string,
  fallbackRole: TeacherRole = "SUBJECT"
): Promise<{ ok: true; derived: DerivedTeacherRole } | { ok: false; error: string }> {
  const { data: rows, error: fetchErr } = await adminClient
    .from("teacher_classes")
    .select("context_type, class_name, grade_level")
    .eq("teacher_id", teacherId);

  if (fetchErr) {
    return { ok: false, error: fetchErr.message };
  }

  const derived = computeTeacherRoleFromClasses(
    (rows as Array<Pick<TeacherClass, "context_type" | "class_name" | "grade_level">>) ?? [],
    fallbackRole
  );

  const { error: updErr } = await adminClient
    .from("teachers")
    .update({
      role_type: derived.roleType,
      homeroom_class_name: derived.homeroomClassName,
      homeroom_grade: derived.homeroomGrade,
    })
    .eq("id", teacherId);

  if (updErr) {
    return { ok: false, error: updErr.message };
  }

  return { ok: true, derived };
}

/**
 * Safely deletes a teacher_classes row without cascading away students or attendance history.
 * - Blocks deletion with 409 if attendance_sessions still reference this row.
 * - Nulls out nullable students.class_id references before deleting.
 */
export async function safeDeleteTeacherClass(
  adminClient: SupabaseClient,
  teacherClassId: string
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const { count: sessionCount, error: sesErr } = await adminClient
    .from("attendance_sessions")
    .select("id", { count: "exact", head: true })
    .eq("class_id", teacherClassId);

  if (sesErr) {
    return { ok: false, status: 500, error: sesErr.message };
  }

  if ((sessionCount ?? 0) > 0) {
    return {
      ok: false,
      status: 409,
      error: `Penugasan ini sudah memiliki ${sessionCount} sesi absensi. Penghapusan otomatis ditahan agar riwayat absensi tidak ikut terhapus.`,
    };
  }

  // Detach nullable students.class_id so CASCADE never removes student master records
  const { error: detachErr } = await adminClient
    .from("students")
    .update({ class_id: null })
    .eq("class_id", teacherClassId);

  if (detachErr) {
    return { ok: false, status: 500, error: detachErr.message };
  }

  const { error: delErr } = await adminClient
    .from("teacher_classes")
    .delete()
    .eq("id", teacherClassId);

  if (delErr) {
    return { ok: false, status: 500, error: delErr.message };
  }

  return { ok: true };
}
