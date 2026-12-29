"use client";

import {
  BarChart3,
  Download,
  GraduationCap,
  KeyRound,
  LogOut,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Sun,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import React, { useEffect, useRef } from "react";
import { useLegadoTheme } from "@/components/LegadoThemeProvider";
import type { DarkStyle } from "@/lib/md3-theme";

export type AdminNavKey =
  | "overview"
  | "teachers"
  | "classes"
  | "parents"
  | "export"
  | "accounts";

interface AdminSidebarProps {
  activeTab: AdminNavKey;
  onSelectTab: (tab: AdminNavKey) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  returnFocusRef: React.RefObject<HTMLButtonElement | null>;
  counts: {
    teachers: number;
    classes: number;
    parents: number;
    accounts: number;
  };
  username: string;
  fullName: string;
  schoolName: string;
  onOpenChangePassword: () => void;
  onLogout: () => void;
}

interface NavItemDef {
  key: AdminNavKey;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  countKey?: keyof AdminSidebarProps["counts"];
}

const NAV_GROUPS: ReadonlyArray<{
  label: string;
  items: ReadonlyArray<NavItemDef>;
}> = [
  {
    label: "Pemantauan",
    items: [
      { key: "overview", label: "Ringkasan", icon: BarChart3 },
      {
        key: "teachers",
        label: "Monitoring Guru",
        icon: Users,
        countKey: "teachers",
      },
    ],
  },
  {
    label: "Direktori",
    items: [
      {
        key: "classes",
        label: "Kelas & Siswa",
        icon: GraduationCap,
        countKey: "classes",
      },
      {
        key: "parents",
        label: "Wali Murid",
        icon: UsersRound,
        countKey: "parents",
      },
    ],
  },
  {
    label: "Sistem",
    items: [
      { key: "export", label: "Ekspor", icon: Download },
      {
        key: "accounts",
        label: "Akun",
        icon: KeyRound,
        countKey: "accounts",
      },
    ],
  },
];

function SidebarContent({
  activeTab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  showCollapseToggle,
  onCloseMobile,
  counts,
  username,
  fullName,
  schoolName,
  onOpenChangePassword,
  onLogout,
}: Omit<AdminSidebarProps, "mobileOpen" | "returnFocusRef"> & {
  showCollapseToggle: boolean;
}) {
  const initial = (username || fullName || "A").charAt(0).toUpperCase();
  const { themePreference, setThemePreference, surfaceMode, darkStyle, setDarkStyle } =
    useLegadoTheme();

  return (
    <div className="flex h-full flex-col justify-between">
      {/* Top: Brand + Navigation */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <div
          className={`mb-3 flex items-center border-b border-[var(--md-outline-variant)] pb-3 ${
            collapsed ? "justify-center" : "justify-between gap-2 px-1"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#2A6DF4] text-white shadow-[0_2px_8px_-2px_rgba(42,109,244,0.45)]">
              <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-bold leading-none tracking-[-0.01em] text-[var(--md-on-surface)]">
                  Jejak Absen
                </p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--md-on-surface-variant)]">
                  Portal Admin
                </p>
              </div>
            )}
          </div>

          {!showCollapseToggle && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Tutup menu navigasi"
              className="jh-press grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <nav aria-label="Menu Dashboard Admin" className="space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              {!collapsed && (
                <p className="px-2.5 pb-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--md-outline)]">
                  {group.label}
                </p>
              )}
              {group.items.map((item) => {
                const active = activeTab === item.key;
                const Icon = item.icon;
                const count = item.countKey ? counts[item.countKey] : null;
                return (
                  <button
                    key={item.key}
                    type="button"
                    title={item.label}
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    onClick={() => {
                      onSelectTab(item.key);
                      onCloseMobile();
                    }}
                    className={`jh-press flex min-h-[40px] w-full items-center rounded-full text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--md-primary)] ${
                      collapsed
                        ? "justify-center px-0"
                        : "justify-between gap-2 px-3.5"
                    } ${
                      active
                        ? "bg-[var(--md-primary)] font-semibold text-white shadow-[0_2px_10px_-2px_rgba(42,109,244,0.45)]"
                        : "font-medium text-[var(--md-secondary)] hover:bg-[var(--md-surface)] hover:text-[var(--md-on-surface)]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className="h-[18px] w-[18px] shrink-0"
                        strokeWidth={active ? 2.2 : 1.9}
                      />
                      {!collapsed && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </span>
                    {!collapsed && count !== null && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold leading-none tabular-nums ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-[var(--md-secondary-container)] text-[var(--md-secondary)]"
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom: Theme switcher + Collapse toggle + Admin account block */}
      <div className="space-y-2 border-t border-[var(--md-outline-variant)] p-3">
        {!collapsed ? (
          <div className="space-y-1.5 rounded-2xl border border-[var(--coui-glass-border)] bg-[var(--md-surface)] p-1.5">
            <div className="grid grid-cols-3 gap-1" role="group" aria-label="Mode tampilan">
              {(
                [
                  { id: "light", label: "Terang", Icon: Sun },
                  { id: "system", label: "Sistem", Icon: Monitor },
                  { id: "dark", label: "Gelap", Icon: Moon },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = themePreference === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setThemePreference(id)}
                    aria-pressed={active}
                    className={`inline-flex min-h-[28px] items-center justify-center gap-1 rounded-full px-1.5 text-[10.5px] font-semibold transition ${
                      active
                        ? "bg-[var(--md-surface-container)] text-[var(--md-primary)] shadow-sm"
                        : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                    }`}
                  >
                    <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
            {surfaceMode === "dark" && (
              <div className="grid grid-cols-3 gap-1 px-0.5" role="group" aria-label="Gaya gelap COUI">
                {(
                  [
                    { id: "enhanced", label: "Pekat" },
                    { id: "medium", label: "Sedang" },
                    { id: "gentle", label: "Lembut" },
                  ] as ReadonlyArray<{ id: DarkStyle; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDarkStyle(opt.id)}
                    aria-pressed={darkStyle === opt.id}
                    className={`rounded-full py-1 text-[10px] font-semibold transition ${
                      darkStyle === opt.id
                        ? "bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]"
                        : "text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() =>
              setThemePreference(
                themePreference === "system"
                  ? "dark"
                  : themePreference === "dark"
                    ? "light"
                    : "system"
              )
            }
            title={`Tema: ${themePreference}`}
            aria-label={`Ubah tema tampilan (saat ini: ${themePreference})`}
            className="jh-press flex min-h-[36px] w-full items-center justify-center rounded-full text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface)] hover:text-[var(--md-on-surface)]"
          >
            {themePreference === "dark" ? (
              <Moon className="h-4 w-4" aria-hidden="true" />
            ) : themePreference === "light" ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Monitor className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}

        {showCollapseToggle && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            title={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            className={`jh-press flex min-h-[36px] w-full items-center rounded-xl text-xs font-medium text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface)] hover:text-[var(--md-on-surface)] ${
              collapsed ? "justify-center px-0" : "gap-2 px-3"
            }`}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                <span>Ciutkan sidebar</span>
              </>
            )}
          </button>
        )}

        <div
          className={`rounded-2xl border border-[var(--coui-glass-border)] bg-[var(--md-surface)] ${
            collapsed ? "p-2 text-center" : "p-2.5"
          }`}
        >
          <div
            className={`flex items-center ${
              collapsed ? "justify-center" : "gap-2.5"
            }`}
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#2A6DF4] text-xs font-bold text-white">
              {initial}
            </span>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold leading-tight text-[var(--md-on-surface)]">
                  @{username || "admin"}
                </p>
                <p className="truncate text-[10.5px] text-[var(--md-on-surface-variant)]">
                  {schoolName}
                </p>
              </div>
            )}
          </div>

          <div
            className={`mt-2.5 flex ${
              collapsed ? "flex-col items-center gap-1.5" : "gap-1.5"
            }`}
          >
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onOpenChangePassword();
              }}
              title="Ubah kata sandi"
              aria-label="Ubah kata sandi"
              className={`jh-press inline-flex min-h-[32px] items-center justify-center gap-1 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] text-[11px] font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)] hover:text-[var(--md-primary)] ${
                collapsed ? "w-8 px-0" : "flex-1 px-2"
              }`}
            >
              <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {!collapsed && <span>Sandi</span>}
            </button>
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                onLogout();
              }}
              title="Keluar"
              aria-label="Keluar dari portal admin"
              className={`jh-press inline-flex min-h-[32px] items-center justify-center gap-1 rounded-full border border-[var(--jh-danger-line)] bg-[var(--md-surface-container)] text-[11px] font-semibold text-[var(--jh-danger-fg)] hover:bg-[var(--jh-danger-bg)] ${
                collapsed ? "w-8 px-0" : "flex-1 px-2"
              }`}
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {!collapsed && <span>Keluar</span>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * S4 Inset Floating Card Sidebar for Web Admin.
 * Desktop renders as a sticky rounded white card with 12px margin.
 * Mobile (< 768px) uses the exact same inset card as a slide-over drawer.
 */
export function AdminSidebar(props: AdminSidebarProps) {
  const { mobileOpen, onCloseMobile, returnFocusRef, collapsed } = props;
  const drawerRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (mobileOpen) {
      wasOpenRef.current = true;
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") onCloseMobile();
      };
      window.addEventListener("keydown", onKey);
      document.body.style.overflow = "hidden";
      return () => {
        window.removeEventListener("keydown", onKey);
        document.body.style.overflow = "";
      };
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      returnFocusRef.current?.focus();
    }
  }, [mobileOpen, onCloseMobile, returnFocusRef]);

  return (
    <>
      {/* Desktop Inset Floating Card Rail */}
      <aside
        className={`sticky top-3 hidden h-[calc(100vh-24px)] shrink-0 flex-col rounded-[24px] border border-[var(--coui-glass-border)] bg-[var(--md-surface-container)] shadow-[var(--coui-card-shadow)] md:flex ${
          collapsed ? "w-[74px]" : "w-[244px]"
        }`}
        style={{
          transition: "width 240ms var(--ease-out-strong)",
        }}
      >
        <SidebarContent {...props} showCollapseToggle={true} />
      </aside>

      {/* Mobile Slide-Over Inset Floating Card Drawer */}
      <div
        className={`fixed inset-0 z-50 md:hidden ${
          mobileOpen ? "pointer-events-auto" : "pointer-events-none"
        }`}
        aria-hidden={!mobileOpen}
      >
        <div
          onClick={onCloseMobile}
          className={`absolute inset-0 bg-[var(--coui-scrim)] backdrop-blur-sm transition-opacity duration-200 ${
            mobileOpen ? "opacity-100" : "opacity-0"
          }`}
        />
        <aside
          ref={drawerRef}
          role="dialog"
          aria-modal="true"
          aria-label="Menu Navigasi Admin"
          className={`absolute bottom-3 left-3 top-3 flex w-[264px] max-w-[calc(100vw-24px)] flex-col rounded-[24px] border border-[var(--coui-glass-border)] bg-[var(--md-surface-container)] shadow-[0_18px_40px_-14px_rgba(17,24,39,0.28)] ${
            mobileOpen ? "translate-x-0" : "-translate-x-[calc(100%+20px)]"
          }`}
          style={{
            transition: "transform 260ms cubic-bezier(0.32, 0.72, 0, 1)",
          }}
        >
          <SidebarContent
            {...props}
            collapsed={false}
            showCollapseToggle={false}
          />
        </aside>
      </div>
    </>
  );
}
