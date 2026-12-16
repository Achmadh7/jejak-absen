"use client";

import { KeyRound, Palette, Save, ShieldCheck } from "lucide-react";
import React, { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import { useLegadoTheme } from "@/components/LegadoThemeProvider";
import { useTeacherSession } from "@/hooks/useTeacherSession";
import { LEGADO_THEME_PRESETS, type SurfaceMode } from "@/lib/md3-theme";
import type { TeacherProfile, WaMode } from "@/lib/types";

function TeacherSettingsForm({
  teacher,
  initialGatewayUrl,
  hasGatewayToken,
  onSaved,
}: {
  teacher: TeacherProfile;
  initialGatewayUrl: string;
  hasGatewayToken: boolean;
  onSaved: (message: string) => Promise<void>;
}) {
  const [name, setName] = useState(teacher.name);
  const [schoolName, setSchoolName] = useState(teacher.school_name);
  const [lateCutoff, setLateCutoff] = useState(teacher.late_cutoff_time);
  const [waMode, setWaMode] = useState<WaMode>(teacher.wa_mode);
  const [waGatewayUrl, setWaGatewayUrl] = useState(initialGatewayUrl);
  const [waGatewayToken, setWaGatewayToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr(null);

    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          school_name: schoolName,
          late_cutoff_time: lateCutoff,
          wa_mode: waMode,
          wa_gateway_url: waGatewayUrl,
          wa_gateway_token: waGatewayToken,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErr(json.error ?? "Gagal menyimpan setelan.");
        setSaving(false);
        return;
      }
      setWaGatewayToken("");
      await onSaved("Setelan guru dan integrasi WhatsApp berhasil disimpan.");
    } catch {
      setErr("Gagal menghubungi server saat menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSaveSettings} className="space-y-3">
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold mb-1">
            Nama Lengkap Guru
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface)] px-3 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">
            Nama Sekolah
          </label>
          <input
            type="text"
            required
            value={schoolName}
            onChange={(e) => setSchoolName(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface)] px-3 text-sm"
          />
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold mb-1">
            Batas Jam Terlambat (Wali Kelas)
          </label>
          <input
            type="time"
            required
            value={lateCutoff}
            onChange={(e) => setLateCutoff(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface)] px-3 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">
            Mode Kirim Pesan Orang Tua
          </label>
          <select
            value={waMode}
            onChange={(e) => setWaMode(e.target.value as WaMode)}
            className="w-full min-h-[42px] rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface)] px-3 text-sm"
          >
            <option value="WA_LINK">
              Gratis via Link WhatsApp (Klik Buka WA)
            </option>
            <option value="GATEWAY">
              Otomatis via WA Gateway HTTPS Sekolah
            </option>
            <option value="OFF">Nonaktif</option>
          </select>
        </div>
      </div>

      {waMode === "GATEWAY" && (
        <div className="rounded-2xl bg-[var(--md-surface)] border border-[var(--md-outline-variant)] p-4 space-y-3">
          <div className="text-xs font-bold">
            Konfigurasi Endpoint WA Gateway Pribadi (Disimpan Terisolasi)
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              URL Endpoint HTTPS (Fonnte / Wablas / Gateway Anda)
            </label>
            <input
              type="url"
              value={waGatewayUrl}
              onChange={(e) => setWaGatewayUrl(e.target.value)}
              placeholder="https://api.fonnte.com/send"
              className="w-full min-h-[42px] rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Token Gateway{" "}
              {hasGatewayToken
                ? "(Sudah tersimpan, isi jika ingin mengganti)"
                : ""}
            </label>
            <input
              type="password"
              value={waGatewayToken}
              onChange={(e) => setWaGatewayToken(e.target.value)}
              placeholder="Masukkan token API gateway..."
              className="w-full min-h-[42px] rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] px-3 text-sm"
            />
          </div>
        </div>
      )}

      {err && (
        <div className="rounded-xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] px-3.5 py-2.5 text-xs font-semibold">
          {err}
        </div>
      )}

      <button
        type="submit"
        disabled={saving}
        className="min-h-[44px] inline-flex items-center gap-2 rounded-2xl bg-[var(--md-primary)] text-[var(--md-on-primary)] px-5 text-sm font-bold disabled:opacity-60"
      >
        <Save className="w-4 h-4" />
        {saving ? "Menyimpan..." : "Simpan Setelan"}
      </button>
    </form>
  );
}

