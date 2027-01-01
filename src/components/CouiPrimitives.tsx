"use client";

import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Info,
  X,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface PopupPosition {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
  openUp: boolean;
}

function computeFixedPopupPosition(
  anchor: HTMLElement,
  opts: {
    preferredWidth: number;
    minWidth?: number;
    maxHeight: number;
    align: "left" | "right";
    gap?: number;
  }
): PopupPosition {
  const rect = anchor.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const edge = 12;
  const gap = opts.gap ?? 8;

  const width = Math.min(
    Math.max(opts.preferredWidth, opts.minWidth ?? 0),
    Math.max(200, vw - edge * 2)
  );

  let left = opts.align === "right" ? rect.right - width : rect.left;
  if (left + width > vw - edge) {
    left = vw - edge - width;
  }
  if (left < edge) {
    left = edge;
  }

  const spaceBelow = vh - rect.bottom - gap - edge;
  const spaceAbove = rect.top - gap - edge;
  const openUp = spaceBelow < Math.min(opts.maxHeight, 240) && spaceAbove > spaceBelow;
  const availableHeight = Math.max(
    120,
    Math.min(opts.maxHeight, openUp ? spaceAbove : spaceBelow)
  );

  if (openUp) {
    return {
      bottom: Math.max(edge, vh - rect.top + gap),
      left,
      width,
      maxHeight: availableHeight,
      openUp: true,
    };
  }

  return {
    top: Math.max(edge, rect.bottom + gap),
    left,
    width,
    maxHeight: availableHeight,
    openUp: false,
  };
}

export interface CouiSelectOption {
  value: string;
  label: string;
  group?: string;
}

interface CouiSelectProps {
  id?: string;
  value: string;
  options: ReadonlyArray<CouiSelectOption>;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}

