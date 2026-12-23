"use client";

import {
  CheckCircle2,
  ClipboardEdit,
  MessageCircle,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { AttendanceRing } from "@/components/AttendanceRing";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import { ManualAbsentModal } from "@/components/ManualAbsentModal";
import { useTeacherSession } from "@/hooks/useTeacherSession";
import {
  getDateStringInTimeZone,
  STATUS_LABELS,
} from "@/lib/attendance-rules";
import type {
  AttendanceLog,
  AttendanceStatus,
  ClassAttendanceSummary,
  HistoricalStudentRecord,
  StudentRecord,
} from "@/lib/types";
import { useAutoSync } from "@/hooks/useAutoSyncTick";
import {
  buildParentWhatsAppMessage,
  buildWhatsAppDeepLink,
} from "@/lib/whatsapp";

const BADGE_CLASSES: Record<AttendanceStatus, string> = {
  H: "jh-badge jh-badge-ok",
  T: "jh-badge jh-badge-ok",
  S: "jh-badge jh-badge-info",
  I: "jh-badge jh-badge-violet",
  A: "jh-badge jh-badge-danger",
};

function initialsOf(name: string) {
  const parts = name
    .replace(/[^A-Za-z\u00C0-\u00FF\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  return `${parts[0]?.[0] ?? "S"}${parts[1]?.[0] ?? ""}`.toUpperCase();
}

const TILE_TONES = {
  hadir: "var(--jh-ok)",
  sakit: "var(--jh-sick)",
  izin: "var(--jh-permit)",
  alpa: "var(--jh-absent)",
  belum: "var(--jh-muted-2)",
} as const;

export default function DashboardPage() {
  const sessionState = useTeacherSession();
  const [dateStr, setDateStr] = useState(() => getDateStringInTimeZone(new Date()));
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [historicalStudents, setHistoricalStudents] = useState<
    HistoricalStudentRecord[]
  >([]);
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [summary, setSummary] = useState<ClassAttendanceSummary>({
    totalStudents: 0,
    recordedCount: 0,
    unrecordedCount: 0,
    hadirCount: 0,
    terlambatCount: 0,
    sakitCount: 0,
    izinCount: 0,
    alpaCount: 0,
    presentPercentage: 0,
  });

  const [manualOpen, setManualOpen] = useState(false);
  const [manualStudent, setManualStudent] = useState<StudentRecord | null>(null);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    if (!sessionState.selectedClassId) return;
    let active = true;
    fetch(
      `/api/attendance/today?classId=${encodeURIComponent(sessionState.selectedClassId)}&date=${encodeURIComponent(dateStr)}`,
      { cache: "no-store" }
    )
      .then(async (res) => {
        const json = (await res.json()) as {
          error?: string;
          students?: StudentRecord[];
          historicalStudents?: HistoricalStudentRecord[];
          logs?: AttendanceLog[];
          summary?: ClassAttendanceSummary;
        };
        if (!active) return;
        if (!res.ok) {
          setDataError(json.error ?? "Gagal memuat data absensi hari ini.");
          return;
        }
        setDataError(null);
        setStudents(json.students ?? []);
        setHistoricalStudents(json.historicalStudents ?? []);
        setLogs(json.logs ?? []);
        if (json.summary) setSummary(json.summary);
      })
      .catch(() => {
        if (active) setDataError("Koneksi terputus saat mengambil absensi.");
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, [sessionState.selectedClassId, dateStr, refreshTick]);

  const triggerRefresh = useCallback(() => {
    setLoadingData(true);
    setRefreshTick((t) => t + 1);
  }, []);

  const silentSync = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  useAutoSync({
    enabled: Boolean(sessionState.selectedClassId) && !manualOpen && !pwModalOpen,
    onSync: silentSync,
  });

  const logByStudentId = useMemo(() => {
    const map = new Map<string, AttendanceLog>();
    for (const log of logs) {
      map.set(log.student_id, log);
    }
    return map;
  }, [logs]);

  const unrecordedStudents = useMemo(
    () => students.filter((s) => !logByStudentId.has(s.id)),
    [students, logByStudentId]
  );

  const recordedEntries = useMemo(() => {
    const studentMap = new Map<
      string,
      StudentRecord & { mutation_tag?: HistoricalStudentRecord["mutation_tag"] }
    >(students.map((s) => [s.id, s]));
    for (const hs of historicalStudents) {
      if (!studentMap.has(hs.id)) {
        studentMap.set(hs.id, hs);
      }
    }
    return logs
      .map((log) => ({
        log,
        student: studentMap.get(log.student_id),
      }))
      .filter((entry) => Boolean(entry.student));
  }, [logs, students, historicalStudents]);

  if (sessionState.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[var(--md-on-surface-variant)]">
        Memuat dashboard guru...
      </div>
    );
  }

  if (!sessionState.teacher) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 text-sm">
        {sessionState.error ?? "Sesi tidak ditemukan."}
      </div>
    );
  }

  const activeClass = sessionState.selectedClass;

  return (
    <AppShell
      teacher={sessionState.teacher}
      classes={sessionState.classes}
      selectedClassId={sessionState.selectedClassId}
      onSelectClass={sessionState.setSelectedClassId}
      onOpenChangePassword={() => setPwModalOpen(true)}
    >
      <div className="space-y-5">
        {toastMsg && (
          <div className="rounded-xl border border-[#C2E0D6] bg-[#E3F1EC] text-[#0C5C50] px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3">
            <span>{toastMsg}</span>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              className="text-[11px] font-bold underline shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Ringkasan kelas hari ini */}
        <section className="rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <AttendanceRing
                recordedCount={summary.recordedCount}
                totalStudents={summary.totalStudents}
                presentPercentage={summary.presentPercentage}
              />
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C2E0D6] bg-[#E3F1EC] px-2.5 py-0.5 text-[10.5px] font-bold tracking-wide text-[#0C5C50]">
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  Hadir {summary.presentPercentage}%
                </span>
                <h1 className="mt-1.5 text-[22px] font-bold leading-tight tracking-[-0.02em]">
                  {activeClass?.class_name ?? "Belum Ada Kelas"}
                </h1>
                <p className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
                  {activeClass?.context_type === "SUBJECT"
                    ? `Sesi Guru Bidang (${activeClass.subject_name})`
                    : "Sesi Wali Kelas"}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[var(--md-on-surface-variant)]">
                  <input
                    type="date"
                    aria-label="Tanggal absensi"
                    value={dateStr}
                    onChange={(e) => setDateStr(e.target.value)}
                    className="min-h-[34px] rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-1 text-xs font-semibold text-[var(--md-on-surface)] outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!activeClass || students.length === 0}
                onClick={() => {
                  setManualStudent(null);
                  setManualOpen(true);
                }}
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--md-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--md-on-primary)] transition hover:opacity-90 disabled:opacity-55 sm:flex-none"
              >
                <ClipboardEdit className="w-4 h-4" />
                Catat Tidak Masuk
              </button>
              <button
                type="button"
                onClick={triggerRefresh}
                aria-label="Muat ulang data absensi"
                className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)]"
              >
                <RefreshCw
                  className={`w-4 h-4 ${loadingData ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          </div>

          <p className="mt-3 text-[11.5px] text-[var(--md-on-surface-variant)]">
            {summary.unrecordedCount} siswa belum tercatat ·{" "}
            {summary.recordedCount}/{summary.totalStudents} siswa sudah tercatat
          </p>

          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[
              { label: "Hadir", val: summary.hadirCount, tone: TILE_TONES.hadir },
              { label: "Sakit", val: summary.sakitCount, tone: TILE_TONES.sakit },
              { label: "Izin", val: summary.izinCount, tone: TILE_TONES.izin },
              { label: "Alpa", val: summary.alpaCount, tone: TILE_TONES.alpa },
              { label: "Belum", val: summary.unrecordedCount, tone: TILE_TONES.belum },
            ].map((item, idx) => (
              <div
                key={item.label}
                className={`relative overflow-hidden rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-2.5 py-2 ${
                  idx === 4 ? "col-span-2 sm:col-span-1" : ""
                }`}
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-[3px]"
                  style={{ background: item.tone }}
                />
                <span className="block truncate text-[9px] font-bold uppercase tracking-[0.1em] text-[var(--md-on-surface-variant)]">
                  {item.label}
                </span>
                <span className="block text-lg font-semibold leading-tight tabular-nums">
                  {item.val}
                </span>
              </div>
            ))}
          </div>
        </section>

        {dataError && (
          <div className="rounded-xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] px-4 py-3 text-xs font-semibold">
            {dataError}
          </div>
        )}

        {/* Action-First List: Unrecorded Students Come First */}
        <section className="rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-4 sm:p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
                Belum Tercatat
                <span className="jh-badge jh-badge-danger">
                  {unrecordedStudents.length}
                </span>
              </h2>
              <p className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
                Scan kartu siswa atau ketuk Catat Manual untuk mengisi keterangan Sakit, Izin, atau Alpa.
              </p>
            </div>
            {students.length === 0 && (
              <Link
                href="/students"
                className="text-xs font-bold text-[var(--md-primary)] underline"
              >
                Tambah Siswa
              </Link>
            )}
          </div>

          {loadingData && students.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--md-on-surface-variant)]">
              Mengambil daftar siswa dari Supabase...
            </div>
          ) : students.length === 0 ? (
            <div className="rounded-2xl bg-[var(--md-surface)] border border-[var(--md-outline-variant)] p-5 text-sm text-[var(--md-on-surface-variant)]">
              Kelas ini belum memiliki data siswa. Buka menu{" "}
              <Link href="/students" className="font-bold text-[var(--md-primary)] underline">
                Siswa
              </Link>{" "}
              untuk menambahkan siswa atau mengimpor CSV.
            </div>
          ) : unrecordedStudents.length === 0 ? (
            <div className="rounded-2xl bg-[var(--md-surface)] border border-[var(--md-outline-variant)] p-4 flex items-center gap-2.5 text-sm font-medium text-emerald-700">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>Semua siswa pada kelas ini sudah tercatat kehadirannya hari ini.</span>
            </div>
          ) : (
            <div className="divide-y divide-[var(--md-outline-variant)] rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] overflow-hidden">
              {unrecordedStudents.map((stu) => (
                <div
                  key={stu.id}
                  className="px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex items-center gap-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--md-primary-container)] text-[10.5px] font-bold text-[var(--md-on-primary-container)]">
                      {initialsOf(stu.full_name)}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {stu.full_name}
                      </div>
                      <div className="text-[11px] text-[var(--md-on-surface-variant)]">
                        NIS {stu.nis} ·{" "}
                        <span className="font-mono-code">{stu.barcode_value}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setManualStudent(stu);
                      setManualOpen(true);
                    }}
                    className="jh-btn jh-btn-ghost min-h-[36px] shrink-0 px-3 text-[11.5px]"
                  >
                    Catat Manual
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recorded Entries */}
        <section className="rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-4 sm:p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
            Sudah Tercatat Hari Ini
            <span className="jh-badge jh-badge-ok">
              {recordedEntries.length}
            </span>
          </h2>

          {recordedEntries.length === 0 ? (
            <div className="rounded-2xl bg-[var(--md-surface)] border border-[var(--md-outline-variant)] p-4 text-xs text-[var(--md-on-surface-variant)]">
              Belum ada catatan absensi untuk tanggal {dateStr}.
            </div>
          ) : (
            <div className="divide-y divide-[var(--md-outline-variant)] rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] overflow-hidden">
              {recordedEntries.map(({ log, student }) => {
                if (!student) return null;
                const timeText = new Intl.DateTimeFormat("id-ID", {
                  timeZone: "Asia/Jakarta",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                }).format(new Date(log.recorded_at));

                const waLink =
                  sessionState.teacher && activeClass && sessionState.teacher.wa_mode !== "OFF"
                    ? buildWhatsAppDeepLink(
                        student.parent_wa_number,
                        buildParentWhatsAppMessage({
                          schoolName: sessionState.teacher.school_name,
                          studentName: student.full_name,
                          classLabel: activeClass.subject_name
                            ? `${activeClass.class_name} (${activeClass.subject_name})`
                            : activeClass.class_name,
                          status: log.status,
                          timeText,
                          dateText: dateStr,
                          teacherName: sessionState.teacher.name,
                          note: log.note,
                        })
                      )
                    : null;

                return (
                  <div
                    key={log.id}
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--md-primary-container)] text-[10px] font-bold text-[var(--md-on-primary-container)]">
                          {initialsOf(student.full_name)}
                        </span>
                        <span className="text-sm font-semibold">
                          {student.full_name}
                        </span>
                        {student.mutation_tag && (
                          <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            {student.mutation_tag}
                          </span>
                        )}
                        <span className={BADGE_CLASSES[log.status]}>
                          {STATUS_LABELS[log.status]}
                        </span>
                      </div>
                      <div className="mt-1 pl-[38px] text-[11px] text-[var(--md-on-surface-variant)]">
                        {timeText} WIB ·{" "}
                        {log.input_method === "BARCODE_SCAN"
                          ? "Scan Barcode"
                          : "Input Manual"}
                        {log.note ? ` · Ket: ${log.note}` : ""}
                      </div>
                    </div>

                    {!student.mutation_tag && (
                      <div className="flex items-center gap-2 shrink-0">
                        {waLink && (
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[var(--md-primary)] px-3 text-[11.5px] font-semibold text-[var(--md-on-primary)] transition hover:opacity-90"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WA Wali
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setManualStudent(student);
                            setManualOpen(true);
                          }}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 text-[11.5px] font-semibold text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)]"
                        >
                          Ubah
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {activeClass && (
        <ManualAbsentModal
          open={manualOpen}
          onClose={() => setManualOpen(false)}
          classId={activeClass.id}
          sessionDate={dateStr}
          students={students}
          initialStudent={manualStudent}
          onSaved={(res) => {
            setToastMsg(res.message);
            triggerRefresh();
          }}
        />
      )}

      <ChangePasswordModal
        open={pwModalOpen}
        onClose={() => setPwModalOpen(false)}
        onSuccess={() => {
          setToastMsg("Kata sandi pribadi guru berhasil diperbarui.");
          void sessionState.refreshProfile();
        }}
      />
    </AppShell>
  );
}
