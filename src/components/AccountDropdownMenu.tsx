"use client";

import { ChevronDown, KeyRound, LogOut, ShieldCheck } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";

interface AccountDropdownMenuProps {
  usernameLabel: string;
  fullName: string;
  roleLabel: string;
  schoolName: string;
  variant?: "dark" | "light";
  onOpenChangePassword: () => void;
  onLogout: () => void;
}

export function AccountDropdownMenu({
  usernameLabel,
  fullName,
  roleLabel,
  schoolName,
  variant = "light",
  onOpenChangePassword,
  onLogout,
}: AccountDropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const pillClasses =
    variant === "dark"
      ? "border-white/15 bg-white/10 text-white hover:bg-white/15"
      : "border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-on-surface)] hover:border-[var(--md-primary)]";

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-[var(--md-primary)] ${pillClasses}`}
      >
        <ShieldCheck
          className={`h-3.5 w-3.5 shrink-0 ${
            variant === "dark" ? "text-[#93C5FD]" : "text-[var(--md-primary)]"
          }`}
        />
        <span className="max-w-[120px] truncate">{usernameLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-64 rounded-[24px] border border-[var(--coui-glass-border)] bg-[var(--coui-glass-bar)] p-2 text-[var(--md-on-surface)] shadow-[0_12px_30px_-12px_rgba(17,24,39,0.22)] backdrop-blur-xl"
        >
          <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-2.5">
            <span className="block text-[9.5px] font-bold uppercase tracking-[0.14em] text-[var(--md-on-surface-variant)]">
              Sekolah Aktif
            </span>
            <strong className="mt-0.5 block truncate text-xs font-bold text-[var(--md-on-surface)]">
              {schoolName}
            </strong>
            <p className="mt-1 truncate text-[11px] text-[var(--md-on-surface-variant)]">
              {fullName} · {usernameLabel} · {roleLabel}
            </p>
          </div>

          <div className="mt-1.5 space-y-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onOpenChangePassword();
              }}
              className="flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-left text-xs font-semibold text-[var(--md-on-surface)] transition hover:bg-[var(--md-surface)]"
            >
              <KeyRound className="h-3.5 w-3.5 text-[var(--md-primary)]" />
              <span>Ubah Kata Sandi</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              className="flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-left text-xs font-semibold text-[var(--jh-danger-fg)] transition hover:bg-[var(--jh-danger-bg)]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
