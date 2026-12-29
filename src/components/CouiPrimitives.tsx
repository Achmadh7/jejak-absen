"use client";

import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Info,
  X,
} from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";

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

/**
 * COUI 17 style dropdown selector (OverlayDropdownPreference / OverlayListPopup)
 * replacing native OS <select> menus.
 */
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
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const selected = options.find((opt) => opt.value === value);

  const grouped = useMemo(() => {
    const out: Array<{ group: string | null; items: CouiSelectOption[] }> = [];
    for (const opt of options) {
      const g = opt.group ?? null;
      const last = out[out.length - 1];
      if (last && last.group === g) {
        last.items.push(opt);
      } else {
        out.push({ group: g, items: [opt] });
      }
    }
    return out;
  }, [options]);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        className="jh-press flex min-h-[42px] w-full items-center justify-between gap-2 rounded-[14px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3.5 text-left text-xs font-semibold text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)]/60 focus-visible:outline-2 focus-visible:outline-[var(--md-primary)] disabled:cursor-not-allowed disabled:bg-[var(--md-surface)] disabled:font-normal disabled:text-[var(--md-outline)]"
      >
        <span className="truncate">{selected?.label ?? placeholder}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)] transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && !disabled && (
        <div
          role="listbox"
          className="coui-scroll absolute left-0 right-0 z-50 mt-2 max-h-64 min-w-[180px] overflow-y-auto rounded-[24px] border border-[var(--coui-glass-border)] bg-[var(--coui-glass-bar)] p-1.5 shadow-[0_14px_34px_-12px_rgba(17,24,39,0.22)] backdrop-blur-xl"
        >
          {options.length === 0 ? (
            <p className="px-3 py-2.5 text-xs text-[var(--md-on-surface-variant)]">
              Tidak ada pilihan
            </p>
          ) : (
            grouped.map((section, sIdx) => (
              <div key={section.group ?? `g-${sIdx}`} className={sIdx > 0 ? "mt-1 border-t border-[var(--coui-glass-border)] pt-1" : ""}>
                {section.group && (
                  <p className="px-3 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--md-on-surface-variant)]">
                    {section.group}
                  </p>
                )}
                {section.items.map((opt) => {
                  const isActive = opt.value === value;
                  return (
                    <button
                      key={`${section.group ?? ""}:${opt.value}`}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-left text-xs transition ${
                        isActive
                          ? "bg-[var(--md-primary-container)] font-bold text-[var(--md-on-primary-container)]"
                          : "font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface)]"
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isActive && (
                        <Check
                          className="h-3.5 w-3.5 shrink-0 text-[var(--md-primary)]"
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
        </div>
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

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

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
  className?: string;
}

/**
 * COUI 17 style calendar popover picker (CalendarPicker) replacing native <input type="date">.
 */
export function CouiDatePicker({
  value,
  onChange,
  placeholder = "Pilih tanggal",
  ariaLabel = "Pilih tanggal",
  allowClear = false,
  align = "right",
  compact = false,
  className = "",
}: CouiDatePickerProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const todayIso = useMemo(() => getTodayJakartaIso(), []);
  const todayDate = useMemo(() => parseIsoDate(todayIso) ?? new Date(), [todayIso]);
  const yesterdayIso = useMemo(() => {
    const d = new Date(todayDate);
    d.setDate(d.getDate() - 1);
    return toIsoDate(d);
  }, [todayDate]);

  const parsedValue = useMemo(() => parseIsoDate(value), [value]);
  const [viewYear, setViewYear] = useState(() => (parsedValue ?? todayDate).getFullYear());
  const [viewMonth, setViewMonth] = useState(() => (parsedValue ?? todayDate).getMonth());

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function openPicker() {
    const base = parsedValue ?? todayDate;
    setViewYear(base.getFullYear());
    setViewMonth(base.getMonth());
    setOpen((v) => !v);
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
    <div ref={rootRef} className={`relative inline-flex ${className}`}>
      <button
        type="button"
        onClick={openPicker}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`jh-press inline-flex w-full items-center gap-1.5 border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-xs font-semibold tabular-nums text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)]/60 focus-visible:outline-2 focus-visible:outline-[var(--md-primary)] ${
          compact
            ? "min-h-[40px] rounded-full px-3.5"
            : "min-h-[42px] justify-between rounded-[14px] bg-[var(--md-surface-container)] px-3.5"
        }`}
      >
        <span className="inline-flex items-center gap-1.5 truncate">
          <Calendar className="h-3.5 w-3.5 shrink-0 text-[var(--md-primary)]" aria-hidden="true" />
          <span className={value ? "" : "font-normal text-[var(--md-outline)]"}>
            {value || placeholder}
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
            className="grid h-5 w-5 place-items-center rounded-full text-[var(--md-on-surface-variant)] hover:bg-[var(--md-secondary-container)]"
          >
            <X className="h-3 w-3" />
          </span>
        ) : null}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Kalender pilih tanggal"
          className={`absolute top-full z-50 mt-2 w-[290px] rounded-[24px] border border-[var(--coui-glass-border)] bg-[var(--md-surface-container)] p-4 shadow-[0_18px_40px_-14px_rgba(17,24,39,0.24)] ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            {[
              { iso: todayIso, label: "Hari Ini" },
              { iso: yesterdayIso, label: "Kemarin" },
            ].map((chip) => {
              const active = value === chip.iso;
              return (
                <button
                  key={chip.iso}
                  type="button"
                  onClick={() => {
                    onChange(chip.iso);
                    setOpen(false);
                  }}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                    active
                      ? "bg-[var(--md-primary)] text-white"
                      : "bg-[var(--md-secondary-container)] text-[var(--md-on-surface)] hover:bg-[var(--md-primary-container)] hover:text-[var(--md-on-primary-container)]"
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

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
                  idx === 0 ? "text-[var(--md-error)]" : "text-[var(--md-on-surface-variant)]"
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
        </div>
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

/**
 * COUI 17 pill toggle switch replacing native checkboxes in preference-like rows.
 */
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
          checked ? "bg-[var(--md-primary)]" : "bg-[#CBD5E1]"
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

/**
 * COUI 17 borderless EmptyState placeholder (no dashed borders).
 */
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

/**
 * COUI 17 rounded TopTips banner with optional dismiss button.
 */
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
