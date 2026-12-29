"use client";

import { ArrowRightLeft, Pencil, Plus, UserMinus, X } from "lucide-react";
import React, { useEffect, useState } from "react";
import type {
  BarcodeFormat,
  SchoolClassOverviewItem,
  StudentRecord,
} from "@/lib/types";

export type AdminStudentModalMode =
  | "create"
  | "edit"
  | "transfer"
  | "deactivate";

interface AdminStudentModalProps {
  open: boolean;
  mode: AdminStudentModalMode;
  activeClass: SchoolClassOverviewItem | null;
  allClasses: SchoolClassOverviewItem[];
  student: StudentRecord | null;
  onClose: () => void;
  onCompleted: (message: string) => void;
}

export function AdminStudentModal({
  open,
  mode,
  activeClass,
  allClasses,
  student,
  onClose,
  onCompleted,
}: AdminStudentModalProps) {
  const transferChoices = allClasses.filter(
    (c) => c.schoolClass.id !== activeClass?.schoolClass.id
  );

  const [nis, setNis] = useState(() =>
    mode === "create" ? "" : (student?.nis ?? "")
  );
  const [fullName, setFullName] = useState(() =>
    mode === "create" ? "" : (student?.full_name ?? "")
  );
  const [barcodeFormat, setBarcodeFormat] = useState<BarcodeFormat>(() =>
    mode === "create" ? "QR_CODE" : (student?.barcode_format ?? "QR_CODE")
  );
  const [parentName, setParentName] = useState(() =>
    mode === "create" ? "" : (student?.parent_name ?? "")
  );
  const [parentWa, setParentWa] = useState(() =>
    mode === "create" ? "" : (student?.parent_wa_number ?? "")
  );
  const [targetClassId, setTargetClassId] = useState(
    () => transferChoices[0]?.schoolClass.id ?? ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !activeClass) return null;
  if (mode !== "create" && !student) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeClass) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      if (mode === "create") {
        const res = await fetch("/api/admin/students", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            school_class_id: activeClass.schoolClass.id,
            nis,
            full_name: fullName,
            barcode_format: barcodeFormat,
            parent_name: parentName,
            parent_wa_number: parentWa,
          }),
        });
        const json = (await res.json()) as {
          error?: string;
          student?: StudentRecord;
        };
        if (!res.ok) {
          setErrorMsg(json.error ?? "Gagal menambah siswa baru.");
          return;
        }
        onCompleted(
          `Siswa ${json.student?.full_name ?? fullName} ditambahkan ke Kelas ${activeClass.schoolClass.class_name} dan langsung tersinkron ke seluruh guru pengampu kelas ini.`
        );
        return;
      }

      if (!student) return;

      let payload: Record<string, unknown> = {};
      let successMsg = "";

      if (mode === "edit") {
        payload = {
          nis,
          full_name: fullName,
          barcode_format: barcodeFormat,
          parent_name: parentName,
          parent_wa_number: parentWa,
        };
        successMsg = `Data ${fullName.trim() || student.full_name} berhasil diperbarui untuk semua guru pengampu.`;
      } else if (mode === "transfer") {
        if (!targetClassId) {
          setErrorMsg("Pilih kelas tujuan terlebih dahulu.");
          setSubmitting(false);
          return;
        }
        payload = {
          target_school_class_id: targetClassId,
        };
        const targetObj = allClasses.find(
          (c) => c.schoolClass.id === targetClassId
        );
        successMsg = `${student.full_name} berhasil dipindahkan dari Kelas ${activeClass.schoolClass.class_name} ke Kelas ${targetObj?.schoolClass.class_name ?? "tujuan"}. Kartu barcode ${student.barcode_value} tetap berlaku.`;
      } else if (mode === "deactivate") {
        payload = {
          is_active: false,
        };
        successMsg = `${student.full_name} ditandai keluar sekolah dan dikeluarkan dari daftar aktif serta scanner seluruh guru.`;
      }

      const res = await fetch(`/api/admin/students/${student.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal menyimpan perubahan data siswa.");
        return;
      }

      onCompleted(successMsg);
    } catch {
      setErrorMsg("Koneksi ke server terputus.");
    } finally {
      setSubmitting(false);
    }
  }

  const titleByMode: Record<AdminStudentModalMode, string> = {
    create: `Tambah Siswa · Kelas ${activeClass.schoolClass.class_name}`,
    edit: "Edit Data Siswa",
    transfer: "Pindah Kelas Siswa",
    deactivate: "Tandai Siswa Keluar Sekolah",
  };

  const IconByMode =
    mode === "create"
      ? Plus
      : mode === "edit"
      ? Pencil
      : mode === "transfer"
      ? ArrowRightLeft
      : UserMinus;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--coui-scrim)] p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-[24px] border border-[var(--coui-glass-border)] bg-[var(--md-surface-container)] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--md-outline-variant)] pb-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]">
              <IconByMode className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-base font-extrabold tracking-tight">
                {titleByMode[mode]}
              </h3>
              {student && mode !== "create" && (
                <p className="text-xs text-[var(--md-on-surface-variant)]">
                  {student.full_name} · NIS {student.nis}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="grid h-8 w-8 place-items-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-on-surface)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {(mode === "create" || mode === "edit") && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[var(--md-on-surface-variant)]">
                    NIS Siswa
                  </label>
                  <input
                    type="text"
                    required
                    value={nis}
                    onChange={(e) => setNis(e.target.value)}
                    placeholder="Contoh: 1001"
                    className="jh-input text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[var(--md-on-surface-variant)]">
                    Format Barcode
                  </label>
                  <select
                    value={barcodeFormat}
                    onChange={(e) =>
                      setBarcodeFormat(e.target.value as BarcodeFormat)
                    }
                    className="min-h-[42px] w-full rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 text-xs font-semibold outline-none"
                  >
                    <option value="QR_CODE">QR Code</option>
                    <option value="CODE_128">Code 128</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-[var(--md-on-surface-variant)]">
                  Nama Lengkap Siswa
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama lengkap sesuai absensi"
                  className="jh-input text-xs"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[var(--md-on-surface-variant)]">
                    Nama Orang Tua / Wali
                  </label>
                  <input
                    type="text"
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    placeholder="Opsional"
                    className="jh-input text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[var(--md-on-surface-variant)]">
                    No. WA Orang Tua
                  </label>
                  <input
                    type="text"
                    value={parentWa}
                    onChange={(e) => setParentWa(e.target.value)}
                    placeholder="0812..."
                    className="jh-input text-xs"
                  />
                </div>
              </div>
            </>
          )}

          {mode === "transfer" && student && (
            <>
              <div className="rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-3 text-xs space-y-1">
                <p>
                  Kelas saat ini:{" "}
                  <strong>Kelas {activeClass.schoolClass.class_name}</strong>
                </p>
                <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                  Barcode kartu <code className="font-mono-code">{student.barcode_value}</code>{" "}
                  tetap sama dan otomatis berlaku untuk seluruh guru (Wali Kelas &amp; Guru Bidang) di kelas tujuan.
                </p>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-[var(--md-on-surface-variant)]">
                  Pilih Kelas Tujuan
                </label>
                {transferChoices.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[var(--md-outline-variant)] p-3 text-xs text-[var(--md-on-surface-variant)]">
                    Belum ada kelas lain di sekolah untuk tujuan perpindahan.
                  </p>
                ) : (
                  <select
                    required
                    value={targetClassId}
                    onChange={(e) => setTargetClassId(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 text-xs font-semibold outline-none"
                  >
                    {transferChoices.map((item) => {
                      const homeroom = item.assignedTeachers.find(
                        (t) => t.contextType === "HOMEROOM"
                      )?.teacherName;
                      return (
                        <option key={item.schoolClass.id} value={item.schoolClass.id}>
                          Kelas {item.schoolClass.class_name} (Tingkat{" "}
                          {item.schoolClass.grade_level}
                          {homeroom ? ` · Wali: ${homeroom}` : ""})
                        </option>
                      );
                    })}
                  </select>
                )}
              </div>
            </>
          )}

          {mode === "deactivate" && student && (
            <div className="rounded-2xl border border-[var(--jh-danger-line)] bg-[var(--jh-danger-bg)] p-3.5 text-xs text-[var(--jh-danger-fg)] space-y-1.5">
              <p className="font-bold">
                Konfirmasi siswa keluar sekolah: {student.full_name}
              </p>
              <p className="leading-relaxed">
                Siswa akan langsung dikeluarkan dari daftar aktif, hitungan Belum Scan, dan scanner seluruh guru di Kelas{" "}
                <strong>{activeClass.schoolClass.class_name}</strong>.
              </p>
              <p className="leading-relaxed">
                Riwayat absensi sebelumnya tetap aman di arsip dan dapat diaktifkan kembali kapan saja dari daftar Siswa Keluar.
              </p>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-[var(--jh-danger-line)] bg-[var(--jh-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--jh-danger-fg)]">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-4 text-xs font-semibold"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={
                submitting || (mode === "transfer" && transferChoices.length === 0)
              }
              className={`min-h-[38px] rounded-full px-4 text-xs font-semibold transition disabled:opacity-50 ${
                mode === "deactivate"
                  ? "bg-[var(--md-error)] text-white hover:opacity-90"
                  : "bg-[var(--md-primary)] text-[var(--md-on-primary)] hover:opacity-90"
              }`}
            >
              {submitting
                ? "Menyimpan..."
                : mode === "create"
                ? "Tambah Siswa"
                : mode === "edit"
                ? "Simpan Perubahan"
                : mode === "transfer"
                ? "Pindahkan Kelas"
                : "Ya, Tandai Keluar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
