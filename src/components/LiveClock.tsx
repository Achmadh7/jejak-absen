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

/** Client-only WIB clock; uses tabular-nums to prevent width jitter. */
export function LiveClock({ plain = false }: { plain?: boolean }) {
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
      className={
        plain
          ? "inline-flex min-h-[38px] items-center gap-1.5 px-2.5 text-xs font-semibold tabular-nums text-[var(--md-on-surface-variant)] whitespace-nowrap"
          : "inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-4 text-xs font-semibold tabular-nums text-[var(--md-on-surface)]"
      }
    >
      <Clock
        aria-hidden="true"
        className={`h-3.5 w-3.5 shrink-0 ${plain ? "text-[var(--md-on-surface-variant)]" : "text-[var(--md-primary)]"}`}
      />
      <span>{timeText}</span>
    </div>
  );
}
