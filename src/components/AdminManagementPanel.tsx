"use client";

import {
  ArrowRightLeft,
  BookOpen,
  GraduationCap,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  UserMinus,
  UsersRound,
  X,
} from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { AdminStudentModalMode } from "@/components/AdminStudentModal";
import { AdminTableSkeleton } from "@/components/AdminSkeletons";
import { CouiEmptyState, CouiSelect } from "@/components/CouiPrimitives";
import { formatTeacherClassLabel } from "@/lib/attendance-rules";
import { splitClassesByContext } from "@/lib/teacher-role-sync";
import type {
  AdminParentListItem,
  ClassAttendanceSummary,
  SchoolClass,
  SchoolClassOverviewItem,
  StudentRecord,
  TeacherClass,
  TeacherProfile,
  TeacherRole,
} from "@/lib/types";

export type ManagementView = "students" | "teachers";

export interface AdminTeacherManagementItem {
  teacher: TeacherProfile;
  classes: Array<{
    teacherClass: TeacherClass;
    summary: ClassAttendanceSummary;
  }>;
}

interface AdminManagementPanelProps {
  view: ManagementView;
  loading: boolean;
  schoolClassesOverview: SchoolClassOverviewItem[];
  teachers: AdminTeacherManagementItem[];
  selectedSchoolClassId: string;
  onSelectSchoolClassId: (id: string) => void;
  teacherQuery: string;
  onChangeTeacherQuery: (q: string) => void;
  onJumpToTeacher: (teacherName: string) => void;
  parentByStudentId: Map<string, AdminParentListItem>;
  reactivatingId: string | null;
  onOpenStudentModal: (
    mode: AdminStudentModalMode,
    student: StudentRecord | null
  ) => void;
  onReactivateStudent: (student: StudentRecord) => void;
  onManageTeacherClasses: (teacherId: string) => void;
  onOpenParentDetail: (parent: AdminParentListItem) => void;
  onClassCreated: (created: SchoolClass) => void;
}

const ROLE_LABEL: Record<TeacherRole, string> = {
  HOMEROOM: "Wali Kelas",
  SUBJECT: "Guru Bidang",
  BOTH: "Wali Kelas & Bidang",
};

type TeacherRoleFilter = "ALL" | TeacherRole | "UNASSIGNED";

function inferGradeFromName(raw: string, fallback: number): number {
  const digit = raw.match(/[1-6]/)?.[0];
  return digit ? Number(digit) : fallback;
}

