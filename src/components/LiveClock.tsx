"use client";

import { Clock } from "lucide-react";
import React, { useEffect, useState } from "react";

const TIME_FORMATTER = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

function formatWibTime(date: Date): string {
  return `${TIME_FORMATTER.format(date).replaceAll(".", ":")} WIB`;
}

/**
 * Hydration-safe real-time WIB clock badge for the Web Admin workspace header.
 * Uses tabular-nums to prevent width jitter on every tick.
 */
export function LiveClock() {
  const [timeText, setTimeText] = useState<string>("--:--:-- WIB");

  useEffect(() => {
    const firstTick = window.setTimeout(() => {
      setTimeText(formatWibTime(new Date()));
    }, 0);
    const interval = window.setInterval(() => {
      setTimeText(formatWibTime(new Date()));
    }, 1000);

    return () => {
      window.clearTimeout(firstTick);
      window.clearInterval(interval);
    };
  }, []);

  return (
    <div
      aria-label="Jam waktu saat ini (WIB)"
      aria-live="off"
      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 text-xs font-semibold tabular-nums text-[var(--md-on-surface)]"
    >
      <Clock
        aria-hidden="true"
        className="h-3.5 w-3.5 shrink-0 text-[var(--md-primary)]"
      />
      <span>{timeText}</span>
    </div>
  );
}
