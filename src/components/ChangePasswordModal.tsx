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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--coui-scrim)] p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pw-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-[24px] border border-[var(--coui-glass-border)] bg-[var(--md-surface-container)] p-5 text-[var(--md-on-surface)] shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[var(--md-primary)]" />
            <h2 id="pw-modal-title" className="text-[20px] font-bold leading-tight tracking-[-0.02em]">
              Ubah Kata Sandi
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full hover:bg-[var(--md-surface)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="old-pw" className="mb-1.5 block text-[11px] font-semibold tracking-wide">
              Kata Sandi Saat Ini
            </label>
            <input
              id="old-pw"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Masukkan kata sandi saat ini"
              className="jh-input text-[13px]"
            />
          </div>
          <div>
            <label htmlFor="new-pw" className="mb-1.5 block text-[11px] font-semibold tracking-wide">
              Kata Sandi Baru (Minimal 6 Karakter)
            </label>
            <input
              id="new-pw"
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="jh-input text-[13px]"
            />
          </div>
          <div>
            <label htmlFor="confirm-pw" className="mb-1.5 block text-[11px] font-semibold tracking-wide">
              Ulangi Kata Sandi Baru
            </label>
            <input
              id="confirm-pw"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="jh-input text-[13px]"
            />
          </div>
          {errorMsg && (
            <div className="rounded-xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] px-3 py-2 text-xs font-medium">
              {errorMsg}
            </div>
          )}
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="jh-btn jh-btn-ghost w-full text-xs sm:w-auto"
            >
              Nanti Saja
            </button>
            <button
              type="submit"
              disabled={loading}
              className="jh-btn jh-btn-primary w-full text-xs sm:w-auto"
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
