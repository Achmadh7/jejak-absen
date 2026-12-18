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
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 md:hidden"
      style={{ paddingBottom: "calc(12px + env(safe-area-inset-bottom))" }}
    >
      <nav
        aria-label="Navigasi Portal Admin Ponsel"
        className="pointer-events-auto mx-auto grid h-[62px] max-w-md grid-cols-5 items-center gap-0.5 rounded-full border border-[#E4E0D6]/90 bg-white/92 px-1.5 text-[var(--md-on-surface)] shadow-[0_12px_32px_-8px_rgba(11,32,39,0.18),0_2px_6px_-2px_rgba(11,32,39,0.06)] backdrop-blur-xl"
      >
        {TAB_ITEMS.map((item) => {
          const active = activeItem === item.key;
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelectTab(item.key)}
              aria-current={active ? "page" : undefined}
              className={`flex h-[48px] flex-col items-center justify-center gap-0.5 rounded-full text-[10px] transition-all duration-150 ${
                active
                  ? "bg-[#E7F1F0] font-bold text-[#0D6E6E]"
                  : "font-semibold text-[var(--md-on-surface-variant)] hover:bg-[#F7F5EE] hover:text-[#0D6E6E]"
              }`}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.3 : 1.85} />
              <span className="leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
