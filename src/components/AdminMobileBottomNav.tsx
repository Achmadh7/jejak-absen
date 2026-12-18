"use client";

import { BarChart3, Download, GraduationCap, KeyRound, Users } from "lucide-react";
import React from "react";

export type AdminBottomNavKey =
  | "overview"
  | "teachers"
  | "classes"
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
  { key: "export", label: "Ekspor", icon: Download },
  { key: "accounts", label: "Akun", icon: KeyRound },
];

export function AdminMobileBottomNav({
  activeItem,
  onSelectTab,
}: AdminMobileBottomNavProps) {
  return (
    <nav
      aria-label="Navigasi Portal Admin Ponsel"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--md-outline-variant)] bg-white/95 text-[var(--md-on-surface)] backdrop-blur md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto grid h-[64px] max-w-lg grid-cols-5 px-1">
        {TAB_ITEMS.map((item) => {
          const active = activeItem === item.key;
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelectTab(item.key)}
              aria-current={active ? "page" : undefined}
              className={`flex h-full flex-col items-center justify-center gap-1 text-[10.5px] transition-colors ${
                active
                  ? "font-bold text-[#0D6E6E]"
                  : "font-semibold text-[var(--md-on-surface-variant)] hover:text-[#0D6E6E]"
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2.3 : 1.8} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
