"use client";

import {
  FileSpreadsheet,
  Home,
  LogOut,
  QrCode,
  Settings,
  ShieldAlert,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React from "react";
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
  BOTH: "Wali Kelas + Guru Bidang",
};

const NAV_ITEMS = [
  { href: "/dashboard", label: "Beranda", icon: Home },
  { href: "/scanner", label: "Scan QR", icon: QrCode },
  { href: "/students", label: "Siswa", icon: Users },
  { href: "/history", label: "Rekap", icon: FileSpreadsheet },
  { href: "/settings", label: "Setelan", icon: Settings },
];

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

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--md-surface)] text-[var(--md-on-surface)] pb-20 md:pb-8">
      <header className="no-print sticky top-0 z-30 border-b border-[var(--md-outline-variant)] bg-[var(--md-surface)]/95 backdrop-blur">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-base font-bold tracking-tight truncate">
                {teacher.name}
              </span>
              <span className="inline-flex items-center rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] px-2.5 py-0.5 text-[11px] font-semibold">
                {ROLE_LABELS[teacher.role_type]}
              </span>
            </div>
            <p className="text-xs text-[var(--md-on-surface-variant)] truncate">
              {teacher.school_name} | Ruang Data Terisolasi ({teacher.email_prefix})
            </p>
          </div>

          <div className="flex items-center gap-2">
            {classes.length > 0 && (
              <select
                aria-label="Pilih kelas atau sesi"
                value={selectedClassId}
                onChange={(e) => onSelectClass(e.target.value)}
                className="min-h-[40px] max-w-[250px] rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] px-3 text-xs font-semibold"
              >
                {teacher.role_type === "BOTH" && classes.length > 1 && (
                  <option value="ALL">Semua Kelas Saya (Gabungan)</option>
                )}
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {formatTeacherClassLabel(c)}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={handleLogout}
              title="Keluar akun guru"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-[var(--md-outline-variant)] hover:bg-[var(--md-surface-container)] px-2.5 text-xs font-medium gap-1.5"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>

        {/* Desktop top navigation strip */}
        <nav
          aria-label="Navigasi utama desktop"
          className="hidden md:flex max-w-5xl mx-auto px-4 pb-2.5 gap-1.5"
        >
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`min-h-[40px] inline-flex items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[var(--md-primary)] text-[var(--md-on-primary)]"
                    : "text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)]"
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {teacher.is_default_password && (
          <div className="bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] border-t border-[var(--md-outline-variant)]">
            <div className="max-w-5xl mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-medium">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>
                  Anda masih memakai kata sandi bawaan admin. Ganti kata sandi agar akun pribadi tetap aman.
                </span>
              </div>
              {onOpenChangePassword ? (
                <button
                  type="button"
                  onClick={onOpenChangePassword}
                  className="font-bold underline"
                >
                  Ubah Sekarang
                </button>
              ) : (
                <Link href="/settings" className="font-bold underline">
                  Buka Setelan
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-5">
        {children}
      </main>

      {/* Mobile bottom navigation bar (Legado MD3 pill style) */}
      <nav
        aria-label="Navigasi utama ponsel"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--md-outline-variant)] bg-[var(--md-surface)]/95 backdrop-blur px-2 py-1.5"
      >
        <div className="grid grid-cols-5 gap-1 max-w-lg mx-auto">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="min-h-[48px] flex flex-col items-center justify-center rounded-2xl text-[11px] font-semibold gap-0.5"
              >
                <span
                  className={`px-3 py-1 rounded-full transition-colors ${
                    active
                      ? "bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]"
                      : "text-[var(--md-on-surface-variant)]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span
                  className={
                    active
                      ? "text-[var(--md-primary)] font-bold"
                      : "text-[var(--md-on-surface-variant)]"
                  }
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
