"use client";

import { MessageCircle, X } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import type { AttendanceStatus, StudentRecord } from "@/lib/types";

interface ManualAbsentModalProps {
  open: boolean;
  onClose: () => void;
  classId: string;
  sessionDate: string;
  students: StudentRecord[];
  initialStudent?: StudentRecord | null;
  onSaved: (result: {
    message: string;
    waLink: string | null;
  }) => void;
}

const STATUS_OPTIONS: Array<{
  code: AttendanceStatus;
  label: string;
  desc: string;
}> = [
  { code: "S", label: "Sakit", desc: "Keterangan sakit dari wali murid" },
  { code: "I", label: "Izin", desc: "Izin keperluan keluarga / acara" },
  { code: "A", label: "Alpa", desc: "Tidak hadir tanpa keterangan" },
  { code: "H", label: "Hadir Manual", desc: "Barcode tertinggal / rusak" },
  { code: "T", label: "Terlambat", desc: "Hadir melewati batas jam masuk" },
];

function ManualAbsentInner({
  onClose,
  classId,
  sessionDate,
  students,
  initialStudent,
  onSaved,
}: Omit<ManualAbsentModalProps, "open">) {
  const [searchText, setSearchText] = useState(
    initialStudent?.full_name ?? ""
  );
  const [selectedId, setSelectedId] = useState(initialStudent?.id ?? "");
  const [status, setStatus] = useState<AttendanceStatus>("S");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedWaLink, setSavedWaLink] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const filteredStudents = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return students.slice(0, 12);
    return students
      .filter(
        (s) =>
          s.full_name.toLowerCase().includes(q) ||
          s.nis.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [students, searchText]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedId) ?? null,
    [students, selectedId]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) {
      setErrorMsg("Pilih nama siswa terlebih dahulu.");
      return;
    }
    if (["S", "I", "A"].includes(status) && !note.trim()) {
      setErrorMsg("Tuliskan keterangan singkat alasan siswa tidak masuk.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/attendance/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId,
          studentId: selectedId,
          status,
          note: note.trim(),
          sessionDate,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        message?: string;
        waLink?: string | null;
      };

      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal menyimpan absensi manual.");
        setSubmitting(false);
        return;
      }

      setSavedMsg(json.message ?? "Berhasil disimpan.");
      setSavedWaLink(json.waLink ?? null);
      onSaved({
        message: json.message ?? "Berhasil disimpan.",
        waLink: json.waLink ?? null,
      });

      if (!json.waLink) {
        onClose();
      }
    } catch {
      setErrorMsg("Koneksi bermasalah saat menyimpan absensi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl bg-[var(--md-surface-container)] text-[var(--md-on-surface)] border border-[var(--md-outline-variant)] p-5 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <span className="jh-eyebrow">Input Manual</span>
            <h2 id="manual-modal-title" className="jh-serif mt-1.5 text-[20px] leading-tight">
              Kehadiran / Tidak Masuk
            </h2>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              Data langsung tersimpan ke rekap siswa pada tanggal {sessionDate}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full hover:bg-[var(--md-surface)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {savedMsg ? (
          <div className="space-y-4 py-2">
            <div className="rounded-xl border border-[#C2E0D6] bg-[#E3F1EC] p-4 text-sm font-medium text-[#0C5C50]">
              {savedMsg}
            </div>
            {savedWaLink ? (
              <div className="flex flex-col gap-2">
                <a
                  href={savedWaLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="jh-btn jh-btn-primary w-full text-xs"
                >
                  <MessageCircle className="w-4 h-4" />
                  Kirim Kabar ke WhatsApp Orang Tua
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="jh-btn jh-btn-ghost w-full text-xs"
                >
                  Selesai
                </button>
              </div>
            ) : null}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="manual-student-search"
                className="mb-1.5 block text-[11px] font-semibold tracking-wide"
              >
                Cari atau Pilih Nama Siswa
              </label>
              <input
                id="manual-student-search"
                type="text"
                value={searchText}
                onChange={(e) => {
                  setSearchText(e.target.value);
                  if (selectedId) setSelectedId("");
                }}
                placeholder="Ketik nama siswa atau NIS..."
                className="jh-input text-[13px]"
              />
              {!selectedStudent && (
                <div className="mt-2 max-h-40 overflow-y-auto rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] divide-y divide-[var(--md-outline-variant)]">
                  {filteredStudents.length === 0 ? (
                    <div className="p-3 text-xs text-[var(--md-on-surface-variant)]">
                      Nama siswa tidak ditemukan di kelas ini.
                    </div>
                  ) : (
                    filteredStudents.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(s.id);
                          setSearchText(s.full_name);
                        }}
                        className="w-full min-h-[44px] px-3.5 py-2 text-left flex items-center justify-between hover:bg-[var(--md-surface)] text-sm"
                      >
                        <span className="font-medium">{s.full_name}</span>
                        <span className="font-mono-code text-xs text-[var(--md-on-surface-variant)]">
                          NIS {s.nis}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
              {selectedStudent && (
                <div className="mt-2 flex items-center justify-between rounded-xl border border-[#C2E0D6] bg-[#E3F1EC] px-3.5 py-2 text-xs font-semibold text-[#0C5C50]">
                  <span>
                    Terpilih: {selectedStudent.full_name} (NIS{" "}
                    {selectedStudent.nis})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId("");
                      setSearchText("");
                    }}
                    className="underline ml-2"
                  >
                    Ganti
                  </button>
                </div>
              )}
            </div>

            <div>
              <span className="mb-1.5 block text-[11px] font-semibold tracking-wide">
                Status Kehadiran
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {STATUS_OPTIONS.map((opt) => {
                  const active = status === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => setStatus(opt.code)}
                      className={`min-h-[44px] rounded-xl px-3 py-2 text-left border text-xs transition-colors ${
                        active
                          ? "bg-[var(--md-primary)] text-[var(--md-on-primary)] border-[var(--md-primary)] font-semibold"
                          : "bg-[var(--md-surface)] border-[var(--md-outline-variant)]"
                      }`}
                    >
                      <div className="font-semibold">{opt.label}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="manual-note"
                className="mb-1.5 block text-[11px] font-semibold tracking-wide"
              >
                Keterangan Manual{" "}
                {["S", "I", "A"].includes(status) ? "(Wajib)" : "(Opsional)"}
              </label>
              <textarea
                id="manual-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: Sakit demam, orang tua sudah izin via WA"
                className="jh-input min-h-[96px] py-2.5 text-[13px]"
              />
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] px-3.5 py-2.5 text-xs font-medium">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="jh-btn jh-btn-ghost text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="jh-btn jh-btn-primary text-xs"
              >
                {submitting ? "Menyimpan..." : "Simpan ke Data Siswa"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function ManualAbsentModal(props: ManualAbsentModalProps) {
  if (!props.open) return null;
  const key = `${props.initialStudent?.id ?? "all"}-${props.sessionDate}`;
  return (
    <ManualAbsentInner
      key={key}
      onClose={props.onClose}
      classId={props.classId}
      sessionDate={props.sessionDate}
      students={props.students}
      initialStudent={props.initialStudent}
      onSaved={props.onSaved}
    />
  );
}