/** Dropdown rendered via portal so card/modal overflow does not clip options. */
export function CouiSelect({
  id,
  value,
  options,
  onChange,
  placeholder = "Pilih opsi",
  disabled = false,
  ariaLabel,
  className = "",
}: CouiSelectProps) {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [pos, setPos] = useState<PopupPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const reactId = React.useId();
  const listboxId = id ? `${id}-listbox` : `coui-select-${reactId}`;

  const syncPosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setPos(
      computeFixedPopupPosition(el, {
        preferredWidth: Math.min(Math.max(rect.width, 220), 320),
        minWidth: 220,
        maxHeight: 280,
        align: "left",
      })
    );
  }, []);

  const selected = options.find((opt) => opt.value === value);

  const grouped = useMemo(() => {
    const out: Array<{
      group: string | null;
      items: Array<CouiSelectOption & { flatIndex: number }>;
    }> = [];
    let flatIndex = 0;
    for (const opt of options) {
      const g = opt.group ?? null;
      const entry = { ...opt, flatIndex: flatIndex++ };
      const last = out[out.length - 1];
      if (last && last.group === g) {
        last.items.push(entry);
      } else {
        out.push({ group: g, items: [entry] });
      }
    }
    return out;
  }, [options]);

  const flatOptions = useMemo(
    () => grouped.flatMap((section) => section.items),
    [grouped]
  );

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (
        !triggerRef.current?.contains(target) &&
        !popupRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    function onReposition() {
      syncPosition();
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onReposition, true);
    window.addEventListener("resize", onReposition);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onReposition, true);
      window.removeEventListener("resize", onReposition);
    };
  }, [open, syncPosition]);

  useEffect(() => {
    if (!open || highlightedIndex < 0) return;
    const node = optionRefs.current[highlightedIndex];
    if (node) {
      node.scrollIntoView({ block: "nearest" });
    }
  }, [open, highlightedIndex]);

  function openMenu() {
    syncPosition();
    const selIdx = flatOptions.findIndex((o) => o.value === value);
    setHighlightedIndex(selIdx >= 0 ? selIdx : flatOptions.length > 0 ? 0 : -1);
    setOpen(true);
  }

  function handleToggle() {
    if (disabled) return;
    if (open) {
      setOpen(false);
      return;
    }
    openMenu();
  }

  function handleTriggerKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (flatOptions.length === 0) return;
      setHighlightedIndex((prev) => (prev + 1) % flatOptions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (flatOptions.length === 0) return;
      setHighlightedIndex((prev) =>
        prev <= 0 ? flatOptions.length - 1 : prev - 1
      );
    } else if (e.key === "Home") {
      e.preventDefault();
      if (flatOptions.length > 0) setHighlightedIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      if (flatOptions.length > 0) setHighlightedIndex(flatOptions.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const opt = flatOptions[highlightedIndex];
      if (opt) {
        onChange(opt.value);
        setOpen(false);
        triggerRef.current?.focus();
      } else {
        setOpen(false);
      }
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  const activeDescendantId =
    open && highlightedIndex >= 0
      ? `${listboxId}-opt-${highlightedIndex}`
      : undefined;

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={activeDescendantId}
        aria-label={ariaLabel}
        onClick={handleToggle}
        onKeyDown={handleTriggerKeyDown}
        className={`jh-press flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[14px] border bg-[var(--md-surface-container)] px-3.5 text-left text-xs font-semibold text-[var(--md-on-surface)] transition focus-visible:outline-2 focus-visible:outline-[var(--md-primary)] disabled:cursor-not-allowed disabled:bg-[var(--md-surface)] disabled:font-normal disabled:text-[var(--md-outline)] ${
          open
            ? "border-[var(--md-primary)]"
            : "border-[var(--md-outline-variant)] hover:border-[var(--md-primary)]/60"
        }`}
      >
        <span className="truncate">{selected?.label ?? placeholder}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)] transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open &&
        !disabled &&
        pos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popupRef}
            id={listboxId}
            role="listbox"
            style={{
              position: "fixed",
              top: pos.top,
              bottom: pos.bottom,
              left: pos.left,
              width: pos.width,
              maxHeight: pos.maxHeight,
              zIndex: 80,
            }}
            className="coui-scroll overflow-y-auto rounded-[20px] border border-[var(--coui-glass-border)] bg-white/95 p-1.5 shadow-[0_18px_40px_-14px_rgba(17,24,39,0.24)] backdrop-blur-xl"
          >
            {options.length === 0 ? (
              <p className="px-3 py-3 text-xs text-[var(--md-on-surface-variant)]">
                Tidak ada pilihan
              </p>
            ) : (
              grouped.map((section, sIdx) => (
                <div
                  key={section.group ?? `g-${sIdx}`}
                  className={
                    sIdx > 0
                      ? "mt-1 border-t border-[var(--md-outline-variant)] pt-1"
                      : ""
                  }
                >
                  {section.group && (
                    <p className="px-3 pb-1 pt-2 text-xs font-semibold text-[var(--md-on-surface-variant)]">
                      {section.group}
                    </p>
                  )}
                  {section.items.map((opt) => {
                    const isActive = opt.value === value;
                    const isHighlighted = opt.flatIndex === highlightedIndex;
                    return (
                      <button
                        key={`${section.group ?? ""}:${opt.value}`}
                        id={`${listboxId}-opt-${opt.flatIndex}`}
                        ref={(el) => {
                          optionRefs.current[opt.flatIndex] = el;
                        }}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onMouseEnter={() => setHighlightedIndex(opt.flatIndex)}
                        onClick={() => {
                          onChange(opt.value);
                          setOpen(false);
                          triggerRef.current?.focus();
                        }}
                        className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[12px] px-3 py-2 text-left text-xs leading-snug transition ${
                          isActive
                            ? "bg-[var(--md-primary-container)] font-bold text-[var(--md-on-primary-container)]"
                            : isHighlighted
                              ? "bg-[var(--md-surface)] font-medium text-[var(--md-on-surface)]"
                              : "font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface)]"
                        } ${isHighlighted ? "ring-1 ring-[var(--md-primary)]/50" : ""}`}
                      >
                        <span>{opt.label}</span>
                        {isActive && (
                          <Check
                            className="h-4 w-4 shrink-0 text-[var(--md-primary)]"
                            strokeWidth={2.5}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>,
          document.body
        )}
    </div>
  );
}

const WEEK_LABELS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const MONTH_FULL_ID = [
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

function parseIsoDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

function getTodayJakartaIso(): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(new Date());
}

interface CouiDatePickerProps {
  value: string;
  onChange: (isoDate: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  allowClear?: boolean;
  align?: "left" | "right";
  compact?: boolean;
  plain?: boolean;
  formatDisplay?: (isoDate: string) => string;
  className?: string;
}

/** Calendar popover rendered via portal with viewport clamping and auto-flip. */
export function CouiDatePicker({
  value,
  onChange,
  placeholder = "Pilih tanggal",
  ariaLabel = "Pilih tanggal",
  allowClear = false,
  align = "left",
  compact = false,
  plain = false,
  formatDisplay,
  className = "",
}: CouiDatePickerProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<PopupPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);

  const todayIso = useMemo(() => getTodayJakartaIso(), []);
  const todayDate = useMemo(() => parseIsoDate(todayIso) ?? new Date(), [todayIso]);

  const parsedValue = useMemo(() => parseIsoDate(value), [value]);
  const [viewYear, setViewYear] = useState(() => (parsedValue ?? todayDate).getFullYear());
  const [viewMonth, setViewMonth] = useState(() => (parsedValue ?? todayDate).getMonth());

  const syncPosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    setPos(
      computeFixedPopupPosition(el, {
        preferredWidth: 292,
        minWidth: 280,
        maxHeight: 316,
        align,
      })
    );
  }, [align]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (
        !triggerRef.current?.contains(target) &&
        !popupRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    function onReposition() {
      syncPosition();
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onReposition, true);
    window.addEventListener("resize", onReposition);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onReposition, true);
      window.removeEventListener("resize", onReposition);
    };
  }, [open, syncPosition]);

  function openPicker() {
    if (open) {
      setOpen(false);
      return;
    }
    const base = parsedValue ?? todayDate;
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    syncPosition();
    setOpen(true);
  }

  function shiftMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  }

  const firstOfMonth = new Date(viewYear, viewMonth, 1);
  const leadingEmpty = firstOfMonth.getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const totalCells = Math.ceil((leadingEmpty + daysInMonth) / 7) * 7;

  return (
    <div className={`relative ${compact ? "inline-flex" : "flex w-full"} ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={openPicker}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`jh-press inline-flex w-full items-center gap-2 text-xs font-semibold tabular-nums text-[var(--md-on-surface)] transition focus-visible:outline-2 focus-visible:outline-[var(--md-primary)] ${
          plain
            ? "min-h-[38px] rounded-[10px] bg-transparent px-2.5 hover:bg-[var(--md-surface-container-high)]/70"
            : compact
              ? "min-h-[40px] rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 hover:border-[var(--md-primary)]/60"
              : "min-h-[42px] justify-between rounded-[14px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3.5 hover:border-[var(--md-primary)]/60"
        }`}
      >
        <span className="inline-flex min-w-0 items-center gap-2 whitespace-nowrap">
          <Calendar
            className={`h-3.5 w-3.5 shrink-0 ${plain ? "text-[var(--md-on-surface-variant)]" : "text-[var(--md-primary)]"}`}
            aria-hidden="true"
          />
          <span className={value ? "" : "font-normal text-[var(--md-outline)]"}>
            {value ? (formatDisplay ? formatDisplay(value) : value) : placeholder}
          </span>
        </span>
        {allowClear && value ? (
          <span
            role="button"
            tabIndex={0}
            aria-label="Hapus tanggal"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.stopPropagation();
                onChange("");
              }
            }}
            className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-[var(--md-on-surface-variant)] hover:bg-[var(--md-secondary-container)]"
          >
            <X className="h-3 w-3" />
          </span>
        ) : !compact ? (
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)] transition-transform duration-150 ${
              open ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        ) : null}
      </button>

      {open &&
        pos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popupRef}
            role="dialog"
            aria-label="Kalender pilih tanggal"
            style={{
              position: "fixed",
              top: pos.top,
              bottom: pos.bottom,
              left: pos.left,
              width: pos.width,
              maxHeight: pos.maxHeight,
              zIndex: 80,
            }}
            className="coui-scroll overflow-y-auto rounded-[24px] border border-[var(--coui-glass-border)] bg-[var(--md-surface-container)] p-4 shadow-[0_18px_40px_-14px_rgba(17,24,39,0.24)]"
          >
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Bulan sebelumnya"
                className="grid h-8 w-8 place-items-center rounded-full bg-[var(--md-surface)] text-[var(--md-on-surface)] hover:bg-[var(--md-secondary-container)]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-bold text-[var(--md-on-surface)]">
                {MONTH_FULL_ID[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Bulan berikutnya"
                className="grid h-8 w-8 place-items-center rounded-full bg-[var(--md-surface)] text-[var(--md-on-surface)] hover:bg-[var(--md-secondary-container)]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-0.5 text-center">
              {WEEK_LABELS.map((w, idx) => (
                <span
                  key={w}
                  className={`py-1 text-[10.5px] font-bold ${
                    idx === 0
                      ? "text-[var(--md-error)]"
                      : "text-[var(--md-on-surface-variant)]"
                  }`}
                >
                  {w}
                </span>
              ))}
              {Array.from({ length: totalCells }).map((_, cellIdx) => {
                const dayNum = cellIdx - leadingEmpty + 1;
                if (dayNum < 1 || dayNum > daysInMonth) {
                  return <span key={`e-${cellIdx}`} className="h-9" />;
                }
                const cellIso = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(
                  dayNum
                ).padStart(2, "0")}`;
                const isSelected = cellIso === value;
                const isToday = cellIso === todayIso;
                const isSunday = cellIdx % 7 === 0;
                return (
                  <button
                    key={cellIso}
                    type="button"
                    onClick={() => {
                      onChange(cellIso);
                      setOpen(false);
                      triggerRef.current?.focus();
                    }}
                    className={`mx-auto grid h-8 w-8 place-items-center rounded-full text-xs tabular-nums transition ${
                      isSelected
                        ? "bg-[var(--md-primary)] font-bold text-white"
                        : isToday
                          ? "border border-[var(--md-primary)] font-bold text-[var(--md-on-primary-container)]"
                          : isSunday
                            ? "font-medium text-[var(--md-error)] hover:bg-[var(--md-surface)]"
                            : "font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface)]"
                    }`}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

interface CouiSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  id?: string;
}

/** Toggle switch for preference rows. */
export function CouiSwitch({ checked, onChange, label, id }: CouiSwitchProps) {
  return (
    <label
      htmlFor={id}
      className="inline-flex cursor-pointer items-center gap-2.5 select-none"
    >
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-[26px] w-[46px] shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-[var(--md-primary)] ${
          checked ? "bg-[var(--md-primary)]" : "bg-[var(--jh-line-strong)]"
        }`}
      >
        <span
          className={`h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? "translate-x-[20px]" : "translate-x-0"
          }`}
        />
      </button>
      <span className="text-xs font-medium text-[var(--md-on-surface)]">{label}</span>
    </label>
  );
}

interface CouiEmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export function CouiEmptyState({
  icon,
  title,
  description,
  action,
  className = "",
}: CouiEmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-[24px] bg-[var(--md-surface-container)] px-6 py-12 text-center shadow-[var(--coui-card-shadow)] ${className}`}
    >
      {icon && (
        <div className="mb-3.5 grid h-12 w-12 place-items-center rounded-full bg-[var(--md-primary-container)] text-[var(--md-primary)]">
          {icon}
        </div>
      )}
      <p className="text-sm font-bold text-[var(--md-on-surface)]">{title}</p>
      {description && (
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

interface CouiTopTipsProps {
  tone: "ok" | "danger" | "info";
  message: string;
  onClose?: () => void;
  className?: string;
}

export function CouiTopTips({
  tone,
  message,
  onClose,
  className = "",
}: CouiTopTipsProps) {
  const toneClasses =
    tone === "ok"
      ? "border-[var(--jh-ok-line)] bg-[var(--jh-ok-bg)] text-[var(--jh-ok-fg)]"
      : tone === "danger"
        ? "border-[var(--jh-danger-line)] bg-[var(--jh-danger-bg)] text-[var(--jh-danger-fg)]"
        : "border-[var(--coui-glass-border)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]";

  const Icon =
    tone === "ok" ? CheckCircle2 : tone === "danger" ? AlertCircle : Info;

  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={`flex items-start justify-between gap-3 rounded-[20px] border px-4 py-3 text-xs font-semibold sm:text-sm ${toneClasses} ${className}`}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="leading-snug">{message}</span>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pesan"
          className="grid h-6 w-6 shrink-0 place-items-center rounded-full opacity-75 transition hover:bg-black/5 hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
