"use client";

import {
  FileSpreadsheet,
  GraduationCap,
  Home,
  QrCode,
  Settings,
  ShieldAlert,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useState } from "react";
import { AccountDropdownMenu } from "@/components/AccountDropdownMenu";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import { formatTeacherClassLabel } from "@/lib/attendance-rules";
import type { TeacherClass, TeacherProfile } from "@/lib/types";

interface AppShellProps {
  teacher: TeacherProfile;
  classes: TeacherClass[];
  selectedClassId: string;
  onSelectClass: (id: string) => void;
  onOpenChangePassword?: () => void;
  children: React.ReactNode;
}

const ROLE_LABELS: Record<TeacherProfile["role_type"], string> = {
  HOMEROOM: "Wali Kelas",
  SUBJECT: "Guru Bidang",
  BOTH: "Wali Kelas & Bidang",
};

/**
 * Urutan navbar mengikuti mockup: tombol Scan QR berada di tengah (slot ke-3).
 */
const NAV_ITEMS = [
  { href: "/dashboard", label: "Beranda", icon: Home },
  { href: "/students", label: "Siswa", icon: Users },
  { href: "/scanner", label: "Scan QR", icon: QrCode, center: true },
  { href: "/history", label: "Rekap", icon: FileSpreadsheet },
  { href: "/settings", label: "Setelan", icon: Settings },
];

function initialsOf(name: string) {
  const parts = name
    .replace(/[^A-Za-z\u00C0-\u00FF\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  return `${parts[0]?.[0] ?? "G"}${parts[1]?.[0] ?? ""}`.toUpperCase();
}

export function AppShell({
  teacher,
  classes,
  selectedClassId,
  onSelectClass,
  onOpenChangePassword,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [internalPwOpen, setInternalPwOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  function handleOpenPasswordModal() {
    if (onOpenChangePassword) {
      onOpenChangePassword();
      return;
    }
    setInternalPwOpen(true);
  }

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-[var(--md-surface)] text-[var(--md-on-surface)] pb-[calc(86px+env(safe-area-inset-bottom))] md:pb-8">
      <header className="no-print sticky top-0 z-30 border-b border-[var(--md-outline-variant)] bg-[var(--md-surface-container)]/95 backdrop-blur">
        <div className="mx-auto max-w-5xl space-y-2.5 px-4 py-3">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--md-primary-container)] text-xs font-bold text-[var(--md-on-primary-container)]">
                {initialsOf(teacher.name)}
              </span>
              <div className="min-w-0 flex-1">
                <strong className="block truncate text-sm font-semibold leading-tight">
                  {teacher.name}
                </strong>
                <p className="truncate text-[11px] text-[var(--md-on-surface-variant)]">
                  {ROLE_LABELS[teacher.role_type]} · {teacher.school_name}
                </p>
              </div>
            </div>

            <AccountDropdownMenu
              usernameLabel={`@${teacher.email_prefix}`}
              fullName={teacher.name}
              roleLabel={ROLE_LABELS[teacher.role_type]}
              schoolName={teacher.school_name}
              variant="light"
              onOpenChangePassword={handleOpenPasswordModal}
              onLogout={handleLogout}
            />
          </div>

          {classes.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex min-h-[38px] min-w-0 flex-1 items-center gap-2 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 sm:max-w-[320px]">
                <GraduationCap className="h-4 w-4 shrink-0 text-[var(--md-primary)]" />
                <span className="sr-only">Pilih kelas atau sesi</span>
                <select
                  aria-label="Pilih kelas atau sesi"
                  value={selectedClassId}
                  onChange={(e) => onSelectClass(e.target.value)}
                  className="min-h-[36px] w-full min-w-0 bg-transparent text-xs font-semibold outline-none"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {formatTeacherClassLabel(c)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>

        {/* Tablet & Laptop top pill navigation strip */}
        <nav
          aria-label="Navigasi utama desktop"
          className="mx-auto hidden max-w-5xl gap-1.5 px-4 pb-3 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[var(--md-primary)] text-[var(--md-on-primary)]"
                    : "border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-on-surface-variant)] hover:border-[var(--md-primary)] hover:text-[var(--md-on-surface)]"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {teacher.is_default_password && (
          <div className="border-t border-[#E6D2A8] bg-[#F6EBD6] text-[#865715]">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs">
              <div className="flex items-center gap-2 font-medium">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>
                  Anda masih memakai kata sandi bawaan admin. Ganti kata sandi
                  agar akun pribadi tetap aman.
                </span>
              </div>
              <button
                type="button"
                onClick={handleOpenPasswordModal}
                className="font-bold underline"
              >
                Ubah Sekarang
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-4 py-5">
        {children}
      </main>

      {/* Mobile bottom navigation: tombol Scan QR bulat di tengah navbar */}
      <nav
        aria-label="Navigasi utama ponsel"
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-[var(--md-outline-variant)] bg-white/95 backdrop-blur md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto grid h-[66px] max-w-lg grid-cols-5 items-end px-2">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;

            if (item.center) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-label="Scan QR kartu siswa"
                  aria-current={active ? "page" : undefined}
                  className="relative flex h-full flex-col items-center justify-end pb-2 text-[10px] font-semibold"
                >
                  <span
                    className={`absolute -top-[22px] left-1/2 grid h-[54px] w-[54px] -translate-x-1/2 place-items-center rounded-full border-4 border-white text-white shadow-[0_8px_18px_-6px_rgba(13,110,110,0.65)] transition-colors ${
                      active
                        ? "bg-[var(--md-on-primary-container)] ring-2 ring-[var(--md-primary)]/30"
                        : "bg-[var(--md-primary)] hover:bg-[var(--md-on-primary-container)]"
                    }`}
                  >
                    <Icon className="h-[22px] w-[22px]" strokeWidth={2} />
                  </span>
                  <span
                    className={
                      active
                        ? "font-bold text-[var(--md-primary)]"
                        : "text-[var(--md-on-surface-variant)]"
                    }
                  >
                    Scan
                  </span>
                </Link>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-end gap-1 pb-2 text-[10px] font-semibold transition-colors ${
                  active
                    ? "font-bold text-[var(--md-primary)]"
                    : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-primary)]"
                }`}
              >
                <Icon
                  className="h-5 w-5"
                  strokeWidth={active ? 2.3 : 1.8}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {!onOpenChangePassword && (
        <ChangePasswordModal
          open={internalPwOpen}
          onClose={() => setInternalPwOpen(false)}
          onSuccess={() => {
            setInternalPwOpen(false);
          }}
        />
      )}
    </div>
  );
}
