"use client";

import { KeyRound, X } from "lucide-react";
import React, { useEffect, useState } from "react";

function ChangePasswordInner({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 6) {
      setErrorMsg("Kata sandi baru minimal 6 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal mengubah kata sandi.");
        setLoading(false);
        return;
      }
      onSuccess();
      onClose();
    } catch {
      setErrorMsg("Gagal menghubungi server saat mengubah kata sandi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pw-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl bg-[var(--md-surface)] text-[var(--md-on-surface)] border border-[var(--md-outline-variant)] p-5 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[var(--md-primary)]" />
            <h2 id="pw-modal-title" className="text-base font-bold">
              Ubah Kata Sandi Guru
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full hover:bg-[var(--md-surface-container)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="old-pw" className="block text-xs font-semibold mb-1">
              Kata Sandi Saat Ini
            </label>
            <input
              id="old-pw"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Masukkan kata sandi saat ini"
              className="w-full min-h-[44px] rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] px-3.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="new-pw" className="block text-xs font-semibold mb-1">
              Kata Sandi Baru (Minimal 6 Karakter)
            </label>
            <input
              id="new-pw"
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] px-3.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="confirm-pw" className="block text-xs font-semibold mb-1">
              Ulangi Kata Sandi Baru
            </label>
            <input
              id="confirm-pw"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] px-3.5 text-sm"
            />
          </div>
          {errorMsg && (
            <div className="rounded-xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] px-3 py-2 text-xs font-medium">
              {errorMsg}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-[var(--md-outline-variant)] px-4 text-sm font-medium"
            >
              Nanti Saja
            </button>
            <button
              type="submit"
              disabled={loading}
              className="min-h-[44px] rounded-xl bg-[var(--md-primary)] text-[var(--md-on-primary)] px-4 text-sm font-semibold disabled:opacity-60"
            >
              {loading ? "Menyimpan..." : "Simpan Kata Sandi"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ChangePasswordModal({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  if (!open) return null;
  return <ChangePasswordInner onClose={onClose} onSuccess={onSuccess} />;
}
