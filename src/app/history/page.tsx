"use client";

import { Download, FileSpreadsheet, RefreshCw } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useTeacherSession } from "@/hooks/useTeacherSession";
import { STATUS_LABELS } from "@/lib/attendance-rules";
import type { AttendanceLog, StudentRecord } from "@/lib/types";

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

  const studentMap = useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students]
  );

  const studentRecap = useMemo(() => {
    return students.map((stu) => {
      const stuLogs = logs.filter((l) => l.student_id === stu.id);
      const counts = { H: 0, T: 0, S: 0, I: 0, A: 0 };
      for (const l of stuLogs) {
        counts[l.status]++;
      }
      return { student: stu, counts, total: stuLogs.length };
    });
  }, [students, logs]);

  if (sessionState.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm">
        Memuat halaman rekap & ekspor Excel...
      </div>
    );
  }
  if (!sessionState.teacher) return null;

  const exportUrl = sessionState.selectedClassId
    ? `/api/export/excel?classId=${encodeURIComponent(sessionState.selectedClassId)}&month=${month}&year=${year}`
    : "#";

  return (
    <AppShell
      teacher={sessionState.teacher}
      classes={sessionState.classes}
      selectedClassId={sessionState.selectedClassId}
      onSelectClass={sessionState.setSelectedClassId}
    >
      <div className="space-y-5">
        <section className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold tracking-tight">
                Rekap Bulanan & Ekspor Excel
              </h1>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                Unduh laporan Excel 3 sheet (Rekap Bulanan dengan rumus COUNTIF, Log Keterangan, Data Barcode Siswa) khusus data milik Anda.
              </p>
            </div>
            <a
              href={exportUrl}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-2xl bg-[var(--md-primary)] text-[var(--md-on-primary)] px-4 text-sm font-bold"
            >
              <Download className="w-4 h-4" />
              Ekspor Excel (.xlsx)
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Pilih bulan"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="min-h-[42px] rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface)] px-3 text-sm font-semibold"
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
              className="w-24 min-h-[42px] rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface)] px-3 text-sm font-semibold tabular-nums"
            />
            <button
              type="button"
              onClick={triggerRefresh}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 text-xs font-semibold"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              Segarkan
            </button>
          </div>
        </section>

        {errorMsg && (
          <div className="rounded-2xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] p-4 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        {/* Per-student Recap Table */}
        <section className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[var(--md-primary)]" />
            <h2 className="text-base font-bold">
              Ringkasan Kehadiran {MONTHS[month - 1]} {year}
            </h2>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--md-outline-variant)] bg-[var(--md-surface-container-high)]">
                  <th className="p-3 font-bold">Nama Siswa</th>
                  <th className="p-3 font-bold">NIS</th>
                  <th className="p-3 font-bold text-center">H</th>
                  <th className="p-3 font-bold text-center">T</th>
                  <th className="p-3 font-bold text-center">S</th>
                  <th className="p-3 font-bold text-center">I</th>
                  <th className="p-3 font-bold text-center">A</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--md-outline-variant)]">
                {studentRecap.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="p-4 text-center text-[var(--md-on-surface-variant)]"
                    >
                      Belum ada siswa pada kelas ini.
                    </td>
                  </tr>
                ) : (
                  studentRecap.map(({ student, counts }) => (
                    <tr key={student.id}>
                      <td className="p-3 font-semibold">{student.full_name}</td>
                      <td className="p-3 font-mono-code text-[var(--md-on-surface-variant)]">
                        {student.nis}
                      </td>
                      <td className="p-3 text-center tabular-nums font-bold">
                        {counts.H}
                      </td>
                      <td className="p-3 text-center tabular-nums font-bold">
                        {counts.T}
                      </td>
                      <td className="p-3 text-center tabular-nums font-bold">
                        {counts.S}
                      </td>
                      <td className="p-3 text-center tabular-nums font-bold">
                        {counts.I}
                      </td>
                      <td className="p-3 text-center tabular-nums font-bold">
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
        <section className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-5 space-y-3">
          <h2 className="text-base font-bold">
            Log Harian & Keterangan Manual ({logs.length})
          </h2>
          {logs.length === 0 ? (
            <div className="rounded-2xl bg-[var(--md-surface)] border border-[var(--md-outline-variant)] p-4 text-xs text-[var(--md-on-surface-variant)]">
              Belum ada aktivitas absensi pada bulan {MONTHS[month - 1]} {year}.
            </div>
          ) : (
            <div className="divide-y divide-[var(--md-outline-variant)] rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)]">
              {logs.map((log) => {
                const stu = studentMap.get(log.student_id);
                return (
                  <div
                    key={log.id}
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-sm">
                        {stu?.full_name ?? "Siswa"} ({log.session_date})
                      </div>
                      <div className="text-[var(--md-on-surface-variant)]">
                        {log.input_method === "BARCODE_SCAN"
                          ? "Scan Barcode"
                          : "Input Manual"}
                        {log.note ? ` | Keterangan: ${log.note}` : ""}
                      </div>
                    </div>
                    <span className="rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] px-3 py-1 font-bold">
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
