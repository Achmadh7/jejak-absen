"use client";

import {
  BarChart3,
  Download,
  GraduationCap,
  KeyRound,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  UserCog,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import Image from "next/image";
import React, { useEffect, useRef } from "react";

export type AdminNavKey =
  | "overview"
  | "teachers"
  | "classes"
  | "teacher_roles"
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
      { key: "overview", label: "Dashboard", icon: BarChart3 },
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
        key: "teacher_roles",
        label: "Peran Guru",
        icon: UserCog,
        countKey: "teachers",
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

  return (
    <div className="flex min-h-0 flex-col">
      <div className="coui-scroll min-h-0 overflow-y-auto p-2.5">
        <div
          className={`mb-2.5 flex border-b border-[var(--md-outline-variant)] pb-2.5 ${
            collapsed
              ? "flex-col items-center gap-2"
              : "items-center justify-between gap-2 px-0.5"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <Image
              src="/school-logo.png"
              alt="Logo SDS KUSUMA BANGSA II"
              width={36}
              height={36}
              className="h-9 w-9 shrink-0 object-contain"
              priority
            />
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold leading-none tracking-[-0.01em] text-[var(--md-on-surface)]">
                  Jejak Absen
                </p>
                <p className="mt-1 truncate text-[10.5px] font-semibold text-[var(--md-on-surface-variant)]">
                  {schoolName || "SDS KUSUMA BANGSA II"}
                </p>
              </div>
            )}
          </div>

          {showCollapseToggle ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-expanded={!collapsed}
              aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
              title={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
              className="jh-press grid h-8 w-8 shrink-0 place-items-center rounded-[10px] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Tutup menu navigasi"
              className="jh-press grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <nav aria-label="Menu Dashboard Admin" className="space-y-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-0.5">
              {!collapsed && (
                <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--md-on-surface-variant)]">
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
                    title={collapsed ? item.label : undefined}
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    onClick={() => {
                      onSelectTab(item.key);
                      onCloseMobile();
                    }}
                    className={`jh-press flex w-full items-center rounded-[10px] text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--md-primary)] ${
                      showCollapseToggle ? "min-h-[40px]" : "min-h-[44px]"
                    } ${
                      collapsed
                        ? "justify-center px-0"
                        : "justify-between gap-2 px-2.5"
                    } ${
                      active
                        ? "bg-[var(--md-primary-container)] font-semibold text-[var(--md-on-primary-container)]"
                        : "font-medium text-[var(--md-secondary)] hover:bg-[var(--md-surface)] hover:text-[var(--md-on-surface)]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className="h-4 w-4 shrink-0"
                        strokeWidth={active ? 2.1 : 1.9}
                      />
                      {!collapsed && (
                        <span className="truncate whitespace-nowrap">{item.label}</span>
                      )}
                    </span>
                    {!collapsed && count !== null && (
                      <span
                        className={`shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none tabular-nums ${
                          active
                            ? "bg-white text-[var(--md-on-primary-container)]"
                            : "bg-[var(--md-secondary-container)] text-[var(--md-on-surface-variant)]"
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

      <div className="border-t border-[var(--md-outline-variant)] p-2.5">
        <div
          className={`rounded-2xl border border-[var(--coui-glass-border)] bg-[var(--md-surface)] ${
            collapsed ? "p-1.5 text-center" : "p-2.5"
          }`}
        >
          <div
            className={`flex items-center ${
              collapsed ? "justify-center" : "gap-2"
            }`}
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--md-on-surface)] text-[11px] font-bold text-white">
              {initial}
            </span>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-bold leading-tight text-[var(--md-on-surface)]">
                  @{username || "admin"}
                </p>
                <p className="truncate text-[10.5px] font-medium text-[var(--md-on-surface-variant)]">
                  Admin Sekolah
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
              className={`jh-press inline-flex items-center justify-center gap-1 rounded-[10px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] text-[11.5px] font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)] hover:text-[var(--md-primary)] ${
                showCollapseToggle ? "min-h-[36px]" : "min-h-[44px]"
              } ${
                collapsed ? "w-9 px-0" : "flex-1 px-2"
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
              className={`jh-press inline-flex items-center justify-center gap-1 rounded-[10px] border border-[var(--jh-danger-line)] bg-[var(--md-surface-container)] text-[11.5px] font-semibold text-[var(--jh-danger-fg)] hover:bg-[var(--jh-danger-bg)] ${
                showCollapseToggle ? "min-h-[36px]" : "min-h-[44px]"
              } ${
                collapsed ? "w-9 px-0" : "flex-1 px-2"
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

/** Sticky rounded sidebar on desktop, slide-over drawer below 768px. */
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
      <aside
        className={`sticky top-3 hidden h-fit max-h-[calc(100vh-24px)] shrink-0 self-start flex-col rounded-[20px] border border-[var(--coui-glass-border)] bg-[var(--md-surface-container)] shadow-[var(--coui-card-shadow)] md:flex ${
          collapsed ? "w-[68px]" : "w-[236px]"
        }`}
        style={{
          transition: "width 240ms var(--ease-out-strong)",
        }}
      >
        <SidebarContent {...props} showCollapseToggle={true} />
      </aside>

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
          className={`absolute left-3 top-3 flex h-fit max-h-[calc(100vh-24px)] w-[236px] max-w-[calc(100vw-24px)] flex-col rounded-[20px] border border-[var(--coui-glass-border)] bg-[var(--md-surface-container)] shadow-[0_18px_40px_-14px_rgba(17,24,39,0.28)] ${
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
