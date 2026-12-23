"use client";

import { Scanner, type IDetectedBarcode } from "@yudiel/react-qr-scanner";
import {
  CheckCircle2,
  ClipboardEdit,
  Clock,
  Keyboard,
  MessageCircle,
  Pause,
  Play,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useTeacherSession } from "@/hooks/useTeacherSession";
import { STATUS_LABELS } from "@/lib/attendance-rules";
import type { AttendanceLog, StudentRecord } from "@/lib/types";

interface ScanResultEntry {
  id: string;
  student: StudentRecord;
  log: AttendanceLog;
  duplicate: boolean;
  message: string;
  waLink: string | null;
}

export default function ScannerPage() {
  const sessionState = useTeacherSession();
  const [paused, setPaused] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualBarcode, setManualBarcode] = useState("");
  const [processing, setProcessing] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [recentScans, setRecentScans] = useState<ScanResultEntry[]>([]);
  const [activeScanId, setActiveScanId] = useState<string | null>(null);

  const lastScanRef = useRef<{ code: string; time: number }>({
    code: "",
    time: 0,
  });

  const submitBarcode = useCallback(
    async (rawCode: string) => {
      if (!sessionState.selectedClassId) return;
      const trimmed = rawCode.trim();
      if (!trimmed) return;

      const now = Date.now();
      if (
        lastScanRef.current.code === trimmed &&
        now - lastScanRef.current.time < 3000
      ) {
        return;
      }
      lastScanRef.current = { code: trimmed, time: now };

      setProcessing(true);
      setScanError(null);

      try {
        const res = await fetch("/api/attendance/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            classId: sessionState.selectedClassId,
            rawBarcode: trimmed,
          }),
        });
        const json = (await res.json()) as {
          error?: string;
          duplicate?: boolean;
          message?: string;
          student?: StudentRecord;
          log?: AttendanceLog;
          waLink?: string | null;
        };

        if (!res.ok || !json.student || !json.log) {
          setScanError(json.error ?? "Barcode tidak dikenali di kelas ini.");
          return;
        }

        const entry: ScanResultEntry = {
          id: `${json.log.id}-${now}`,
          student: json.student,
          log: json.log,
          duplicate: Boolean(json.duplicate),
          message: json.message ?? "Tercatat hadir.",
          waLink: json.waLink ?? null,
        };
        setRecentScans((prev) => [entry, ...prev].slice(0, 10));
        setActiveScanId(entry.id);
      } catch {
        setScanError("Gagal mengirim hasil scan ke server.");
      } finally {
        setProcessing(false);
      }
    },
    [sessionState.selectedClassId]
  );

  function handleCameraDetect(detectedCodes: IDetectedBarcode[]) {
    const first = detectedCodes[0]?.rawValue;
    if (first && !processing) {
      void submitBarcode(first);
    }
  }

  async function handleManualBarcodeSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualBarcode.trim()) return;
    lastScanRef.current = { code: "", time: 0 };
    await submitBarcode(manualBarcode);
    setManualBarcode("");
  }

  if (sessionState.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm">
        Menyiapkan kamera scanner...
      </div>
    );
  }
  if (!sessionState.teacher) return null;

  const latest = recentScans.find((s) => s.id === activeScanId) ?? null;

  const statusBadgeClass: Record<string, string> = {
    H: "jh-badge jh-badge-ok",
    T: "jh-badge jh-badge-ok",
    S: "jh-badge jh-badge-info",
    I: "jh-badge jh-badge-violet",
    A: "jh-badge jh-badge-danger",
  };

  const latestTimeText = latest
    ? new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date(latest.log.recorded_at))
    : "";

  return (
    <AppShell
      teacher={sessionState.teacher}
      classes={sessionState.classes}
      selectedClassId={sessionState.selectedClassId}
      onSelectClass={sessionState.setSelectedClassId}
    >
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-7 overflow-hidden rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)]">
          <div className="flex flex-wrap items-center justify-between gap-2 p-4 sm:p-5">
            <div>
              <span className="jh-eyebrow">Pemindai Kartu</span>
              <h1 className="mt-1.5 text-[22px] font-bold leading-tight tracking-[-0.02em]">
                Scan Kartu Siswa
              </h1>
              <p className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
                Kelas aktif: {sessionState.selectedClass?.class_name}
                {sessionState.selectedClass?.subject_name
                  ? ` (${sessionState.selectedClass.subject_name})`
                  : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="jh-btn jh-btn-ghost text-xs"
            >
              {paused ? (
                <>
                  <Play className="w-4 h-4" />
                  Lanjutkan Kamera
                </>
              ) : (
                <>
                  <Pause className="w-4 h-4" />
                  Jeda Kamera
                </>
              )}
            </button>
          </div>

          <div className="relative aspect-square sm:aspect-[4/3] bg-[#0B1B1F] overflow-hidden">
            <Scanner
              onScan={handleCameraDetect}
              onError={(err) => {
                const msg =
                  err instanceof Error
                    ? err.message
                    : "Izin kamera ditolak atau kamera tidak tersedia di perangkat ini.";
                setCameraError(msg);
              }}
              formats={["qr_code", "code_128"]}
              paused={paused}
              allowMultiple={true}
              scanDelay={1500}
              sound={true}
              constraints={{ facingMode: "environment" }}
              styles={{
                container: { width: "100%", height: "100%" },
                video: { width: "100%", height: "100%", objectFit: "cover" },
              }}
            />

            {/* Viewfinder overlay */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <div className="relative aspect-square w-[64%] max-w-[300px]">
                <span className="absolute left-0 top-0 h-8 w-8 rounded-tl-[10px] border-l-[3px] border-t-[3px] border-[#60A5FA]" />
                <span className="absolute right-0 top-0 h-8 w-8 rounded-tr-[10px] border-r-[3px] border-t-[3px] border-[#60A5FA]" />
                <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-[10px] border-b-[3px] border-l-[3px] border-[#60A5FA]" />
                <span className="absolute bottom-0 right-0 h-8 w-8 rounded-br-[10px] border-b-[3px] border-r-[3px] border-[#60A5FA]" />
                {!paused && <span className="jh-laser" />}
              </div>
            </div>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-4 pb-3 pt-8 text-center"
            >
              <p className="text-[12px] font-semibold text-white">
                Arahkan ke kartu siswa
              </p>
              <p className="mt-0.5 text-[10.5px] text-[#C7D9D7]">
                Posisikan QR Code atau barcode Code 128 di dalam bingkai.
              </p>
            </div>
          </div>

          <div className="space-y-3 p-4 sm:p-5">
            {cameraError && (
              <div className="rounded-xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] p-3.5 text-xs font-medium">
                Kamera belum aktif ({cameraError}). Pastikan izin kamera Android/Browser aktif, atau gunakan input NIS di bawah.
              </div>
            )}

            <form
              onSubmit={handleManualBarcodeSubmit}
              className="rounded-xl bg-[var(--md-surface)] border border-[var(--md-outline-variant)] p-3.5 space-y-2"
            >
              <label
                htmlFor="manual-barcode-input"
                className="flex items-center gap-1.5 text-[11.5px] font-bold"
              >
                <Keyboard className="w-4 h-4 text-[var(--md-primary)]" />
                <span>Input Cepat Kode / NIS (Alternatif Scanner)</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="manual-barcode-input"
                  type="text"
                  value={manualBarcode}
                  onChange={(e) => setManualBarcode(e.target.value)}
                  placeholder="Contoh: STD:20260101 atau 20260101"
                  className="jh-input flex-1 font-mono-code text-xs sm:text-sm"
                />
                <button
                  type="submit"
                  disabled={processing}
                  className="jh-btn jh-btn-primary shrink-0 text-xs"
                >
                  {processing ? "Proses..." : "Catat"}
                </button>
              </div>
            </form>

            {scanError && (
              <div className="rounded-xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] p-3.5 text-xs font-semibold">
                {scanError}
              </div>
            )}
          </div>
        </section>

        <section className="lg:col-span-5 space-y-4">
          {latest ? (
            <div className="rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-4 shadow-[0_12px_30px_-18px_rgba(4,16,18,0.35)] space-y-3">
              <div className="mx-auto h-1 w-10 rounded-full bg-[var(--md-outline-variant)]" />
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#C2E0D6] bg-[#E3F1EC] text-[#0C6B5C]">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--jh-ok)]">
                    {latest.duplicate ? "Sudah tercatat" : "Scan berhasil"}
                  </span>
                  <h2 className="truncate text-sm font-semibold leading-snug">
                    {latest.student.full_name}
                  </h2>
                  <p className="truncate text-[11px] text-[var(--md-on-surface-variant)]">
                    NIS {latest.student.nis} · Kelas{" "}
                    {sessionState.selectedClass?.class_name ?? "-"}
                  </p>
                </div>
                <span className={statusBadgeClass[latest.log.status] ?? "jh-badge jh-badge-muted"}>
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  {STATUS_LABELS[latest.log.status]}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--md-outline-variant)] pt-3 text-[11px] text-[var(--md-on-surface-variant)]">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  {latestTimeText} WIB
                </span>
                <span className="h-1 w-1 rounded-full bg-current opacity-40" />
                <span>
                  {latest.log.input_method === "BARCODE_SCAN"
                    ? "Scan barcode"
                    : "Input manual"}
                </span>
                {latest.log.note && (
                  <>
                    <span className="h-1 w-1 rounded-full bg-current opacity-40" />
                    <span className="truncate">Ket: {latest.log.note}</span>
                  </>
                )}
              </div>

              {latest.waLink && (
                <a
                  href={latest.waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="jh-btn jh-btn-soft w-full text-xs"
                >
                  <MessageCircle className="w-4 h-4" />
                  Kirim Kabar Hadir ke WA Orang Tua
                </a>
              )}

              <div className="grid grid-cols-[1fr_1.25fr] gap-2">
                <Link
                  href="/dashboard"
                  className="jh-btn jh-btn-ghost text-xs"
                >
                  <ClipboardEdit className="w-4 h-4" />
                  Input manual
                </Link>
                <button
                  type="button"
                  onClick={() => setActiveScanId(null)}
                  className="jh-btn jh-btn-primary text-xs"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Selesai
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-[var(--md-surface-container)] border border-dashed border-[var(--md-outline-variant)] p-5 text-center">
              <p className="text-sm font-semibold">Belum ada hasil scan aktif</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                Arahkan QR Code kartu pelajar ke kamera. Hasil scan akan muncul di sini dan langsung masuk ke rekap kelas Anda.
              </p>
            </div>
          )}

          <div className="rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">
                Riwayat Scan Sesi Ini{" "}
                <span className="jh-badge jh-badge-muted ml-1">
                  {recentScans.length}
                </span>
              </h2>
              <Link
                href="/dashboard"
                className="text-[11px] font-bold text-[var(--md-primary)] underline"
              >
                Input Tidak Masuk
              </Link>
            </div>
            {recentScans.length === 0 ? (
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                Belum ada siswa yang discan pada layar ini.
              </p>
            ) : (
              <div className="divide-y divide-[var(--md-outline-variant)] rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] overflow-hidden">
                {recentScans.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveScanId(item.id)}
                    className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left text-xs transition hover:bg-[var(--md-surface-container)] ${
                      item.id === activeScanId ? "bg-[var(--md-surface-container)]" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">
                        {item.student.full_name}
                      </div>
                      <div className="font-mono-code text-[10.5px] text-[var(--md-on-surface-variant)]">
                        {item.student.barcode_value}
                      </div>
                    </div>
                    <span className={`${statusBadgeClass[item.log.status] ?? "jh-badge jh-badge-muted"} shrink-0`}>
                      {STATUS_LABELS[item.log.status]}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
