"use client";

import { GraduationCap, Plus, Trash2, X } from "lucide-react";
import React, { useEffect, useState } from "react";
import { CouiSelect } from "@/components/CouiPrimitives";
import { formatTeacherClassLabel } from "@/lib/attendance-rules";
import { splitClassesByContext } from "@/lib/teacher-role-sync";
import type {
  SchoolClassOverviewItem,
  SessionContext,
  TeacherClass,
  TeacherProfile,
  TeacherRole,
} from "@/lib/types";

interface AdminTeacherClassesModalProps {
  teacher: TeacherProfile;
  assignedClasses: TeacherClass[];
  schoolClassesOverview: SchoolClassOverviewItem[];
  onClose: () => void;
  onUpdated: (message: string) => void;
}

const ROLE_LABEL: Record<TeacherRole, string> = {
  HOMEROOM: "Wali Kelas",
  SUBJECT: "Guru Bidang",
  BOTH: "Wali Kelas & Bidang",
};

export function AdminTeacherClassesModal({
  teacher,
  assignedClasses,
  schoolClassesOverview,
  onClose,
  onUpdated,
}: AdminTeacherClassesModalProps) {
  const [contextType, setContextType] = useState<SessionContext>("SUBJECT");
  const [schoolClassId, setSchoolClassId] = useState(
    schoolClassesOverview[0]?.schoolClass.id ?? ""
  );
  const [subjectName, setSubjectName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [conflictTeacherName, setConflictTeacherName] = useState<string | null>(
    null
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const { homeroom, subject } = splitClassesByContext(assignedClasses);
  const selectedOverview = schoolClassesOverview.find(
    (c) => c.schoolClass.id === schoolClassId
  );
  const existingHomeroomHolder = selectedOverview?.assignedTeachers.find(
    (t) => t.contextType === "HOMEROOM"
  );

  async function submitAssignment(replaceExistingHomeroom: boolean) {
    if (!schoolClassId) {
      setErrorMsg("Pilih kelas terlebih dahulu.");
      return;
    }
    if (contextType === "SUBJECT" && !subjectName.trim()) {
      setErrorMsg("Isi nama mata pelajaran untuk Guru Bidang.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/admin/teachers/${encodeURIComponent(teacher.id)}/classes`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            schoolClassId,
            contextType,
            subjectName: contextType === "SUBJECT" ? subjectName.trim() : null,
            replaceExistingHomeroom,
          }),
        }
      );
      const json = (await res.json()) as {
        error?: string;
        conflict?: string;
        roleType?: TeacherRole;
        existingHomeroomTeacher?: { name: string };
      };

      if (res.status === 409 && json.conflict === "HOMEROOM_OCCUPIED") {
        setConflictTeacherName(json.existingHomeroomTeacher?.name ?? "guru lain");
        setErrorMsg(json.error ?? "Kelas ini sudah memiliki Wali Kelas.");
        return;
      }

      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal menambahkan penugasan kelas.");
        return;
      }

      setConflictTeacherName(null);
      setSubjectName("");
      const nextRole = json.roleType ? ROLE_LABEL[json.roleType] : "";
      onUpdated(
        `Penugasan kelas ${teacher.name} diperbarui${nextRole ? ` (peran: ${nextRole})` : ""}.`
      );
    } catch {
      setErrorMsg("Koneksi ke server terputus.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemove(tc: TeacherClass) {
    setRemovingId(tc.id);
    setErrorMsg(null);
    setConflictTeacherName(null);
    try {
      const res = await fetch(
        `/api/admin/teachers/${encodeURIComponent(teacher.id)}/classes?teacherClassId=${encodeURIComponent(tc.id)}`,
        { method: "DELETE" }
      );
      const json = (await res.json()) as {
        error?: string;
        message?: string;
        roleType?: TeacherRole;
      };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal mencabut penugasan kelas.");
        return;
      }
      const nextRole = json.roleType ? ROLE_LABEL[json.roleType] : "";
      onUpdated(
        `${json.message ?? "Penugasan dicabut."}${nextRole ? ` (peran: ${nextRole})` : ""}`
      );
    } catch {
      setErrorMsg("Koneksi ke server terputus.");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--coui-scrim)] p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-[24px] border border-[var(--coui-glass-border)] bg-[var(--md-surface-container)] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--md-outline-variant)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]">
              <GraduationCap className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-bold tracking-[-0.01em]">
                Atur Kelas &amp; Peran Guru
              </h3>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                {teacher.name} · Peran saat ini:{" "}
                <strong className="text-[var(--md-primary)]">
                  {ROLE_LABEL[teacher.role_type]}
                </strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="grid h-8 w-8 place-items-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Current Assignments */}
          <div className="space-y-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--md-on-surface-variant)]">
                Sesi Wali Kelas ({homeroom.length})
              </p>
              {homeroom.length === 0 ? (
                <p className="mt-1 text-xs text-[var(--md-on-surface-variant)]">
                  Tidak memegang peran Wali Kelas.
                </p>
              ) : (
                <div className="mt-1.5 space-y-1.5">
                  {homeroom.map((tc) => (
                    <div
                      key={tc.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-2 text-xs"
                    >
                      <span className="font-semibold">
                        {formatTeacherClassLabel(tc)}
                      </span>
                      <button
                        type="button"
                        disabled={removingId === tc.id}
                        onClick={() => handleRemove(tc)}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--jh-danger-line)] bg-[var(--md-surface-container)] px-2.5 py-1 text-[11px] font-semibold text-[var(--jh-danger-fg)] hover:bg-[var(--jh-danger-bg)] disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        {removingId === tc.id ? "Menghapus..." : "Lepas"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--md-on-surface-variant)]">
                Sesi Guru Bidang ({subject.length})
              </p>
              {subject.length === 0 ? (
                <p className="mt-1 text-xs text-[var(--md-on-surface-variant)]">
                  Belum ada penugasan Guru Bidang.
                </p>
              ) : (
                <div className="mt-1.5 space-y-1.5">
                  {subject.map((tc) => (
                    <div
                      key={tc.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-2 text-xs"
                    >
                      <span className="font-semibold">
                        {formatTeacherClassLabel(tc)}
                      </span>
                      <button
                        type="button"
                        disabled={removingId === tc.id}
                        onClick={() => handleRemove(tc)}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--jh-danger-line)] bg-[var(--md-surface-container)] px-2.5 py-1 text-[11px] font-semibold text-[var(--jh-danger-fg)] hover:bg-[var(--jh-danger-bg)] disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        {removingId === tc.id ? "Menghapus..." : "Lepas"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Add Assignment Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitAssignment(false);
            }}
            className="space-y-3 border-t border-[var(--md-outline-variant)] pt-4"
          >
            <p className="text-xs font-bold">Tambah / Ubah Penugasan</p>

            <div className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-1">
              {(["HOMEROOM", "SUBJECT"] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    setContextType(type);
                    setConflictTeacherName(null);
                    setErrorMsg(null);
                  }}
                  className={`min-h-[36px] rounded-full text-xs font-semibold transition ${
                    contextType === type
                      ? "bg-[var(--md-primary)] text-white"
                      : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                  }`}
                >
                  {type === "HOMEROOM" ? "Wali Kelas" : "Guru Bidang"}
                </button>
              ))}
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--md-on-surface-variant)]">
                Kelas Sekolah
              </label>
              <CouiSelect
                ariaLabel="Kelas Sekolah"
                value={schoolClassId}
                onChange={(nextId) => {
                  setSchoolClassId(nextId);
                  setConflictTeacherName(null);
                  setErrorMsg(null);
                }}
                options={schoolClassesOverview.map((cls) => ({
                  value: cls.schoolClass.id,
                  label: `Kelas ${cls.schoolClass.class_name}`,
                }))}
              />
              {contextType === "HOMEROOM" &&
                existingHomeroomHolder &&
                existingHomeroomHolder.teacherId !== teacher.id && (
                  <p className="mt-1 text-[11px] font-medium text-amber-800">
                    Saat ini dipegang oleh {existingHomeroomHolder.teacherName}.
                  </p>
                )}
            </div>

            {contextType === "SUBJECT" && (
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[var(--md-on-surface-variant)]">
                  Nama Mata Pelajaran
                </label>
                <input
                  type="text"
                  required
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="Contoh: Matematika, PJOK, PAI"
                  className="jh-input text-xs"
                />
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl border border-[var(--jh-danger-line)] bg-[var(--jh-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--jh-danger-fg)]">
                {errorMsg}
              </div>
            )}

            <p className="text-[11px] text-[var(--md-on-surface-variant)]">
              Peran guru otomatis diperbarui menjadi <strong>Wali Kelas</strong>,{" "}
              <strong>Guru Bidang</strong>, atau{" "}
              <strong>Wali Kelas &amp; Bidang</strong> sesuai daftar di atas.
            </p>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
              {conflictTeacherName && contextType === "HOMEROOM" && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => submitAssignment(true)}
                  className="min-h-[40px] w-full rounded-full bg-amber-600 px-4 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50 sm:w-auto"
                >
                  {submitting
                    ? "Memindahkan..."
                    : `Ganti ${conflictTeacherName}`}
                </button>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full bg-[var(--md-primary)] px-5 text-xs font-semibold text-white disabled:opacity-50 sm:w-auto"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {submitting ? "Menyimpan..." : "Simpan Penugasan"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