export function AdminManagementPanel({
  view,
  loading,
  schoolClassesOverview,
  teachers,
  selectedSchoolClassId,
  onSelectSchoolClassId,
  teacherQuery,
  onChangeTeacherQuery,
  onJumpToTeacher,
  parentByStudentId,
  reactivatingId,
  onOpenStudentModal,
  onReactivateStudent,
  onManageTeacherClasses,
  onOpenParentDetail,
  onClassCreated,
}: AdminManagementPanelProps) {
  const [classQuery, setClassQuery] = useState("");
  const [showInactiveStudents, setShowInactiveStudents] = useState(false);

  const [teacherRoleFilter, setTeacherRoleFilter] =
    useState<TeacherRoleFilter>("ALL");

  const [createClassOpen, setCreateClassOpen] = useState(false);
  const [newClassName, setNewClassName] = useState("");
  const [newGradeLevel, setNewGradeLevel] = useState("1");
  const [creatingClass, setCreatingClass] = useState(false);
  const [createClassError, setCreateClassError] = useState<string | null>(null);

  useEffect(() => {
    if (!createClassOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCreateClassOpen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [createClassOpen]);

  const filteredSchoolClasses = useMemo(() => {
    const q = classQuery.trim().toLowerCase();
    if (!q) return schoolClassesOverview;
    return schoolClassesOverview.filter((item) => {
      if (item.schoolClass.class_name.toLowerCase().includes(q)) return true;
      if (
        item.assignedTeachers.some((t) =>
          t.teacherName.toLowerCase().includes(q)
        )
      ) {
        return true;
      }
      return item.students.some(
        (s) =>
          s.full_name.toLowerCase().includes(q) ||
          s.nis.toLowerCase().includes(q)
      );
    });
  }, [schoolClassesOverview, classQuery]);

  const activeSchoolClass = useMemo(
    () =>
      schoolClassesOverview.find(
        (c) => c.schoolClass.id === selectedSchoolClassId
      ) ??
      filteredSchoolClasses[0] ??
      schoolClassesOverview[0] ??
      null,
    [schoolClassesOverview, selectedSchoolClassId, filteredSchoolClasses]
  );

  const filteredClassStudents = useMemo(() => {
    if (!activeSchoolClass) return [];
    const q = classQuery.trim().toLowerCase();
    if (!q) return activeSchoolClass.students;
    if (activeSchoolClass.schoolClass.class_name.toLowerCase().includes(q)) {
      return activeSchoolClass.students;
    }
    return activeSchoolClass.students.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.barcode_value.toLowerCase().includes(q)
    );
  }, [activeSchoolClass, classQuery]);

  const inactiveClassStudents = useMemo(
    () => activeSchoolClass?.inactiveStudents ?? [],
    [activeSchoolClass]
  );

  const filteredTeachers = useMemo(() => {
    const q = teacherQuery.trim().toLowerCase();
    return teachers.filter((item) => {
      if (teacherRoleFilter === "UNASSIGNED" && item.classes.length > 0) {
        return false;
      }
      if (
        teacherRoleFilter !== "ALL" &&
        teacherRoleFilter !== "UNASSIGNED" &&
        item.teacher.role_type !== teacherRoleFilter
      ) {
        return false;
      }
      if (!q) return true;
      if (item.teacher.name.toLowerCase().includes(q)) return true;
      if (item.teacher.email_prefix.toLowerCase().includes(q)) return true;
      return item.classes.some(
        (c) =>
          c.teacherClass.class_name.toLowerCase().includes(q) ||
          (c.teacherClass.subject_name?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [teachers, teacherRoleFilter, teacherQuery]);

  async function handleCreateClass(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newClassName.trim();
    if (!trimmed) {
      setCreateClassError("Isi nama kelas terlebih dahulu (contoh: 1B).");
      return;
    }

    setCreatingClass(true);
    setCreateClassError(null);
    try {
      const res = await fetch("/api/admin/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          class_name: trimmed,
          grade_level: Number(newGradeLevel),
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        schoolClass?: SchoolClass;
      };
      if (!res.ok || !json.schoolClass) {
        setCreateClassError(json.error ?? "Gagal menambahkan kelas baru.");
        return;
      }
      setCreateClassOpen(false);
      setNewClassName("");
      setNewGradeLevel("1");
      onClassCreated(json.schoolClass);
    } catch {
      setCreateClassError("Koneksi ke server terputus.");
    } finally {
      setCreatingClass(false);
    }
  }

  function jumpToTeacher(name: string) {
    setTeacherRoleFilter("ALL");
    onJumpToTeacher(name);
  }

  const unassignedCount = useMemo(
    () => teachers.filter((t) => t.classes.length === 0).length,
    [teachers]
  );

  return (
    <section className="mt-4">
      {view === "students" ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[310px_minmax(0,1fr)]">
          <div className="md3-card min-w-0 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold">
                <BookOpen
                  className="h-4 w-4 text-[var(--md-primary)]"
                  aria-hidden="true"
                />
                Daftar kelas ({filteredSchoolClasses.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  setCreateClassError(null);
                  setCreateClassOpen(true);
                }}
                className="jh-press inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-[10px] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-2.5 text-xs font-semibold text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Buat kelas
              </button>
            </div>

            <div className="mt-3 flex items-center gap-2 rounded-[10px] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-2">
              <Search
                className="h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)]"
                aria-hidden="true"
              />
              <input
                value={classQuery}
                onChange={(e) => setClassQuery(e.target.value)}
                placeholder="Cari kelas, guru, siswa, atau NIS..."
                className="w-full bg-transparent text-xs outline-none"
              />
            </div>

            {filteredSchoolClasses.length === 0 ? (
              <CouiEmptyState
                title="Kelas tidak ditemukan"
                description="Ubah kata kunci pencarian atau buat kelas baru."
                className="mt-3 px-3 py-6 shadow-none"
              />
            ) : (
              <div className="mt-3 grid max-h-[260px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 lg:max-h-[620px] lg:grid-cols-2">
                {filteredSchoolClasses.map((item) => {
                  const isSelected =
                    activeSchoolClass?.schoolClass.id === item.schoolClass.id;
                  return (
                    <button
                      key={item.schoolClass.id}
                      type="button"
                      onClick={() => onSelectSchoolClassId(item.schoolClass.id)}
                      className={`jh-press rounded-2xl border p-3 text-left transition ${
                        isSelected
                          ? "border-[var(--md-primary)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]"
                          : "border-[var(--md-outline-variant)] bg-[var(--md-surface)] hover:border-[var(--md-primary)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-sm font-bold">
                          Kelas {item.schoolClass.class_name}
                        </span>
                        <span className="rounded-full bg-[var(--md-surface-container)] px-2 py-0.5 text-[10px] font-bold tabular-nums text-[var(--md-on-surface)]">
                          {item.students.length}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[11px] opacity-85">
                        {item.assignedTeachers.find(
                          (t) => t.contextType === "HOMEROOM"
                        )?.teacherName ?? "Belum ada wali"}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="md3-card min-w-0 overflow-hidden">
            {loading && schoolClassesOverview.length === 0 ? (
              <div className="p-4 sm:p-5">
                <AdminTableSkeleton rows={6} cols={5} />
              </div>
            ) : !activeSchoolClass ? (
              <CouiEmptyState
                title="Belum ada kelas dipilih"
                description="Pilih kelas dari daftar samping atau buat kelas baru terlebih dahulu."
                className="py-12 shadow-none"
              />
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EEF1F6] p-4 sm:p-5">
                  <div>
                    <p className="text-xs font-semibold text-[var(--md-on-primary-container)]">
                      Tingkat SD kelas {activeSchoolClass.schoolClass.grade_level}
                    </p>
                    <h3 className="text-lg font-bold tracking-tight">
                      Kelas {activeSchoolClass.schoolClass.class_name} (
                      {activeSchoolClass.students.length} siswa aktif)
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowInactiveStudents((prev) => !prev)}
                      className={`jh-press inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border px-3.5 text-xs font-semibold transition ${
                        showInactiveStudents
                          ? "border-[var(--md-primary)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]"
                          : "border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] text-[var(--md-on-surface)] hover:border-[var(--md-primary)]"
                      }`}
                    >
                      <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                      Siswa keluar ({inactiveClassStudents.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenStudentModal("create", null)}
                      className="jh-press inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] bg-[var(--md-primary)] px-4 text-xs font-semibold text-[var(--md-on-primary)] transition hover:bg-[#BE231B]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Tambah siswa
                    </button>
                  </div>
                </div>

                <div className="border-b border-[#EEF1F6] px-4 py-3 sm:px-5">
                  <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                    Guru pengampu (klik nama untuk atur peran):
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {activeSchoolClass.assignedTeachers.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => jumpToTeacher("")}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] border border-dashed border-[var(--jh-line-strong)] bg-[var(--md-surface)] px-3 text-xs font-semibold text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
                      >
                        <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                        Belum ada guru. Tetapkan di tab Peran Guru
                      </button>
                    ) : (
                      (() => {
                        const roleCounts = new Map<string, number>();
                        for (const row of activeSchoolClass.assignedTeachers) {
                          roleCounts.set(
                            row.teacherId,
                            (roleCounts.get(row.teacherId) ?? 0) + 1
                          );
                        }
                        return activeSchoolClass.assignedTeachers.map(
                          (t, idx) => (
                            <button
                              key={`${t.teacherId}-${t.contextType}-${idx}`}
                              type="button"
                              onClick={() => jumpToTeacher(t.teacherName)}
                              className="jh-press inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--md-secondary-container)] px-2.5 py-1 text-xs font-medium text-[var(--md-on-surface)] transition hover:bg-[var(--md-primary-container)] hover:text-[var(--md-on-primary-container)]"
                            >
                              <strong className="font-semibold text-[var(--md-on-primary-container)]">
                                {t.contextType === "HOMEROOM"
                                  ? "Wali"
                                  : t.subjectName || "Bidang"}
                                :
                              </strong>
                              <span>{t.teacherName}</span>
                              {(roleCounts.get(t.teacherId) ?? 0) > 1 && (
                                <span className="rounded-[4px] bg-white px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--md-on-primary-container)]">
                                  rangkap
                                </span>
                              )}
                            </button>
                          )
                        );
                      })()
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 border-b border-[#EEF1F6] sm:grid-cols-5">
                  <div className="flex items-baseline justify-between border-b border-r border-[#EEF1F6] px-4 py-3 sm:border-b-0">
                    <span className="text-xs text-[var(--md-on-surface-variant)]">Hadir</span>
                    <span className="text-base font-bold tabular-nums text-[var(--jh-ok-fg)]">
                      {activeSchoolClass.todaySummary.hadirCount}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between border-b border-[#EEF1F6] px-4 py-3 sm:border-b-0 sm:border-r">
                    <span className="text-xs text-[var(--md-on-surface-variant)]">Sakit</span>
                    <span className="text-base font-bold tabular-nums text-[var(--jh-info-fg)]">
                      {activeSchoolClass.todaySummary.sakitCount}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between border-b border-r border-[#EEF1F6] px-4 py-3 sm:border-b-0">
                    <span className="text-xs text-[var(--md-on-surface-variant)]">Izin</span>
                    <span className="text-base font-bold tabular-nums text-[var(--jh-violet-fg)]">
                      {activeSchoolClass.todaySummary.izinCount}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between border-b border-[#EEF1F6] px-4 py-3 sm:border-b-0 sm:border-r">
                    <span className="text-xs text-[var(--md-on-surface-variant)]">Alpa</span>
                    <span className="text-base font-bold tabular-nums text-[var(--jh-danger-fg)]">
                      {activeSchoolClass.todaySummary.alpaCount}
                    </span>
                  </div>
                  <div className="col-span-2 flex items-baseline justify-between px-4 py-3 sm:col-span-1">
                    <span className="text-xs text-[var(--md-on-surface-variant)]">Belum scan</span>
                    <span className="text-base font-bold tabular-nums text-[var(--md-on-surface)]">
                      {activeSchoolClass.todaySummary.unrecordedCount}
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left text-xs">
                    <thead className="border-b border-[var(--md-outline-variant)] bg-[#FAFBFD] text-xs font-semibold text-[var(--md-on-surface-variant)]">
                      <tr>
                        <th className="w-12 px-4 py-3">No</th>
                        <th className="px-4 py-3">NIS</th>
                        <th className="px-4 py-3">Nama siswa</th>
                        <th className="px-4 py-3">Barcode statis</th>
                        <th className="px-4 py-3">Kontak orang tua</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF1F6]">
                      {filteredClassStudents.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="p-8 text-center text-[var(--md-on-surface-variant)]"
                          >
                            {activeSchoolClass.students.length === 0
                              ? `Belum ada siswa aktif di Kelas ${activeSchoolClass.schoolClass.class_name}. Tekan Tambah siswa untuk mengisi rombel.`
                              : "Tidak ada siswa yang cocok dengan kata kunci pencarian."}
                          </td>
                        </tr>
                      ) : (
                        filteredClassStudents.map((student, idx) => (
                          <tr key={student.id} className="transition hover:bg-[#FAFBFD]">
                            <td className="px-4 py-3 tabular-nums text-[var(--md-on-surface-variant)]">
                              {idx + 1}
                            </td>
                            <td className="px-4 py-3 font-mono-code text-[var(--md-on-surface-variant)]">
                              {student.nis}
                            </td>
                            <td className="px-4 py-3 font-semibold">
                              {student.full_name}
                            </td>
                            <td className="px-4 py-3 font-mono-code text-xs text-[var(--md-secondary)]">
                              {student.barcode_value}
                            </td>
                            <td className="px-4 py-3 text-[var(--md-on-surface-variant)]">
                              <div>
                                {student.parent_name || "-"}{" "}
                                {student.parent_wa_number
                                  ? `(${student.parent_wa_number})`
                                  : ""}
                              </div>
                              {(() => {
                                const linkedParent = parentByStudentId.get(
                                  student.id
                                );
                                if (!linkedParent) {
                                  return (
                                    <span className="mt-1 inline-flex rounded-[6px] bg-[var(--md-secondary-container)] px-2 py-0.5 text-[11px] font-medium text-[var(--md-on-surface-variant)]">
                                      Belum ada akun wali
                                    </span>
                                  );
                                }
                                return (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenParentDetail(linkedParent)
                                    }
                                    className="mt-1 inline-flex items-center gap-1 rounded-[6px] bg-[var(--md-primary-container)] px-2 py-0.5 text-[11px] font-semibold text-[var(--md-on-primary-container)] transition hover:brightness-95"
                                  >
                                    <UsersRound
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                    {linkedParent.username}
                                  </button>
                                );
                              })()}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenStudentModal("edit", student)
                                  }
                                  title="Edit data siswa"
                                  className="inline-flex min-h-[36px] items-center gap-1 rounded-[8px] px-2.5 text-xs font-semibold text-[var(--md-on-surface)] transition hover:bg-[var(--md-secondary-container)]"
                                >
                                  <Pencil
                                    className="h-3.5 w-3.5 text-[var(--md-primary)]"
                                    aria-hidden="true"
                                  />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenStudentModal("transfer", student)
                                  }
                                  title="Pindah kelas siswa"
                                  className="inline-flex min-h-[36px] items-center gap-1 rounded-[8px] px-2.5 text-xs font-semibold text-[var(--md-on-surface)] transition hover:bg-[var(--md-secondary-container)]"
                                >
                                  <ArrowRightLeft
                                    className="h-3.5 w-3.5 text-[var(--jh-info-fg)]"
                                    aria-hidden="true"
                                  />
                                  Pindah
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenStudentModal("deactivate", student)
                                  }
                                  title="Tandai keluar sekolah"
                                  className="inline-flex min-h-[36px] items-center gap-1 rounded-[8px] px-2.5 text-xs font-semibold text-[var(--jh-danger-fg)] transition hover:bg-[var(--jh-danger-bg)]"
                                >
                                  <UserMinus
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  Keluar
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {showInactiveStudents && (
                  <div className="border-t border-[#EEF1F6] bg-[#FAFBFD] p-4 sm:p-5">
                    <h4 className="text-xs font-bold text-[var(--md-on-surface)]">
                      Siswa keluar / nonaktif · Kelas{" "}
                      {activeSchoolClass.schoolClass.class_name}
                    </h4>
                    <p className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
                      Siswa di bawah tidak muncul di scanner &amp; daftar aktif guru, tetapi riwayat absensinya tetap tersimpan.
                    </p>

                    {inactiveClassStudents.length === 0 ? (
                      <p className="mt-3 text-xs text-[var(--md-on-surface-variant)]">
                        Tidak ada siswa keluar/nonaktif pada kelas ini.
                      </p>
                    ) : (
                      <div className="mt-3 divide-y divide-[#EEF1F6] border-t border-[#EEF1F6]">
                        {inactiveClassStudents.map((stu) => (
                          <div
                            key={stu.id}
                            className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold">
                                {stu.full_name}{" "}
                                <span className="ml-1 rounded-[6px] bg-[var(--jh-danger-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--jh-danger-fg)]">
                                  Keluar
                                </span>
                              </p>
                              <p className="mt-0.5 font-mono-code text-xs text-[var(--md-on-surface-variant)]">
                                NIS {stu.nis} · {stu.barcode_value}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={reactivatingId === stu.id}
                              onClick={() => onReactivateStudent(stu)}
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3 text-xs font-semibold text-[var(--md-on-primary-container)] transition hover:border-[var(--md-primary)] disabled:opacity-50"
                            >
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                              {reactivatingId === stu.id
                                ? "Mengaktifkan..."
                                : "Aktifkan lagi"}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="md3-card min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF1F6] p-4 sm:p-5">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: "ALL", label: `Semua (${teachers.length})` },
                  { key: "HOMEROOM", label: "Wali Kelas" },
                  { key: "SUBJECT", label: "Guru Bidang" },
                  { key: "BOTH", label: "Wali & Bidang" },
                  { key: "UNASSIGNED", label: `Tanpa Kelas (${unassignedCount})` },
                ] as const
              ).map((opt) => {
                const active = teacherRoleFilter === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setTeacherRoleFilter(opt.key)}
                    className={`jh-press min-h-[36px] rounded-[10px] border px-3 text-xs font-semibold transition ${
                      active
                        ? "border-[var(--md-primary)] bg-[var(--md-primary)] text-white"
                        : "border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)] hover:text-[var(--md-on-surface)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex w-full items-center gap-2 rounded-[10px] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-2 sm:w-[270px]">
              <Search
                className="h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)]"
                aria-hidden="true"
              />
              <input
                value={teacherQuery}
                onChange={(e) => onChangeTeacherQuery(e.target.value)}
                placeholder="Cari nama, username, atau kelas..."
                className="w-full bg-transparent text-xs outline-none"
              />
              {teacherQuery && (
                <button
                  type="button"
                  onClick={() => onChangeTeacherQuery("")}
                  aria-label="Hapus pencarian guru"
                  className="text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead className="border-b border-[var(--md-outline-variant)] bg-[#FAFBFD] text-xs font-semibold text-[var(--md-on-surface-variant)]">
                <tr>
                  <th className="px-4 py-3">Guru</th>
                  <th className="px-4 py-3">Peran saat ini</th>
                  <th className="px-4 py-3">Kelas wali</th>
                  <th className="px-4 py-3">Kelas guru bidang</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1F6]">
                {filteredTeachers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="p-8 text-center text-[var(--md-on-surface-variant)]"
                    >
                      Tidak ada guru yang cocok dengan filter atau pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredTeachers.map((item) => {
                    const { homeroom, subject } = splitClassesByContext(
                      item.classes.map((c) => ({
                        ...c.teacherClass,
                        context_type: c.teacherClass.context_type,
                      }))
                    );
                    return (
                      <tr key={item.teacher.id} className="transition hover:bg-[#FAFBFD]">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[var(--md-on-surface)]">
                            {item.teacher.name}
                          </div>
                          <div className="mt-0.5 font-mono-code text-xs text-[var(--md-on-surface-variant)]">
                            @{item.teacher.email_prefix}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center rounded-[6px] bg-[var(--md-secondary-container)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--md-secondary)]">
                            {item.classes.length === 0
                              ? "Belum ada kelas"
                              : ROLE_LABEL[item.teacher.role_type]}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {homeroom.length === 0 ? (
                            <span className="text-[var(--md-on-surface-variant)]">
                              -
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {homeroom.map((tc) => (
                                <span
                                  key={tc.id}
                                  className="inline-flex rounded-[6px] bg-[var(--md-primary-container)] px-2 py-0.5 text-[11px] font-semibold text-[var(--md-on-primary-container)]"
                                >
                                  {formatTeacherClassLabel(tc)}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {subject.length === 0 ? (
                            <span className="text-[var(--md-on-surface-variant)]">
                              -
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {subject.map((tc) => (
                                <span
                                  key={tc.id}
                                  className="inline-flex rounded-[6px] bg-[var(--md-secondary-container)] px-2 py-0.5 text-[11px] font-medium text-[var(--md-on-surface)]"
                                >
                                  {formatTeacherClassLabel(tc)}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              onManageTeacherClasses(item.teacher.id)
                            }
                            className="jh-press inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3.5 text-xs font-semibold text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
                          >
                            <GraduationCap
                              className="h-3.5 w-3.5 text-[var(--md-primary)]"
                              aria-hidden="true"
                            />
                            Atur kelas &amp; peran
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Portal avoids trapping fixed backdrop inside the transformed tab panel. */}
      {createClassOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--coui-scrim)] p-4 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget) setCreateClassOpen(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="create-class-title"
              className="w-full max-w-sm rounded-[20px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] p-5 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#EEF1F6] pb-3.5">
                <div>
                  <h3
                    id="create-class-title"
                    className="text-base font-bold tracking-tight text-[var(--md-on-surface)]"
                  >
                    Buat kelas baru
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                    Tambahkan rombel baru agar dapat diisi siswa dan guru pengampu.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateClassOpen(false)}
                  aria-label="Tutup dialog"
                  className="jh-press grid h-9 w-9 shrink-0 place-items-center rounded-[10px] text-[var(--md-on-surface-variant)] transition hover:bg-[var(--md-surface)] hover:text-[var(--md-on-surface)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleCreateClass} className="mt-4 space-y-3.5">
                <div>
                  <label
                    htmlFor="create-class-name"
                    className="mb-1.5 block text-xs font-semibold text-[var(--md-secondary)]"
                  >
                    Nama kelas
                  </label>
                  <input
                    id="create-class-name"
                    type="text"
                    required
                    autoFocus
                    value={newClassName}
                    onChange={(e) => {
                      const next = e.target.value;
                      setNewClassName(next);
                      setNewGradeLevel((prev) =>
                        String(inferGradeFromName(next, Number(prev)))
                      );
                    }}
                    placeholder="Contoh: 1B, 4C"
                    className="jh-input text-xs"
                  />
                </div>

                <div>
                  <label
                    htmlFor="create-class-grade"
                    className="mb-1.5 block text-xs font-semibold text-[var(--md-secondary)]"
                  >
                    Tingkat kelas (SD 1 sampai 6)
                  </label>
                  <CouiSelect
                    id="create-class-grade"
                    ariaLabel="Tingkat kelas"
                    value={newGradeLevel}
                    onChange={setNewGradeLevel}
                    options={[1, 2, 3, 4, 5, 6].map((g) => ({
                      value: String(g),
                      label: `Kelas ${g}`,
                    }))}
                  />
                </div>

                {createClassError && (
                  <div
                    role="alert"
                    className="rounded-[10px] border border-[var(--jh-danger-line)] bg-[var(--jh-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--jh-danger-fg)]"
                  >
                    {createClassError}
                  </div>
                )}

                <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setCreateClassOpen(false)}
                    className="jh-press min-h-[38px] w-full rounded-[10px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-4 text-xs font-semibold text-[var(--md-on-surface)] transition hover:bg-[var(--md-surface)] sm:w-auto"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={creatingClass}
                    className="jh-press min-h-[38px] w-full rounded-[10px] bg-[var(--md-primary)] px-5 text-xs font-semibold text-white transition hover:bg-[#BE231B] disabled:opacity-50 sm:w-auto"
                  >
                    {creatingClass ? "Menyimpan..." : "Simpan kelas"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
