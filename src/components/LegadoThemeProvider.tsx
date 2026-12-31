"use client";

import React, { createContext, useContext, useEffect, useMemo } from "react";
import {
  buildLegadoMd3Tokens,
  type SurfaceMode,
  type ThemePresetId,
} from "@/lib/md3-theme";

interface LegadoThemeState {
  presetId: ThemePresetId;
  surfaceMode: SurfaceMode;
  customSeedHex: string;
  setPresetId: (id: ThemePresetId) => void;
  setSurfaceMode: (mode: SurfaceMode) => void;
  setCustomSeedHex: (hex: string) => void;
}

const ThemeContext = createContext<LegadoThemeState | null>(null);
const noop = () => {};

export function LegadoThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const presetId: ThemePresetId = "sora";
  const surfaceMode: SurfaceMode = "light";
  const customSeedHex = "#D4281F";

  const tokens = useMemo(
    () => buildLegadoMd3Tokens(presetId, surfaceMode, customSeedHex),
    []
  );

  useEffect(() => {
    const root = document.documentElement;
    root.removeAttribute("data-theme");
    root.removeAttribute("data-dark-style");
    for (const [k, v] of Object.entries(tokens)) {
      root.style.setProperty(k, v);
    }
  }, [tokens]);

  const value = useMemo<LegadoThemeState>(
    () => ({
      presetId,
      surfaceMode,
      customSeedHex,
      setPresetId: noop,
      setSurfaceMode: noop,
      setCustomSeedHex: noop,
    }),
    []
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
