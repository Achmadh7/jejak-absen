"use client";

import { Check, Copy, Eye, EyeOff, KeyRound, X } from "lucide-react";
import React, { useEffect, useState } from "react";
import type { TeacherProfile } from "@/lib/types";

interface AdminTeacherAccountModalProps {
  teacher: TeacherProfile;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function AdminTeacherAccountModal({
  teacher,
  onClose,
  onSaved,
}: AdminTeacherAccountModalProps) {
  const [username, setUsername] = useState(teacher.email_prefix);
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultCreds, setResultCreds] = useState<{
    username: string;
    password: string | null;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedUser = username.trim();
    const isUsernameChanged = trimmedUser.toLowerCase() !== teacher.email_prefix;

    if (!isUsernameChanged && !newPassword) {
      setErrorMsg("Ubah username atau isi kata sandi baru terlebih dahulu.");
      return;
    }
    if (newPassword && newPassword.length < 6) {
      setErrorMsg("Kata sandi baru minimal 6 karakter.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/teachers/${teacher.id}/credentials`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: isUsernameChanged ? trimmedUser : undefined,
          newPassword: newPassword || undefined,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        teacher?: TeacherProfile;
      };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal memperbarui akun guru.");
        return;
      }

      const finalUsername = json.teacher?.email_prefix ?? trimmedUser.toLowerCase();
      setResultCreds({
        username: finalUsername,
        password: newPassword || null,
      });
      onSaved(
        newPassword
          ? `Akun ${teacher.name} diperbarui (Username: ${finalUsername}, kata sandi baru telah di-reset).`
          : `Username ${teacher.name} diperbarui menjadi "${finalUsername}".`
      );
    } catch {
      setErrorMsg("Koneksi ke server terputus.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopy() {
    if (!resultCreds) return;
    const text = resultCreds.password
      ? `Akun Guru Jejak Absen\nNama: ${teacher.name}\nUsername: ${resultCreds.username}\nPassword Baru: ${resultCreds.password}`
      : `Akun Guru Jejak Absen\nNama: ${teacher.name}\nUsername: ${resultCreds.username}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--coui-scrim)] p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-[24px] border border-[var(--coui-glass-border)] bg-[var(--md-surface-container)] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--md-outline-variant)] pb-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]">
              <KeyRound className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-base font-extrabold tracking-tight">
                Kelola Akun Guru
              </h3>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                {teacher.name} · {teacher.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="grid h-8 w-8 place-items-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {resultCreds ? (
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl border border-[var(--jh-ok-line)] bg-[var(--jh-ok-bg)] p-4 text-xs text-[var(--jh-ok-fg)] space-y-1.5">
              <p className="font-bold">Perubahan akun berhasil disimpan</p>
              <p>
                Username: <strong className="font-mono-code">{resultCreds.username}</strong>
              </p>
              {resultCreds.password && (
                <p>
                  Password Baru:{" "}
                  <strong className="font-mono-code">{resultCreds.password}</strong>
                </p>
              )}
              <p className="pt-1 text-[11px] opacity-90">
                Catat atau salin kredensial di atas sekarang karena password tidak disimpan dalam bentuk teks biasa di server.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--md-primary)] px-4 text-xs font-semibold text-[var(--md-on-primary)]"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Tersalin" : "Salin Info Login"}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-4 text-xs font-semibold"
              >
                Tutup
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[var(--md-on-surface-variant)]">
                Username Guru (boleh spasi, tanpa @)
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="jh-input text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[var(--md-on-surface-variant)]">
                Reset Kata Sandi Baru (opsional, min. 6 karakter)
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Kosongkan jika tidak ingin reset password"
                  className="jh-input pr-10 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Tampilkan sandi"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--md-on-surface-variant)]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-[var(--md-on-surface-variant)]">
                Demi keamanan, kata sandi lama ter-hash di Supabase Auth sehingga tidak dapat ditampilkan. Reset di sini jika guru lupa sandi.
              </p>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-[var(--jh-danger-line)] bg-[var(--jh-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--jh-danger-fg)]">
                {errorMsg}
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] w-full rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-4 text-xs font-semibold sm:w-auto"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[40px] w-full rounded-full bg-[var(--md-primary)] px-5 text-xs font-semibold text-[var(--md-on-primary)] transition hover:opacity-90 disabled:opacity-50 sm:w-auto"
              >
                {submitting ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
