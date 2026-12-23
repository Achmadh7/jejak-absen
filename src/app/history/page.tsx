"use client";

import { Download, FileSpreadsheet, FileText, RefreshCw } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AiSummaryPanel } from "@/components/AiSummaryPanel";
import { AppShell } from "@/components/AppShell";
import { useAutoSync } from "@/hooks/useAutoSyncTick";
import { useTeacherSession } from "@/hooks/useTeacherSession";
import { STATUS_LABELS } from "@/lib/attendance-rules";
import type {
  AttendanceLog,
  HistoricalStudentRecord,
  StudentRecord,
} from "@/lib/types";

const MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export default function HistoryAndExportPage() {
  const sessionState = useTeacherSession();
  const now = useMemo(() => new Date(), []);
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [loading, setLoading] = useState(false);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [historicalStudents, setHistoricalStudents] = useState<
    HistoricalStudentRecord[]
  >([]);
  const [logs, setLogs] = useState<Array<AttendanceLog & { session_date: string }>>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    if (!sessionState.selectedClassId) return;
    let active = true;
    fetch(
      `/api/attendance/history?classId=${encodeURIComponent(sessionState.selectedClassId)}&month=${month}&year=${year}`,
      { cache: "no-store" }
    )
      .then(async (res) => {
        const json = (await res.json()) as {
          students?: StudentRecord[];
          historicalStudents?: HistoricalStudentRecord[];
          logs?: Array<AttendanceLog & { session_date: string }>;
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setErrorMsg(json.error ?? "Gagal memuat riwayat bulanan.");
          return;
        }
        setErrorMsg(null);
        setStudents(json.students ?? []);
        setHistoricalStudents(json.historicalStudents ?? []);
        setLogs(json.logs ?? []);
      })
      .catch(() => {
        if (active) setErrorMsg("Koneksi gagal saat mengambil riwayat.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [sessionState.selectedClassId, month, year, refreshTick]);

  const triggerRefresh = useCallback(() => {
    setLoading(true);
    setRefreshTick((t) => t + 1);
  }, []);

  const silentSync = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  useAutoSync({
    enabled: Boolean(sessionState.selectedClassId),
    onSync: silentSync,
  });

  const studentMap = useMemo(() => {
    const map = new Map<
      string,
      StudentRecord & { mutation_tag?: HistoricalStudentRecord["mutation_tag"] }
    >(students.map((s) => [s.id, s]));
    for (const hs of historicalStudents) {
      if (!map.has(hs.id)) map.set(hs.id, hs);
    }
    return map;
  }, [students, historicalStudents]);

  const studentRecap = useMemo(() => {
    const combined: Array<
      StudentRecord & { mutation_tag?: HistoricalStudentRecord["mutation_tag"] }
    > = [...students];
    const seen = new Set(students.map((s) => s.id));
    for (const hs of historicalStudents) {
      if (!seen.has(hs.id)) {
        seen.add(hs.id);
        combined.push(hs);
      }
    }
    return combined.map((stu) => {
      const stuLogs = logs.filter((l) => l.student_id === stu.id);
      const counts = { H: 0, S: 0, I: 0, A: 0 };
      for (const l of stuLogs) {
        const key = l.status === "T" ? "H" : l.status;
        counts[key]++;
      }
      return { student: stu, counts, total: stuLogs.length };
    });
  }, [students, historicalStudents, logs]);

  if (sessionState.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm">
        Memuat halaman rekap & ekspor Excel...
      </div>
    );
  }
  if (!sessionState.teacher) return null;

  const exportQuery = sessionState.selectedClassId
    ? `classId=${encodeURIComponent(sessionState.selectedClassId)}&month=${month}&year=${year}`
    : "";
  const exportExcelUrl = exportQuery ? `/api/export/excel?${exportQuery}` : "#";
  const exportPdfUrl = exportQuery ? `/api/export/pdf?${exportQuery}` : "#";

  const statusBadgeClass: Record<string, string> = {
    H: "jh-badge jh-badge-ok",
    T: "jh-badge jh-badge-ok",
    S: "jh-badge jh-badge-info",
    I: "jh-badge jh-badge-violet",
    A: "jh-badge jh-badge-danger",
  };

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
              <span className="jh-eyebrow">Rekap &amp; Laporan</span>
              <h1 className="mt-1.5 text-[24px] font-bold leading-tight tracking-[-0.02em]">
                Rekap Bulanan &amp; Ekspor
              </h1>
              <p className="mt-1 max-w-[62ch] text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                Unduh laporan bulanan dalam format Excel 3 sheet (.xlsx) atau dokumen cetak PDF (.pdf) khusus data kelas milik Anda.
              </p>
            </div>
            <div
              role="group"
              aria-label="Ekspor laporan bulanan"
              className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-1"
            >
              <a
                href={exportExcelUrl}
                aria-disabled={!exportQuery}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[var(--md-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-primary)] transition hover:opacity-90 ${
                  !exportQuery ? "pointer-events-none opacity-50" : ""
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                Excel (.xlsx)
              </a>
              <a
                href={exportPdfUrl}
                aria-disabled={!exportQuery}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)] hover:text-[var(--md-primary)] ${
                  !exportQuery ? "pointer-events-none opacity-50" : ""
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                PDF (.pdf)
              </a>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Pilih bulan"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="min-h-[38px] min-w-[148px] rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 text-xs font-semibold text-[var(--md-on-surface)] outline-none"
            >
              {MONTHS.map((name, i) => (
                <option key={name} value={i + 1}>
                  {name}
                </option>
              ))}
            </select>
            <input
              type="number"
              aria-label="Tahun"
              min={2024}
              max={2035}
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="min-h-[38px] w-24 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 text-center text-xs font-semibold tabular-nums text-[var(--md-on-surface)] outline-none"
            />
            <button
              type="button"
              onClick={triggerRefresh}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)]"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              Segarkan
            </button>
          </div>
        </section>

        <AiSummaryPanel
          key={`${sessionState.selectedClassId}-${month}-${year}`}
          classId={sessionState.selectedClassId}
          month={month}
          year={year}
          periodLabel={`${MONTHS[month - 1]} ${year}`}
        />

        {errorMsg && (
          <div className="rounded-xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] px-4 py-3 text-xs font-semibold">
            {errorMsg}
          </div>
        )}

        {/* Per-student Recap Table */}
        <section className="rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 sm:px-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight">
              <FileSpreadsheet className="w-4 h-4 text-[var(--md-primary)]" />
              Ringkasan Kehadiran {MONTHS[month - 1]} {year}
            </h2>
            <span className="jh-badge jh-badge-muted">
              {studentRecap.length} siswa
            </span>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-y border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[10px] uppercase tracking-[0.12em] text-[var(--md-on-surface-variant)]">
                  <th className="px-4 py-2.5 font-bold sm:px-5">Nama Siswa</th>
                  <th className="px-3 py-2.5 font-bold">NIS</th>
                  <th className="px-3 py-2.5 font-bold text-center">H</th>
                  <th className="px-3 py-2.5 font-bold text-center">S</th>
                  <th className="px-3 py-2.5 font-bold text-center">I</th>
                  <th className="px-3 py-2.5 pr-4 font-bold text-center sm:pr-5">A</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--md-outline-variant)]">
                {studentRecap.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="p-6 text-center text-[var(--md-on-surface-variant)]"
                    >
                      Belum ada siswa pada kelas ini.
                    </td>
                  </tr>
                ) : (
                  studentRecap.map(({ student, counts }) => (
                    <tr key={student.id} className="hover:bg-[var(--md-surface)]">
                      <td className="px-4 py-2.5 font-semibold sm:px-5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{student.full_name}</span>
                          {student.mutation_tag && (
                            <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              {student.mutation_tag}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono-code text-[11px] text-[var(--md-on-surface-variant)]">
                        {student.nis}
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums font-bold text-[var(--jh-ok)]">
                        {counts.H}
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums font-bold text-[var(--jh-sick)]">
                        {counts.S}
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums font-bold text-[var(--jh-permit)]">
                        {counts.I}
                      </td>
                      <td className="px-3 py-2.5 pr-4 text-center tabular-nums font-bold text-[var(--jh-absent)] sm:pr-5">
                        {counts.A}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Chronological Logs */}
        <section className="rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold tracking-tight">
              Log Harian &amp; Keterangan Manual
            </h2>
            <span className="jh-badge jh-badge-muted">{logs.length} entri</span>
          </div>
          {logs.length === 0 ? (
            <div className="rounded-xl bg-[var(--md-surface)] border border-[var(--md-outline-variant)] p-4 text-xs text-[var(--md-on-surface-variant)]">
              Belum ada aktivitas absensi pada bulan {MONTHS[month - 1]} {year}.
            </div>
          ) : (
            <div className="divide-y divide-[var(--md-outline-variant)] rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] overflow-hidden">
              {logs.map((log) => {
                const stu = studentMap.get(log.student_id);
                return (
                  <div
                    key={log.id}
                    className="px-3.5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold flex flex-wrap items-center gap-1.5">
                        <span>{stu?.full_name ?? "Siswa Mutasi"}</span>
                        {stu?.mutation_tag && (
                          <span className="rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                            {stu.mutation_tag}
                          </span>
                        )}
                        <span className="font-normal text-[11px] text-[var(--md-on-surface-variant)]">
                          · {log.session_date}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--md-on-surface-variant)]">
                        {log.input_method === "BARCODE_SCAN"
                          ? "Scan Barcode"
                          : "Input Manual"}
                        {log.note ? ` · Ket: ${log.note}` : ""}
                      </div>
                    </div>
                    <span
                      className={
                        statusBadgeClass[log.status] ?? "jh-badge jh-badge-muted"
                      }
                    >
                      {STATUS_LABELS[log.status]}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
