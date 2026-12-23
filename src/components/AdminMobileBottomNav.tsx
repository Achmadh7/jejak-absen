"use client";

import {
  BarChart3,
  Download,
  GraduationCap,
  KeyRound,
  Users,
  UsersRound,
} from "lucide-react";
import React from "react";

export type AdminBottomNavKey =
  | "overview"
  | "teachers"
  | "classes"
  | "parents"
  | "export"
  | "accounts";

interface AdminMobileBottomNavProps {
  activeItem: AdminBottomNavKey;
  onSelectTab: (tab: AdminBottomNavKey) => void;
}

const TAB_ITEMS: Array<{
  key: AdminBottomNavKey;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { key: "overview", label: "Ringkasan", icon: BarChart3 },
  { key: "teachers", label: "Guru", icon: Users },
  { key: "classes", label: "Kelas", icon: GraduationCap },
  { key: "parents", label: "Wali", icon: UsersRound },
  { key: "export", label: "Ekspor", icon: Download },
  { key: "accounts", label: "Akun", icon: KeyRound },
];

/**
 * Standard docked bottom navigation bar for the Web Admin portal on mobile.
 * Floating capsule ("bun") navbar is reserved strictly for the Android app.
 */
export function AdminMobileBottomNav({
  activeItem,
  onSelectTab,
}: AdminMobileBottomNavProps) {
  return (
    <nav
      aria-label="Navigasi Portal Admin Ponsel"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--md-outline-variant)] bg-white text-[var(--md-on-surface)] md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto grid h-[60px] max-w-lg grid-cols-6 items-center px-0.5">
        {TAB_ITEMS.map((item) => {
          const active = activeItem === item.key;
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelectTab(item.key)}
              aria-current={active ? "page" : undefined}
              className={`flex h-full flex-col items-center justify-center gap-0.5 text-[9.5px] transition-colors ${
                active
                  ? "font-bold text-[#2A6DF4]"
                  : "font-semibold text-[var(--md-on-surface-variant)] hover:text-[#2A6DF4]"
              }`}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.3 : 1.85} />
              <span className="leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
