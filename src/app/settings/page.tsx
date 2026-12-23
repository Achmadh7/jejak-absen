"use client";

import { KeyRound, Save, ShieldCheck } from "lucide-react";
import React, { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import { useTeacherSession } from "@/hooks/useTeacherSession";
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
        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--md-primary)] px-4 py-2 text-xs font-semibold text-[var(--md-on-primary)] transition hover:opacity-90 disabled:opacity-55"
      >
        <Save className="w-4 h-4" />
        {saving ? "Menyimpan..." : "Simpan Setelan"}
      </button>
    </form>
  );
}

export default function SettingsPage() {
  const sessionState = useTeacherSession();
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
      <div className="max-w-3xl space-y-5">
        {/* Teacher Profile & WA Settings */}
        <section className="rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-4 sm:p-5 space-y-4">
          <div>
            <span className="jh-eyebrow">Profil &amp; Integrasi</span>
            <h1 className="mt-1.5 text-[22px] font-bold leading-tight tracking-[-0.02em]">
              Profil Guru &amp; Kabar Orang Tua
            </h1>
          </div>
          {msg && (
            <div className="rounded-xl border border-[#C2E0D6] bg-[#E3F1EC] px-3.5 py-2.5 text-xs font-semibold text-[#0C5C50]">
              {msg}
            </div>
          )}
          <TeacherSettingsForm
            key={`${sessionState.teacher.id}-${sessionState.teacher.wa_mode}`}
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
              <h2 className="mt-1.5 text-[20px] font-bold leading-tight tracking-[-0.02em]">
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
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-4 py-2 text-xs font-semibold text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)]"
          >
            <KeyRound className="w-4 h-4 text-[var(--md-primary)]" />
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
