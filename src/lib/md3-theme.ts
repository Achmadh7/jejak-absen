import {
  argbFromHex,
  hexFromArgb,
  themeFromSourceColor,
} from "@material/material-color-utilities";

export type ThemePresetId =
  | "sora"
  | "gr"
  | "teal"
  | "lemon"
  | "wh"
  | "custom";

export type SurfaceMode = "light" | "dark" | "amoled";

export type DarkStyle = "enhanced" | "medium" | "gentle";

export interface ThemePresetDefinition {
  id: ThemePresetId;
  label: string;
  subtitle: string;
  seedHex: string;
  lightPrimaryHex?: string;
  lightSurfaceHex?: string;
  lightSurfaceContainerHex?: string;
}

export const LEGADO_THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: "sora",
    label: "COUI Blue",
    subtitle: "Biru Sistem & Netral Bersih",
    seedHex: "#2A6DF4",
    lightPrimaryHex: "#2A6DF4",
    lightSurfaceHex: "#F5F6F8",
    lightSurfaceContainerHex: "#FFFFFF",
  },
  {
    id: "gr",
    label: "GR",
    subtitle: "Hijau Daun & Kayu Hangat",
    seedHex: "#2E6B4E",
    lightPrimaryHex: "#2E6B4E",
    lightSurfaceHex: "#FBFBF7",
    lightSurfaceContainerHex: "#EFF3EB",
  },
  {
    id: "teal",
    label: "Teal",
    subtitle: "Biru Laut Tenang",
    seedHex: "#006874",
    lightPrimaryHex: "#006874",
    lightSurfaceHex: "#F8FBFC",
    lightSurfaceContainerHex: "#EAF3F5",
  },
  {
    id: "lemon",
    label: "Lemon",
    subtitle: "Ochre Hangat & Kertas Krem",
    seedHex: "#7A5D00",
    lightPrimaryHex: "#7A5D00",
    lightSurfaceHex: "#FEFCF5",
    lightSurfaceContainerHex: "#F6F1DF",
  },
  {
    id: "wh",
    label: "WH",
    subtitle: "Slate Netral Minimalis",
    seedHex: "#3F5368",
    lightPrimaryHex: "#3F5368",
    lightSurfaceHex: "#FAFBFD",
    lightSurfaceContainerHex: "#EEF1F5",
  },
  {
    id: "custom",
    label: "Kustom",
    subtitle: "Warna Seed Dinamis MD3",
    seedHex: "#0D6E6E",
  },
];

export interface Md3TokenMap {
  "--md-primary": string;
  "--md-on-primary": string;
  "--md-primary-container": string;
  "--md-on-primary-container": string;
  "--md-secondary": string;
  "--md-on-secondary": string;
  "--md-secondary-container": string;
  "--md-on-secondary-container": string;
  "--md-surface": string;
  "--md-surface-container": string;
  "--md-surface-container-high": string;
  "--md-on-surface": string;
  "--md-on-surface-variant": string;
  "--md-outline": string;
  "--md-outline-variant": string;
  "--md-error": string;
  "--md-on-error": string;
  "--md-error-container": string;
  "--md-on-error-container": string;
}

export function sanitizeHexColor(hex: string, fallback = "#0D6E6E"): string {
  const cleaned = hex.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(cleaned)) {
    return cleaned.toUpperCase();
  }
  return fallback;
}

export function buildLegadoMd3Tokens(
  presetId: ThemePresetId,
  surfaceMode: SurfaceMode,
  customSeedHex = "#0D6E6E"
): Md3TokenMap {
  const preset =
    LEGADO_THEME_PRESETS.find((p) => p.id === presetId) ??
    LEGADO_THEME_PRESETS[0];

  const seed =
    presetId === "custom"
      ? sanitizeHexColor(customSeedHex, "#0D6E6E")
      : preset.seedHex;

  const theme = themeFromSourceColor(argbFromHex(seed));
  const isDark = surfaceMode === "dark" || surfaceMode === "amoled";
  const scheme = isDark ? theme.schemes.dark : theme.schemes.light;

  const baseTokens: Md3TokenMap = {
    "--md-primary":
      !isDark && preset.lightPrimaryHex
        ? preset.lightPrimaryHex
        : hexFromArgb(scheme.primary),
    "--md-on-primary": !isDark && preset.lightPrimaryHex ? "#FFFFFF" : hexFromArgb(scheme.onPrimary),
    "--md-primary-container":
      isDark && presetId === "sora"
        ? "rgba(42, 109, 244, 0.22)"
        : !isDark && presetId === "sora"
          ? "#EAF1FF"
          : hexFromArgb(scheme.primaryContainer),
    "--md-on-primary-container":
      isDark && presetId === "sora"
        ? "#93C5FD"
        : !isDark && presetId === "sora"
          ? "#1E54C7"
          : hexFromArgb(scheme.onPrimaryContainer),
    "--md-secondary": hexFromArgb(scheme.secondary),
    "--md-on-secondary": hexFromArgb(scheme.onSecondary),
    "--md-secondary-container": hexFromArgb(scheme.secondaryContainer),
    "--md-on-secondary-container": hexFromArgb(scheme.onSecondaryContainer),
    "--md-surface":
      surfaceMode === "amoled"
        ? "#000000"
        : isDark && presetId === "sora"
          ? "#000000"
          : !isDark && preset.lightSurfaceHex
            ? preset.lightSurfaceHex
            : hexFromArgb(scheme.surface),
    "--md-surface-container":
      surfaceMode === "amoled"
        ? "#0B0D0C"
        : isDark && presetId === "sora"
          ? "#1C1E22"
          : !isDark && preset.lightSurfaceContainerHex
            ? preset.lightSurfaceContainerHex
            : hexFromArgb(scheme.surfaceVariant),
    "--md-surface-container-high":
      surfaceMode === "amoled"
        ? "#141816"
        : isDark
          ? "#262930"
          : "#EEF1F6",
    "--md-on-surface":
      surfaceMode === "amoled"
        ? "#F2F4F2"
        : isDark && presetId === "sora"
          ? "#F3F4F6"
          : hexFromArgb(scheme.onSurface),
    "--md-on-surface-variant":
      surfaceMode === "amoled"
        ? "#B8C0BC"
        : isDark && presetId === "sora"
          ? "#9CA3AF"
          : hexFromArgb(scheme.onSurfaceVariant),
    "--md-outline":
      surfaceMode === "amoled"
        ? "#5D6662"
        : isDark && presetId === "sora"
          ? "#4B5563"
          : hexFromArgb(scheme.outline),
    "--md-outline-variant":
      surfaceMode === "amoled"
        ? "#242A27"
        : isDark && presetId === "sora"
          ? "#2C3038"
          : hexFromArgb(scheme.outlineVariant),
    "--md-error": hexFromArgb(scheme.error),
    "--md-on-error": hexFromArgb(scheme.onError),
    "--md-error-container": hexFromArgb(scheme.errorContainer),
    "--md-on-error-container": hexFromArgb(scheme.onErrorContainer),
  };

  return baseTokens;
}
