"use client";

import React, { useMemo, useState } from "react";
import type { SchoolClassOverviewItem, TrafficPoint } from "@/lib/types";

interface AttendanceTrafficChartProps {
  trafficSeries: TrafficPoint[];
  schoolClassesOverview: SchoolClassOverviewItem[];
  rangeDays: 7 | 14 | 30;
  onRangeChange: (days: 7 | 14 | 30) => void;
  onSelectClass?: (schoolClassId: string) => void;
}

const CHART_HEIGHT = 240;
const CHART_WIDTH = 760;
const PAD_LEFT = 42;
const PAD_RIGHT = 44;
const PAD_TOP = 18;
const PAD_BOTTOM = 34;

export function AttendanceTrafficChart({
  trafficSeries,
  schoolClassesOverview,
  rangeDays,
  onRangeChange,
  onSelectClass,
}: AttendanceTrafficChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const activePoint = useMemo(() => {
    if (trafficSeries.length === 0) return null;
    if (hoveredIdx !== null && trafficSeries[hoveredIdx]) {
      return trafficSeries[hoveredIdx];
    }
    const lastWithData = [...trafficSeries]
      .reverse()
      .find((pt) => pt.totalLogs > 0);
    return lastWithData ?? trafficSeries[trafficSeries.length - 1];
  }, [trafficSeries, hoveredIdx]);

  const maxDailyLogs = useMemo(() => {
    const peak = Math.max(...trafficSeries.map((p) => p.totalLogs), 0);
    if (peak <= 5) return 10;
    return Math.ceil(peak / 10) * 10;
  }, [trafficSeries]);

  const innerW = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
  const innerH = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

  const hasAnyLogs = useMemo(
    () => trafficSeries.some((pt) => pt.totalLogs > 0),
    [trafficSeries]
  );

  const ratePolyline = useMemo(() => {
    if (trafficSeries.length === 0) return "";
    const slotW = innerW / trafficSeries.length;
    return trafficSeries
      .map((pt, idx) => {
        const cx = PAD_LEFT + idx * slotW + slotW / 2;
        const clampedRate = Math.max(0, Math.min(100, pt.presentRate));
        const cy = PAD_TOP + innerH - (clampedRate / 100) * innerH;
        return `${cx.toFixed(1)},${cy.toFixed(1)}`;
      })
      .join(" ");
  }, [trafficSeries, innerW, innerH]);

  const slotW = trafficSeries.length > 0 ? innerW / trafficSeries.length : innerW;
  const barWidth = Math.max(8, Math.min(28, slotW * 0.56));
  const labelStride = trafficSeries.length > 15 ? 4 : trafficSeries.length > 10 ? 2 : 1;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(290px,1fr)]">
      {/* Daily Stacked Bar + Presence Rate Trend SVG */}
      <div className="md3-card flex flex-col justify-between p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold tracking-tight">
              Grafik Trafik Kehadiran Siswa
            </h2>
            <p className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
              Rekap harian status scan &amp; input manual guru dalam {rangeDays} hari terakhir.
            </p>
          </div>
          <div
            className="inline-flex rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-0.5"
            role="group"
            aria-label="Rentang grafik kehadiran"
          >
            {([7, 14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                aria-pressed={rangeDays === days}
                onClick={() => {
                  setHoveredIdx(null);
                  onRangeChange(days);
                }}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-[var(--md-primary)] ${
                  rangeDays === days
                    ? "bg-[var(--md-primary)] text-[var(--md-on-primary)]"
                    : "text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)]"
                }`}
              >
                {days} Hari
              </button>
            ))}
          </div>
        </div>

        {/* Active Point Detail Bar (no clipping, accessible readout) */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 py-2 text-xs">
          {activePoint ? (
            <>
              <div className="flex items-center gap-2 font-semibold">
                <span className="rounded-lg bg-[var(--md-primary-container)] px-2 py-0.5 text-[var(--md-on-primary-container)]">
                  {activePoint.label} ({activePoint.date})
                </span>
                <span className="tabular-nums text-[var(--md-on-surface-variant)]">
                  Total Log: <strong className="text-[var(--md-on-surface)]">{activePoint.totalLogs}</strong>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 tabular-nums">
                <span className="text-emerald-700 dark:text-emerald-300">
                  Hadir: <strong>{activePoint.hadir}</strong>
                </span>
                <span className="text-amber-700 dark:text-amber-300">
                  Telat: <strong>{activePoint.terlambat}</strong>
                </span>
                <span className="text-sky-700 dark:text-sky-300">
                  Sakit: <strong>{activePoint.sakit}</strong>
                </span>
                <span className="text-teal-700 dark:text-teal-300">
                  Izin: <strong>{activePoint.izin}</strong>
                </span>
                <span className="text-rose-700 dark:text-rose-300">
                  Alpa: <strong>{activePoint.alpa}</strong>
                </span>
                <span className="rounded-full bg-[var(--md-secondary-container)] px-2 py-0.5 font-bold text-[var(--md-on-secondary-container)]">
                  {activePoint.presentRate}% Hadir
                </span>
              </div>
            </>
          ) : (
            <span className="text-[var(--md-on-surface-variant)]">
              Belum ada titik data harian.
            </span>
          )}
        </div>

        {/* Responsive SVG Chart */}
        <div className="relative mt-3 w-full">
          <svg
            viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
            className="h-56 w-full select-none overflow-visible"
            role="img"
            aria-label={`Diagram batang trafik kehadiran siswa ${rangeDays} hari terakhir`}
          >
            {/* Horizontal gridlines + Y labels */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = PAD_TOP + innerH - ratio * innerH;
              const val = Math.round(ratio * maxDailyLogs);
              const pct = Math.round(ratio * 100);
              return (
                <g key={ratio}>
                  <line
                    x1={PAD_LEFT}
                    y1={y}
                    x2={CHART_WIDTH - PAD_RIGHT}
                    y2={y}
                    stroke="var(--md-outline-variant)"
                    strokeDasharray={ratio === 0 ? undefined : "3 3"}
                    strokeWidth={ratio === 0 ? 1.2 : 0.8}
                  />
                  <text
                    x={PAD_LEFT - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize="10"
                    fill="var(--md-on-surface-variant)"
                  >
                    {val}
                  </text>
                  <text
                    x={CHART_WIDTH - PAD_RIGHT + 8}
                    y={y + 3.5}
                    textAnchor="start"
                    fontSize="10"
                    fill="var(--md-on-surface-variant)"
                  >
                    {pct}%
                  </text>
                </g>
              );
            })}

            {/* Stacked Bars */}
            {trafficSeries.map((pt, idx) => {
              const cx = PAD_LEFT + idx * slotW + slotW / 2;
              const bx = cx - barWidth / 2;
              const isSelected = activePoint?.date === pt.date;

              const segments: Array<{ count: number; color: string }> = [
                { count: pt.hadir, color: "#12746A" },
                { count: pt.terlambat, color: "#C08A2E" },
                { count: pt.sakit, color: "#2F7FA8" },
                { count: pt.izin, color: "#6C5CB0" },
                { count: pt.alpa, color: "#B03A4A" },
              ];

              let currentY = PAD_TOP + innerH;

              return (
                <g
                  key={pt.date}
                  tabIndex={0}
                  role="button"
                  aria-label={`${pt.label}: ${pt.totalLogs} log, ${pt.presentRate}% hadir`}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onFocus={() => setHoveredIdx(idx)}
                  onClick={() => setHoveredIdx(idx)}
                  className="cursor-pointer outline-none"
                >
                  {/* Hover highlight column */}
                  <rect
                    x={PAD_LEFT + idx * slotW + 1}
                    y={PAD_TOP}
                    width={Math.max(4, slotW - 2)}
                    height={innerH}
                    rx={4}
                    fill={isSelected ? "var(--md-primary)" : "transparent"}
                    fillOpacity={isSelected ? 0.08 : 0}
                  />

                  {pt.totalLogs === 0 ? (
                    <rect
                      x={bx}
                      y={PAD_TOP + innerH - 3}
                      width={barWidth}
                      height={3}
                      rx={1.5}
                      fill="var(--md-outline-variant)"
                      opacity={0.7}
                    />
                  ) : (
                    segments.map((seg, segIdx) => {
                      if (seg.count <= 0) return null;
                      const segH = Math.max(2, (seg.count / maxDailyLogs) * innerH);
                      currentY -= segH;
                      return (
                        <rect
                          key={segIdx}
                          x={bx}
                          y={currentY}
                          width={barWidth}
                          height={segH}
                          rx={1.5}
                          fill={seg.color}
                        />
                      );
                    })
                  )}

                  {idx % labelStride === 0 || idx === trafficSeries.length - 1 ? (
                    <text
                      x={cx}
                      y={CHART_HEIGHT - 10}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight={isSelected ? "700" : "500"}
                      fill={
                        isSelected
                          ? "var(--md-primary)"
                          : "var(--md-on-surface-variant)"
                      }
                    >
                      {pt.label}
                    </text>
                  ) : null}
                </g>
              );
            })}

            {/* Presence Rate Trend Polyline */}
            {hasAnyLogs && ratePolyline && (
              <>
                <polyline
                  fill="none"
                  stroke="var(--md-primary)"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={ratePolyline}
                  pointerEvents="none"
                />
                {trafficSeries.map((pt, idx) => {
                  if (pt.totalLogs === 0) return null;
                  const cx = PAD_LEFT + idx * slotW + slotW / 2;
                  const cy =
                    PAD_TOP +
                    innerH -
                    (Math.max(0, Math.min(100, pt.presentRate)) / 100) * innerH;
                  return (
                    <circle
                      key={`dot-${pt.date}`}
                      cx={cx}
                      cy={cy}
                      r={activePoint?.date === pt.date ? 4.5 : 3}
                      fill="var(--md-surface)"
                      stroke="var(--md-primary)"
                      strokeWidth={2}
                      pointerEvents="none"
                    />
                  );
                })}
              </>
            )}
          </svg>

          {!hasAnyLogs && (
            <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center">
              <span className="inline-block rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3.5 py-1.5 text-xs font-medium text-[var(--md-on-surface-variant)]">
                Belum ada rekaman scan pada rentang {rangeDays} hari ini. Grafik otomatis terisi saat guru scan di aplikasi.
              </span>
            </div>
          )}
        </div>

        {/* Chart Legend */}
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--md-outline-variant)] pt-2.5 text-[11px] text-[var(--md-on-surface-variant)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#12746A]" /> Hadir
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#C08A2E]" /> Terlambat
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#2F7FA8]" /> Sakit
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#6C5CB0]" /> Izin
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#B03A4A]" /> Alpa
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--md-primary)]">
            <span className="h-0.5 w-4 rounded-full bg-[var(--md-primary)]" /> Garis Tren % Hadir
          </span>
        </div>
      </div>

      {/* Per-Class Today Occupancy Comparison */}
      <div className="md3-card flex flex-col p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold tracking-tight">
              Kehadiran Per Kelas
            </h2>
            <p className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
              Rasio siswa hadir/terlambat per rombel pada tanggal aktif.
            </p>
          </div>
          <span className="rounded-full bg-[var(--md-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--md-on-surface-variant)]">
            {schoolClassesOverview.length} Kelas
          </span>
        </div>

        <div className="mt-3 max-h-[296px] space-y-2.5 overflow-y-auto pr-1">
          {schoolClassesOverview.map((item) => {
            const { schoolClass, todaySummary, students } = item;
            const total = todaySummary.totalStudents;
            const presentRatio =
              total > 0 ? todaySummary.presentPercentage : 0;
            const scanRatio =
              total > 0
                ? Math.round((todaySummary.recordedCount / total) * 100)
                : 0;

            return (
              <button
                key={schoolClass.id}
                type="button"
                onClick={() => onSelectClass?.(schoolClass.id)}
                className="w-full rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-2.5 text-left transition hover:border-[var(--md-primary)] focus-visible:outline-2 focus-visible:outline-[var(--md-primary)]"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold">
                    Kelas {schoolClass.class_name}
                  </span>
                  <span className="tabular-nums text-[var(--md-on-surface-variant)]">
                    {students.length === 0
                      ? "0 siswa"
                      : `${todaySummary.recordedCount}/${total} discan (${presentRatio}% hadir)`}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--md-surface-container)]">
                  <div
                    className="h-full rounded-full bg-[var(--md-primary)] transition-all"
                    style={{
                      width: `${students.length === 0 ? 0 : Math.max(scanRatio > 0 ? 4 : 0, presentRatio)}%`,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
