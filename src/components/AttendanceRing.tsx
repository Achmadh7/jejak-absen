"use client";

import React from "react";

export function AttendanceRing({
  recordedCount,
  totalStudents,
  presentPercentage,
}: {
  recordedCount: number;
  totalStudents: number;
  presentPercentage: number;
}) {
  const size = 96;
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = totalStudents > 0 ? Math.min(1, recordedCount / totalStudents) : 0;
  const offset = circumference * (1 - ratio);

  return (
    <div className="relative inline-flex items-center justify-center shrink-0">
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--md-outline-variant)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--md-primary)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 250ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-lg font-bold tabular-nums leading-none">
          {presentPercentage}%
        </span>
        <span className="mt-1 text-[11px] font-medium tabular-nums text-[var(--md-on-surface-variant)]">
          {recordedCount}/{totalStudents}
        </span>
      </div>
    </div>
  );
}
