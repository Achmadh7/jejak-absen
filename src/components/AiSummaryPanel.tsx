"use client";

import { Sparkles } from "lucide-react";
import React, { useState } from "react";

interface AiSummaryPanelProps {
  classId: string;
  month: number;
  year: number;
  periodLabel: string;
}

export function AiSummaryPanel({
  classId,
  month,
  year,
  periodLabel,
}: AiSummaryPanelProps) {
  const [summary, setSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canGenerate = Boolean(classId);

  async function handleGenerate() {
    if (!canGenerate || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classId, month, year }),
      });
      const json = (await res.json()) as {
        summary?: string;
        error?: string;
      };
      if (!res.ok || !json.summary) {
        setError(json.error ?? "Gagal membuat ringkasan AI.");
        return;
      }
      setSummary(json.summary);
    } catch {
      setError("Koneksi gagal saat menghubungi gateway AI.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-[var(--md-primary)] mt-0.5 shrink-0" />
          <div>
            <span className="jh-eyebrow">Asisten AI</span>
            <h2 className="mt-1 text-[18px] font-bold leading-tight tracking-[-0.01em]">
              Ringkasan AI MaikaVerse
            </h2>
            <p className="mt-1 max-w-[62ch] text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
              Ubah rekap kehadiran {periodLabel} menjadi naratif singkat yang
              siap dibagikan ke orang tua atau kepala sekolah.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={!canGenerate || loading}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--md-primary)] px-4 py-2 text-xs font-semibold text-[var(--md-on-primary)] transition hover:opacity-90 disabled:opacity-55"
        >
          <Sparkles className={`w-4 h-4 ${loading ? "animate-pulse" : ""}`} />
          {loading ? "Menyusun ringkasan..." : "Buat Ringkasan AI"}
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] px-3.5 py-2.5 text-xs font-semibold">
          {error}
        </div>
      )}

      {summary && (
        <div className="rounded-xl bg-[var(--md-surface)] border border-[var(--md-outline-variant)] px-4 py-3.5">
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--md-on-surface)]">
            {summary}
          </p>
        </div>
      )}
    </section>
  );
}