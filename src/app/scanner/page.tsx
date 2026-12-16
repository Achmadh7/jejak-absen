"use client";

import { Scanner, type IDetectedBarcode } from "@yudiel/react-qr-scanner";
import {
  Camera,
  CheckCircle2,
  ClipboardEdit,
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

  const latest = recentScans[0] ?? null;

  return (
    <AppShell
      teacher={sessionState.teacher}
      classes={sessionState.classes}
      selectedClassId={sessionState.selectedClassId}
      onSelectClass={sessionState.setSelectedClassId}
    >
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-7 rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-lg font-bold flex items-center gap-2">
                <Camera className="w-5 h-5 text-[var(--md-primary)]" />
                <span>Scan Barcode Siswa</span>
              </h1>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                Kelas aktif: {sessionState.selectedClass?.class_name}
                {sessionState.selectedClass?.subject_name
                  ? ` (${sessionState.selectedClass.subject_name})`
                  : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface)] px-3 text-xs font-semibold"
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

          <div className="overflow-hidden rounded-2xl border border-[var(--md-outline-variant)] bg-black aspect-square sm:aspect-[4/3] relative">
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
          </div>

          {cameraError && (
            <div className="rounded-2xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] p-3.5 text-xs font-medium">
              Kamera belum aktif ({cameraError}). Pastikan izin kamera Android/Browser aktif, atau gunakan input NIS di bawah.
            </div>
          )}

          <form
            onSubmit={handleManualBarcodeSubmit}
            className="rounded-2xl bg-[var(--md-surface)] border border-[var(--md-outline-variant)] p-3.5 space-y-2"
          >
            <label
              htmlFor="manual-barcode-input"
              className="flex items-center gap-1.5 text-xs font-bold"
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
                className="flex-1 min-h-[42px] rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] px-3 text-sm font-mono-code"
              />
              <button
                type="submit"
                disabled={processing}
                className="min-h-[42px] rounded-xl bg-[var(--md-primary)] text-[var(--md-on-primary)] px-4 text-xs font-bold"
              >
                {processing ? "Proses..." : "Catat"}
              </button>
            </div>
          </form>

          {scanError && (
            <div className="rounded-2xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] p-3.5 text-xs font-semibold">
              {scanError}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 space-y-4">
          {latest ? (
            <div className="rounded-3xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] border border-[var(--md-outline-variant)] p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {latest.duplicate
                    ? "Sudah Tercatat Sebelumnya"
                    : "Scan Berhasil Disimpan"}
                </span>
              </div>
              <div>
                <h2 className="text-xl font-bold">{latest.student.full_name}</h2>
                <p className="text-xs opacity-85 font-mono-code">
                  NIS {latest.student.nis} | Status:{" "}
                  {STATUS_LABELS[latest.log.status]}
                </p>
              </div>
              {latest.waLink && (
                <a
                  href={latest.waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--md-primary)] text-[var(--md-on-primary)] px-4 text-xs font-bold"
                >
                  <MessageCircle className="w-4 h-4" />
                  Kirim Kabar Hadir ke WA Orang Tua
                </a>
              )}
            </div>
          ) : (
            <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-5 text-sm text-[var(--md-on-surface-variant)]">
              Arahkan QR Code kartu pelajar ke kamera. Hasil scan akan muncul di sini dan langsung masuk ke rekap kelas Anda.
            </div>
          )}

          <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">
                Riwayat Scan Sesi Ini ({recentScans.length})
              </h2>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1 text-xs font-bold text-[var(--md-primary)] underline"
              >
                <ClipboardEdit className="w-3.5 h-3.5" />
                Input Tidak Masuk
              </Link>
            </div>
            {recentScans.length === 0 ? (
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                Belum ada siswa yang discan pada layar ini.
              </p>
            ) : (
              <div className="divide-y divide-[var(--md-outline-variant)] rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)]">
                {recentScans.map((item) => (
                  <div
                    key={item.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">
                        {item.student.full_name}
                      </div>
                      <div className="font-mono-code text-[11px] text-[var(--md-on-surface-variant)]">
                        {item.student.barcode_value}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] px-2.5 py-0.5 font-bold">
                      {STATUS_LABELS[item.log.status]}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
