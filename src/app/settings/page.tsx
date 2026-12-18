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
    <form onSubmit={handleSaveSettings} className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold tracking-wide text-[var(--md-on-surface)]">
            Nama Lengkap Guru
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="jh-input text-[13px]"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold tracking-wide text-[var(--md-on-surface)]">
            Nama Sekolah
          </label>
          <input
            type="text"
            required
            value={schoolName}
            onChange={(e) => setSchoolName(e.target.value)}
            className="jh-input text-[13px]"
          />
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold tracking-wide text-[var(--md-on-surface)]">
            Batas Jam Terlambat (Wali Kelas)
          </label>
          <input
            type="time"
            required
            value={lateCutoff}
            onChange={(e) => setLateCutoff(e.target.value)}
            className="jh-input text-[13px]"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold tracking-wide text-[var(--md-on-surface)]">
            Mode Kirim Pesan Orang Tua
          </label>
          <select
            value={waMode}
            onChange={(e) => setWaMode(e.target.value as WaMode)}
            className="jh-input text-[13px]"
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
        <div className="rounded-xl bg-[var(--md-surface)] border border-[var(--md-outline-variant)] p-4 space-y-3">
          <div className="jh-label">WA Gateway</div>
          <div className="text-xs font-bold">
            Konfigurasi Endpoint WA Gateway Pribadi (Disimpan Terisolasi)
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold tracking-wide text-[var(--md-on-surface)]">
              URL Endpoint HTTPS (Fonnte / Wablas / Gateway Anda)
            </label>
            <input
              type="url"
              value={waGatewayUrl}
              onChange={(e) => setWaGatewayUrl(e.target.value)}
              placeholder="https://api.fonnte.com/send"
              className="jh-input text-[13px]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold tracking-wide text-[var(--md-on-surface)]">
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
              className="jh-input text-[13px]"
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
        className="jh-btn jh-btn-primary text-xs"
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
        <section className="rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-2.5">
            <Palette className="mt-0.5 w-5 h-5 shrink-0 text-[var(--md-primary)]" />
            <div>
              <span className="jh-eyebrow">Tampilan</span>
              <h1 className="jh-serif mt-1.5 text-[22px] leading-tight">
                Tema Material Design 3
              </h1>
              <p className="mt-1 text-xs text-[var(--md-on-surface-variant)]">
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
        <section className="rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-4 sm:p-5 space-y-4">
          <div>
            <span className="jh-eyebrow">Profil &amp; Integrasi</span>
            <h2 className="jh-serif mt-1.5 text-[20px] leading-tight">
              Profil Guru, Jam Masuk &amp; Kabar Orang Tua
            </h2>
          </div>
          {msg && (
            <div className="rounded-xl border border-[#C2E0D6] bg-[#E3F1EC] px-3.5 py-2.5 text-xs font-semibold text-[#0C5C50]">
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
        <section className="rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[var(--md-primary)] mt-0.5 shrink-0" />
            <div>
              <span className="jh-eyebrow">Keamanan</span>
              <h2 className="jh-serif mt-1.5 text-[20px] leading-tight">
                Keamanan Kata Sandi Guru
              </h2>
              <p className="mt-1 text-xs text-[var(--md-on-surface-variant)]">
                Ubah kata sandi bawaan admin kapan saja untuk menjaga isolasi akun pribadi Anda.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPwOpen(true)}
            className="jh-btn jh-btn-soft text-xs"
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
