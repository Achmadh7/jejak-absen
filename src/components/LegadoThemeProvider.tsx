"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import {
  buildLegadoMd3Tokens,
  type DarkStyle,
  type SurfaceMode,
  type ThemePresetId,
} from "@/lib/md3-theme";

export type ThemePreference = "system" | "light" | "dark";

interface LegadoThemeState {
  presetId: ThemePresetId;
  surfaceMode: SurfaceMode;
  themePreference: ThemePreference;
  darkStyle: DarkStyle;
  customSeedHex: string;
  setPresetId: (id: ThemePresetId) => void;
  setSurfaceMode: (mode: SurfaceMode) => void;
  setThemePreference: (pref: ThemePreference) => void;
  setDarkStyle: (style: DarkStyle) => void;
  setCustomSeedHex: (hex: string) => void;
}

const ThemeContext = createContext<LegadoThemeState | null>(null);
const THEME_STORAGE_KEY = "coui_theme_preference";
const DARK_STYLE_STORAGE_KEY = "coui_dark_style";
const THEME_EVENT = "coui-theme-change";
const noop = () => {};

function subscribeThemeStore(callback: () => void): () => void {
  if (typeof window === "undefined") return noop;
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

function subscribeSystemDark(callback: () => void): () => void {
  if (typeof window === "undefined") return noop;
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function readThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (val === "light" || val === "dark" || val === "system") return val;
  } catch {
    // Ignore storage read errors
  }
  return "system";
}

function readDarkStyle(): DarkStyle {
  if (typeof window === "undefined") return "enhanced";
  try {
    const val = window.localStorage.getItem(DARK_STYLE_STORAGE_KEY);
    if (val === "enhanced" || val === "medium" || val === "gentle") return val;
  } catch {
    // Ignore storage read errors
  }
  return "enhanced";
}

function readSystemDark(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function LegadoThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const presetId: ThemePresetId = "sora";
  const customSeedHex = "#2A6DF4";

  const themePreference = useSyncExternalStore<ThemePreference>(
    subscribeThemeStore,
    readThemePreference,
    () => "system"
  );
  const darkStyle = useSyncExternalStore<DarkStyle>(
    subscribeThemeStore,
    readDarkStyle,
    () => "enhanced"
  );
  const systemDark = useSyncExternalStore<boolean>(
    subscribeSystemDark,
    readSystemDark,
    () => false
  );

  const surfaceMode: SurfaceMode =
    themePreference === "dark"
      ? "dark"
      : themePreference === "light"
        ? "light"
        : systemDark
          ? "dark"
          : "light";

  useEffect(() => {
    const root = document.documentElement;
    if (themePreference === "system") {
      root.removeAttribute("data-theme");
    } else {
      root.setAttribute("data-theme", themePreference);
    }
    root.setAttribute("data-dark-style", darkStyle);

    // Clear inline MD3 vars so globals.css darkStyle / prefers-color-scheme rules take precedence cleanly
    const tokenKeys = Object.keys(
      buildLegadoMd3Tokens(presetId, surfaceMode, customSeedHex)
    );
    for (const k of tokenKeys) {
      root.style.removeProperty(k);
    }
  }, [themePreference, darkStyle, surfaceMode]);

  const setThemePreference = useCallback((pref: ThemePreference) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, pref);
    } catch {
      // Ignore storage errors in restricted contexts
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  const setDarkStyle = useCallback((style: DarkStyle) => {
    try {
      window.localStorage.setItem(DARK_STYLE_STORAGE_KEY, style);
    } catch {
      // Ignore storage errors in restricted contexts
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  const setSurfaceMode = useCallback(
    (mode: SurfaceMode) => {
      setThemePreference(mode === "dark" || mode === "amoled" ? "dark" : "light");
    },
    [setThemePreference]
  );

  const value = useMemo<LegadoThemeState>(
    () => ({
      presetId,
      surfaceMode,
      themePreference,
      darkStyle,
      customSeedHex,
      setPresetId: noop,
      setSurfaceMode,
      setThemePreference,
      setDarkStyle,
      setCustomSeedHex: noop,
    }),
    [surfaceMode, themePreference, darkStyle, setSurfaceMode, setThemePreference, setDarkStyle]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useLegadoTheme(): LegadoThemeState {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useLegadoTheme must be used inside LegadoThemeProvider");
  }
  return ctx;
}
