"use client";

import {
  BarChart3,
  Database,
  GraduationCap,
  Users,
} from "lucide-react";
import Link from "next/link";
import React from "react";

export type AdminBottomNavKey = "overview" | "teachers" | "classes" | "master";

interface AdminMobileBottomNavProps {
  activeItem: AdminBottomNavKey;
  onSelectTab?: (tab: "overview" | "teachers" | "classes") => void;
}

const TAB_ITEMS: Array<{
  key: "overview" | "teachers" | "classes";
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { key: "overview", label: "Ringkasan", icon: BarChart3 },
  { key: "teachers", label: "Guru", icon: Users },
  { key: "classes", label: "Kelas", icon: GraduationCap },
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
      <div className="mx-auto grid h-[64px] max-w-lg grid-cols-4 px-2">
        {TAB_ITEMS.map((item) => {
          const active = activeItem === item.key;
          const Icon = item.icon;
          const classes = `flex h-full flex-col items-center justify-center gap-1 text-[10.5px] transition-colors ${
            active
              ? "font-bold text-[#0D6E6E]"
              : "font-semibold text-[var(--md-on-surface-variant)] hover:text-[#0D6E6E]"
          }`;

          if (onSelectTab) {
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelectTab(item.key)}
                aria-current={active ? "page" : undefined}
                className={classes}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.3 : 1.8} />
                <span>{item.label}</span>
              </button>
            );
          }

          return (
            <Link
              key={item.key}
              href={`/admin?tab=${item.key}`}
              aria-current={active ? "page" : undefined}
              className={classes}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2.3 : 1.8} />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <Link
          href="/admin/master"
          aria-current={activeItem === "master" ? "page" : undefined}
          className={`flex h-full flex-col items-center justify-center gap-1 text-[10.5px] transition-colors ${
            activeItem === "master"
              ? "font-bold text-[#0D6E6E]"
              : "font-semibold text-[var(--md-on-surface-variant)] hover:text-[#0D6E6E]"
          }`}
        >
          <Database
            className="h-5 w-5"
            strokeWidth={activeItem === "master" ? 2.3 : 1.8}
          />
          <span>Master</span>
        </Link>
      </div>
    </nav>
  );
}
