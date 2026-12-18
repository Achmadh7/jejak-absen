"use client";

import {
  Download,
  FileSpreadsheet,
  MessageCircle,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import {
  downloadStudentBarcodePng,
  StudentBarcodeVisual,
} from "@/components/StudentBarcodeVisual";
import { useTeacherSession } from "@/hooks/useTeacherSession";
import type { BarcodeFormat, SessionContext, StudentRecord } from "@/lib/types";
import { buildWhatsAppDeepLink } from "@/lib/whatsapp";

export default function StudentsPage() {
  const sessionState = useTeacherSession();
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Add Student modal state
  const [addOpen, setAddOpen] = useState(false);
  const [nis, setNis] = useState("");
  const [fullName, setFullName] = useState("");
  const [gradeLevel, setGradeLevel] = useState<number>(1);
  const [barcodeFormat, setBarcodeFormat] = useState<BarcodeFormat>("QR_CODE");
  const [parentName, setParentName] = useState("");
  const [parentWa, setParentWa] = useState("");
  const [savingStudent, setSavingStudent] = useState(false);

  // Bulk CSV modal state
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    "nis,full_name,grade_level,parent_name,parent_wa_number,barcode_format\n"
  );
  const [importingCsv, setImportingCsv] = useState(false);

  // Add Class modal state
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [newClassName, setNewClassName] = useState("");
  const [newClassGrade, setNewClassGrade] = useState(1);
  const [newClassSubject, setNewClassSubject] = useState("");
  const [newClassContext, setNewClassContext] =
    useState<SessionContext>("HOMEROOM");

  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    if (!sessionState.selectedClassId) return;
    let active = true;
    const params = new URLSearchParams({
      classId: sessionState.selectedClassId,
    });
    if (search.trim()) params.set("q", search.trim());

    fetch(`/api/students?${params.toString()}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        const json = (await res.json()) as {
          students?: StudentRecord[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setErrorMsg(json.error ?? "Gagal memuat siswa.");
          return;
        }
        setErrorMsg(null);
        setStudents(json.students ?? []);
      })
      .catch(() => {
        if (active) setErrorMsg("Koneksi gagal saat memuat siswa.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [sessionState.selectedClassId, search, refreshTick]);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAddOpen(false);
        setCsvOpen(false);
        setClassModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (sessionState.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm">
        Memuat data siswa...
      </div>
    );
  }
  if (!sessionState.teacher) {
    return null;
  }

  const activeClass = sessionState.selectedClass;
  const writableHomeroomClass =
    (activeClass && activeClass.context_type === "HOMEROOM"
      ? activeClass
      : sessionState.classes.find((c) => c.context_type === "HOMEROOM")) ??
    null;

  async function handleAddStudent(e: React.FormEvent) {
    e.preventDefault();
    const targetClass = writableHomeroomClass ?? activeClass;
    if (!targetClass) {
      setErrorMsg("Pilih salah satu kelas Wali Kelas untuk menambah siswa.");
      return;
    }
    setSavingStudent(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          class_id: targetClass.id,
          nis,
          full_name: fullName,
          grade_level: gradeLevel,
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
        setErrorMsg(json.error ?? "Gagal menambah siswa.");
        setSavingStudent(false);
        return;
      }
      setStatusMsg(
        `Siswa ${json.student?.full_name} berhasil ditambahkan dengan barcode statis ${json.student?.barcode_value}.`
      );
      setNis("");
      setFullName("");
      setParentName("");
      setParentWa("");
      setAddOpen(false);
      await loadStudents();
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan.");
    } finally {
      setSavingStudent(false);
    }
  }

  async function handleImportCsv(e: React.FormEvent) {
    e.preventDefault();
    const targetClass = writableHomeroomClass ?? activeClass;
    if (!targetClass) {
      setErrorMsg("Pilih salah satu kelas Wali Kelas untuk impor siswa.");
      return;
    }
    setImportingCsv(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/students/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          class_id: targetClass.id,
          csvText,
        }),
      });
      const json = (await res.json()) as {
        importedCount?: number;
        errors?: string[];
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal impor CSV.");
        setImportingCsv(false);
        return;
      }
      setStatusMsg(
        `Berhasil mengimpor ${json.importedCount ?? 0} siswa ke ${targetClass.class_name}.`
      );
      setCsvOpen(false);
      await loadStudents();
    } catch {
      setErrorMsg("Gagal memproses CSV.");
    } finally {
      setImportingCsv(false);
    }
  }

  async function handleCreateClass(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const res = await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          class_name: newClassName,
          grade_level: newClassGrade,
          subject_name: newClassContext === "SUBJECT" ? newClassSubject : null,
          context_type: newClassContext,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal menambah kelas baru.");
        return;
      }
      setStatusMsg(`Kelas ${newClassName} berhasil ditambahkan.`);
      setClassModalOpen(false);
      setNewClassName("");
      setNewClassSubject("");
      await sessionState.refreshProfile();
    } catch {
      setErrorMsg("Koneksi bermasalah.");
    }
  }

  async function handleDeleteStudent(student: StudentRecord) {
    const res = await fetch(`/api/students/${student.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setStatusMsg(`${student.full_name} dinonaktifkan dari kelas ini.`);
      await loadStudents();
    }
  }

  return (
    <AppShell
      teacher={sessionState.teacher}
      classes={sessionState.classes}
      selectedClassId={sessionState.selectedClassId}
      onSelectClass={sessionState.setSelectedClassId}
    >
      <div className="space-y-5">
        <section className="rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="jh-eyebrow">Data Induk</span>
              <h1 className="jh-serif mt-1.5 text-[24px] leading-tight">
                Data Siswa &amp; Barcode Statis
              </h1>
              <p className="mt-1 max-w-[60ch] text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                Setiap siswa memiliki kartu barcode statis permanen berbasis nama &amp; NIS (STD:NIS).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  if (activeClass) setGradeLevel(activeClass.grade_level);
                  setAddOpen(true);
                }}
                className="jh-btn jh-btn-primary text-xs"
              >
                <Plus className="w-4 h-4" />
                Tambah Siswa
              </button>
              <button
                type="button"
                onClick={() => setCsvOpen(true)}
                className="jh-btn jh-btn-soft text-xs"
              >
                <Upload className="w-4 h-4" />
                Impor CSV
              </button>
              <button
                type="button"
                onClick={() => setClassModalOpen(true)}
                className="jh-btn jh-btn-ghost text-xs"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Tambah Kelas
              </button>
              <Link
                href="/students/print"
                className="jh-btn jh-btn-ghost text-xs"
              >
                <Printer className="w-4 h-4" />
                Cetak Kartu A4
              </Link>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--md-on-surface-variant)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari siswa berdasarkan nama atau NIS..."
              className="jh-input pl-10 text-[13px]"
            />
          </div>
        </section>

        {statusMsg && (
          <div className="rounded-xl border border-[#C2E0D6] bg-[#E3F1EC] px-4 py-3 text-xs font-semibold text-[#0C5C50] flex items-center justify-between gap-3">
            <span>{statusMsg}</span>
            <button type="button" onClick={() => setStatusMsg(null)} className="underline shrink-0">
              Tutup
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] px-4 py-3 text-xs font-semibold">
            {errorMsg}
          </div>
        )}

        {loading && students.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--md-on-surface-variant)]">
            Memuat daftar siswa dan menghasilkan barcode...
          </div>
        ) : students.length === 0 ? (
          <div className="rounded-2xl bg-[var(--md-surface-container)] border border-dashed border-[var(--md-outline-variant)] p-6 text-sm text-[var(--md-on-surface-variant)]">
            Belum ada siswa terdaftar di kelas {activeClass?.class_name}. Gunakan tombol Tambah Siswa atau Impor CSV di atas.
          </div>
        ) : (
          <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {students.map((stu) => {
              const waCardLink = buildWhatsAppDeepLink(
                stu.parent_wa_number,
                `Assalamualaikum / Selamat pagi ${stu.parent_name ?? "Wali Murid"}, berikut identitas kartu absensi statis untuk ${stu.full_name} (NIS: ${stu.nis}, Kode Barcode: ${stu.barcode_value}).`
              );

              return (
                <article
                  key={stu.id}
                  className="rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-4 flex flex-col justify-between gap-3 transition hover:border-[var(--md-primary)]/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--md-surface)] border border-[var(--md-outline-variant)] px-2.5 py-0.5 text-[10.5px] font-bold tracking-wide text-[var(--md-on-surface-variant)]">
                        Kelas {stu.grade_level} · {stu.barcode_format === "QR_CODE" ? "QR Code" : "Code 128"}
                      </span>
                      <h2 className="mt-1.5 text-[15px] font-semibold leading-snug break-words">
                        {stu.full_name}
                      </h2>
                      <p className="text-[11px] font-mono-code text-[var(--md-on-surface-variant)]">
                        {stu.barcode_value}
                      </p>
                      {stu.parent_name && (
                        <p className="mt-1 text-[11px] text-[var(--md-on-surface-variant)]">
                          Wali: {stu.parent_name}
                        </p>
                      )}
                    </div>
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--md-primary-container)] text-[11px] font-bold text-[var(--md-on-primary-container)]">
                      {stu.full_name.slice(0, 2).toUpperCase()}
                    </span>
                  </div>

                  <div className="flex justify-center rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] py-3">
                    <StudentBarcodeVisual
                      value={stu.barcode_value}
                      format={stu.barcode_format}
                      size={112}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void downloadStudentBarcodePng({
                          barcodeValue: stu.barcode_value,
                          studentName: stu.full_name,
                          nis: stu.nis,
                          className: activeClass?.class_name ?? `Kelas ${stu.grade_level}`,
                        })
                      }
                      className="jh-btn jh-btn-primary flex-1 min-h-[38px] px-3 text-[11.5px]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Unduh PNG
                    </button>
                    {waCardLink && (
                      <a
                        href={waCardLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="jh-btn jh-btn-soft min-h-[38px] px-3 text-[11.5px]"
                        title="Kirim info kartu ke WhatsApp Orang Tua"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WA
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDeleteStudent(stu)}
                      aria-label={`Hapus ${stu.full_name}`}
                      className="jh-btn jh-btn-danger min-h-[38px] min-w-[38px] px-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>

      {/* Add Single Student Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAddOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-5 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="jh-serif text-[19px] leading-tight">Tambah Siswa & Generate Barcode</h2>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddStudent} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  NIS Siswa (Menjadi Kode Barcode STD:NIS)
                </label>
                <input
                  type="text"
                  required
                  value={nis}
                  onChange={(e) => setNis(e.target.value)}
                  placeholder="Contoh: 20260401"
                  className="jh-input font-mono-code text-[13px]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Nama Lengkap Siswa
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Aisyah Putri"
                  className="jh-input text-[13px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Tingkat SD
                  </label>
                  <select
                    value={gradeLevel}
                    onChange={(e) => setGradeLevel(Number(e.target.value))}
                    className="jh-input text-[13px]"
                  >
                    {[1, 2, 3, 4, 5, 6].map((g) => (
                      <option key={g} value={g}>
                        Kelas {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Format Barcode
                  </label>
                  <select
                    value={barcodeFormat}
                    onChange={(e) =>
                      setBarcodeFormat(e.target.value as BarcodeFormat)
                    }
                    className="jh-input text-[13px]"
                  >
                    <option value="QR_CODE">QR Code (Rekomendasi)</option>
                    <option value="CODE_128">Code 128 Batang</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Nama Orang Tua / Wali (Opsional)
                </label>
                <input
                  type="text"
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                  placeholder="Contoh: Ibu Dewi"
                  className="jh-input text-[13px]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  No. WhatsApp Orang Tua (Opsional)
                </label>
                <input
                  type="tel"
                  value={parentWa}
                  onChange={(e) => setParentWa(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="jh-input text-[13px]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="jh-btn jh-btn-ghost text-xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingStudent}
                  className="jh-btn jh-btn-primary text-xs"
                >
                  {savingStudent ? "Menyimpan..." : "Simpan Siswa"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk CSV Import Modal */}
      {csvOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCsvOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="jh-serif text-[19px] leading-tight">Impor Massal Siswa dari CSV</h2>
              <button
                type="button"
                onClick={() => setCsvOpen(false)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              Unggah file .csv atau tempel langsung isi CSV dengan kolom nis, full_name, grade_level, parent_name, parent_wa_number, barcode_format.
            </p>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void file.text().then((txt) => setCsvText(txt));
              }}
              className="block w-full text-xs"
            />
            <form onSubmit={handleImportCsv} className="space-y-3">
              <textarea
                rows={7}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="nis,full_name,grade_level,parent_name,parent_wa_number,barcode_format&#10;20260101,Nama Siswa,1,Nama Wali,081234567890,QR_CODE"
                className="jh-input min-h-[148px] py-2.5 font-mono-code text-xs leading-relaxed"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCsvOpen(false)}
                  className="jh-btn jh-btn-ghost text-xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={importingCsv}
                  className="jh-btn jh-btn-primary text-xs"
                >
                  {importingCsv ? "Mengimpor..." : "Proses Impor CSV"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Class Modal */}
      {classModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setClassModalOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="jh-serif text-[19px] leading-tight">Tambah Kelas / Mapel Guru</h2>
              <button
                type="button"
                onClick={() => setClassModalOpen(false)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateClass} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Kategori</label>
                <select
                  value={newClassContext}
                  onChange={(e) =>
                    setNewClassContext(e.target.value as SessionContext)
                  }
                  className="jh-input text-[13px]"
                >
                  <option value="HOMEROOM">Wali Kelas</option>
                  <option value="SUBJECT">Guru Bidang / Mata Pelajaran</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Nama Kelas
                  </label>
                  <input
                    type="text"
                    required
                    value={newClassName}
                    onChange={(e) => setNewClassName(e.target.value)}
                    placeholder="Contoh: Kelas 5A"
                    className="jh-input text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Tingkat SD
                  </label>
                  <select
                    value={newClassGrade}
                    onChange={(e) => setNewClassGrade(Number(e.target.value))}
                    className="jh-input text-[13px]"
                  >
                    {[1, 2, 3, 4, 5, 6].map((g) => (
                      <option key={g} value={g}>
                        Kelas {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {newClassContext === "SUBJECT" && (
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Nama Mata Pelajaran
                  </label>
                  <input
                    type="text"
                    required
                    value={newClassSubject}
                    onChange={(e) => setNewClassSubject(e.target.value)}
                    placeholder="Contoh: Matematika / PJOK"
                    className="jh-input text-[13px]"
                  />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setClassModalOpen(false)}
                  className="jh-btn jh-btn-ghost text-xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="jh-btn jh-btn-primary text-xs"
                >
                  Simpan Kelas
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