export default function SettingsPage() {
  const sessionState = useTeacherSession();
  const theme = useLegadoTheme();
  const [msg, setMsg] = useState<string | null>(null);
  const [pwOpen, setPwOpen] = useState(false);

  if (sessionState.loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm">
        Memuat setelan guru...
      </div>
    );
  }
  if (!sessionState.teacher) return null;

  return (
    <AppShell
      teacher={sessionState.teacher}
      classes={sessionState.classes}
      selectedClassId={sessionState.selectedClassId}
      onSelectClass={sessionState.setSelectedClassId}
      onOpenChangePassword={() => setPwOpen(true)}
    >
      <div className="space-y-5 max-w-3xl">
        {/* Legado MD3 Theme Switcher */}
        <section className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5 text-[var(--md-primary)]" />
            <div>
              <h1 className="text-lg font-bold">Tema Material Design 3 (Legado)</h1>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                Pilih palet warna dan mode tampilan (Terang, Gelap, atau AMOLED Pure Black).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {LEGADO_THEME_PRESETS.map((preset) => {
              const active = theme.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => theme.setPresetId(preset.id)}
                  className={`min-h-[56px] rounded-2xl border p-3 text-left transition-colors ${
                    active
                      ? "bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] border-[var(--md-primary)]"
                      : "bg-[var(--md-surface)] border-[var(--md-outline-variant)]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                      style={{
                        backgroundColor:
                          preset.id === "custom"
                            ? theme.customSeedHex
                            : preset.seedHex,
                      }}
                    />
                    <span className="text-sm font-bold">{preset.label}</span>
                  </div>
                  <div className="mt-1 text-[11px] opacity-80 truncate">
                    {preset.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              {(
                [
                  { id: "light", label: "Terang" },
                  { id: "dark", label: "Gelap" },
                  { id: "amoled", label: "AMOLED" },
                ] as Array<{ id: SurfaceMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => theme.setSurfaceMode(m.id)}
                  className={`min-h-[40px] rounded-xl px-3.5 text-xs font-bold border ${
                    theme.surfaceMode === m.id
                      ? "bg-[var(--md-primary)] text-[var(--md-on-primary)] border-[var(--md-primary)]"
                      : "bg-[var(--md-surface)] border-[var(--md-outline-variant)]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold">
              <span>Warna Seed Kustom:</span>
              <input
                type="color"
                value={theme.customSeedHex}
                onChange={(e) => theme.setCustomSeedHex(e.target.value)}
                className="w-9 h-9 rounded-lg border border-[var(--md-outline)] cursor-pointer bg-transparent"
              />
            </label>
          </div>
        </section>

        {/* Teacher Profile & WA Settings */}
        <section className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-5 space-y-4">
          <h2 className="text-base font-bold">
            Profil Guru, Jam Masuk & Kabar Orang Tua
          </h2>
          {msg && (
            <div className="rounded-xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] px-3.5 py-2.5 text-xs font-semibold">
              {msg}
            </div>
          )}
          <TeacherSettingsForm
            key={`${sessionState.teacher.id}-${sessionState.teacher.late_cutoff_time}-${sessionState.teacher.wa_mode}`}
            teacher={sessionState.teacher}
            initialGatewayUrl={sessionState.privateSettings.wa_gateway_url}
            hasGatewayToken={sessionState.privateSettings.has_gateway_token}
            onSaved={async (message) => {
              setMsg(message);
              await sessionState.refreshProfile();
            }}
          />
        </section>

        {/* Password Security */}
        <section className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[var(--md-primary)] mt-0.5" />
            <div>
              <h2 className="text-base font-bold">Keamanan Kata Sandi Guru</h2>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                Ubah kata sandi bawaan admin kapan saja untuk menjaga isolasi akun pribadi Anda.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPwOpen(true)}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] px-4 text-xs font-bold"
          >
            <KeyRound className="w-4 h-4" />
            Ubah Kata Sandi
          </button>
        </section>
      </div>

      <ChangePasswordModal
        open={pwOpen}
        onClose={() => setPwOpen(false)}
        onSuccess={() => {
          setMsg("Kata sandi berhasil diperbarui.");
          void sessionState.refreshProfile();
        }}
      />
    </AppShell>
  );
}
