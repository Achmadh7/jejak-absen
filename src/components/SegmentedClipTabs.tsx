"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export interface SegmentedClipTabItem<T extends string = string> {
  key: T;
  label: React.ReactNode;
  ariaLabel?: string;
}

interface SegmentedClipTabsProps<T extends string> {
  items: ReadonlyArray<SegmentedClipTabItem<T>>;
  activeKey: T;
  onChange: (key: T) => void;
  ariaLabel: string;
  variant?: "pill" | "segmented";
  className?: string;
  buttonClassName?: string;
}

/**
 * Dual-layer clip-path tab indicator (Emil Kowalski recipe).
 * Keeps background pill and active text color perfectly synced on GPU compositor.
 */
export function SegmentedClipTabs<T extends string>({
  items,
  activeKey,
  onChange,
  ariaLabel,
  variant = "segmented",
  className = "",
  buttonClassName = "",
}: SegmentedClipTabsProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [clipPath, setClipPath] = useState<string>("inset(0 100% 0 0)");
  const [hasMeasured, setHasMeasured] = useState(false);

  const radius = variant === "pill" ? "999px" : "8px";
  const trackClasses =
    variant === "pill"
      ? "rounded-full bg-[#EEF1F6] p-1"
      : "rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-1";
  const activeLayerRadius = variant === "pill" ? "rounded-full" : "rounded-lg";
  const btnPadding =
    variant === "pill"
      ? "min-h-[36px] rounded-full px-3 xl:px-3.5"
      : "min-h-[36px] rounded-lg px-3.5";

  const updateClip = useCallback(() => {
    const container = containerRef.current;
    const activeIdx = items.findIndex((item) => item.key === activeKey);
    const activeBtn = tabRefs.current[activeIdx];
    if (!container || !activeBtn) return;

    const cRect = container.getBoundingClientRect();
    const bRect = activeBtn.getBoundingClientRect();
    const pad = 4;
    const left = Math.max(0, bRect.left - cRect.left - pad);
    const right = Math.max(0, cRect.right - bRect.right - pad);
    setClipPath(`inset(0 ${right.toFixed(1)}px 0 ${left.toFixed(1)}px round ${radius})`);
    setHasMeasured(true);
  }, [activeKey, items, radius]);

  useLayoutEffect(() => {
    updateClip();
  }, [updateClip]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => updateClip())
        : null;
    observer?.observe(container);
    window.addEventListener("resize", updateClip);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateClip);
    };
  }, [updateClip]);

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`relative inline-flex items-center gap-0.5 ${trackClasses} ${className}`}
    >
      {/* Base inactive layer (real interactive buttons) */}
      {items.map((item, idx) => {
        const active = item.key === activeKey;
        return (
          <button
            key={item.key}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={item.ariaLabel}
            onClick={() => onChange(item.key)}
            className={`jh-press jh-tab-hover relative z-10 inline-flex shrink-0 items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap text-[var(--md-on-surface-variant)] focus-visible:outline-2 focus-visible:outline-[#2A6DF4] ${btnPadding} ${buttonClassName}`}
          >
            {item.label}
          </button>
        );
      })}

      {/* Active overlay clipped precisely to the selected tab */}
      <div
        aria-hidden="true"
        className={`jh-clip-tabs-active pointer-events-none absolute inset-1 z-20 flex items-center gap-0.5 bg-[#2A6DF4] text-white shadow-[0_2px_8px_-2px_rgba(42,109,244,0.4)] ${activeLayerRadius}`}
        style={{
          clipPath,
          transition: hasMeasured ? undefined : "none",
        }}
      >
        {items.map((item) => (
          <span
            key={item.key}
            className={`inline-flex shrink-0 items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap ${btnPadding} ${buttonClassName}`}
          >
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}
