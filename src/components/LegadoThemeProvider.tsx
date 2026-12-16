"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  buildLegadoMd3Tokens,
  sanitizeHexColor,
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

const STORAGE_KEY = "absensi_legado_theme_v1";

const ThemeContext = createContext<LegadoThemeState | null>(null);

export function LegadoThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [presetId, setPresetIdState] = useState<ThemePresetId>("sora");
  const [surfaceMode, setSurfaceModeState] = useState<SurfaceMode>("light");
  const [customSeedHex, setCustomSeedHexState] = useState<string>("#0D6E6E");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as Partial<{
          presetId: ThemePresetId;
          surfaceMode: SurfaceMode;
          customSeedHex: string;
        }>;
        if (parsed.presetId) setPresetIdState(parsed.presetId);
        if (parsed.surfaceMode) setSurfaceModeState(parsed.surfaceMode);
        if (parsed.customSeedHex) {
          setCustomSeedHexState(sanitizeHexColor(parsed.customSeedHex));
        }
      } catch {
        // Ignore storage read errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const persist = useCallback(
    (nextPreset: ThemePresetId, nextMode: SurfaceMode, nextHex: string) => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            presetId: nextPreset,
            surfaceMode: nextMode,
            customSeedHex: nextHex,
          })
        );
      } catch {
        // Ignore storage write errors
      }
    },
    []
  );

  const tokens = useMemo(
    () => buildLegadoMd3Tokens(presetId, surfaceMode, customSeedHex),
    [presetId, surfaceMode, customSeedHex]
  );

  useEffect(() => {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(tokens)) {
      root.style.setProperty(k, v);
    }
  }, [tokens]);

  const setPresetId = useCallback(
    (id: ThemePresetId) => {
      setPresetIdState(id);
      persist(id, surfaceMode, customSeedHex);
    },
    [surfaceMode, customSeedHex, persist]
  );

  const setSurfaceMode = useCallback(
    (mode: SurfaceMode) => {
      setSurfaceModeState(mode);
      persist(presetId, mode, customSeedHex);
    },
    [presetId, customSeedHex, persist]
  );

  const setCustomSeedHex = useCallback(
    (hex: string) => {
      const clean = sanitizeHexColor(hex, customSeedHex);
      setCustomSeedHexState(clean);
      persist("custom", surfaceMode, clean);
      setPresetIdState("custom");
    },
    [customSeedHex, surfaceMode, persist]
  );

  const value = useMemo(
    () => ({
      presetId,
      surfaceMode,
      customSeedHex,
      setPresetId,
      setSurfaceMode,
      setCustomSeedHex,
    }),
    [
      presetId,
      surfaceMode,
      customSeedHex,
      setPresetId,
      setSurfaceMode,
      setCustomSeedHex,
    ]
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
