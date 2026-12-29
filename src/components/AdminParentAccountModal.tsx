"use client";

import { Check, Copy, Eye, EyeOff, KeyRound, Trash2, X } from "lucide-react";
import React, { useEffect, useState } from "react";
import type { AdminParentListItem } from "@/lib/types";

interface AdminParentAccountModalProps {
  parent: AdminParentListItem;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function AdminParentAccountModal({
  parent,
  onClose,
  onSaved,
}: AdminParentAccountModalProps) {
  const [username, setUsername] = useState(parent.username);
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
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
    const isUsernameChanged = trimmedUser.toLowerCase() !== parent.username;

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
      const res = await fetch(`/api/admin/parents/${parent.user_id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: isUsernameChanged ? trimmedUser : undefined,
          newPassword: newPassword || undefined,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        parent?: { username?: string };
      };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal memperbarui akun Wali Murid.");
        return;
      }

      const finalUsername = json.parent?.username ?? trimmedUser.toLowerCase();
      setResultCreds({
        username: finalUsername,
        password: newPassword || null,
      });
      onSaved(
        newPassword
          ? `Akun wali ${parent.full_name} diperbarui (Username: ${finalUsername}, sandi baru telah di-reset).`
          : `Username wali ${parent.full_name} diperbarui menjadi "${finalUsername}".`
      );
    } catch {
      setErrorMsg("Koneksi ke server terputus.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/parents/${parent.user_id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal menghapus akun Wali Murid.");
        return;
      }
      onSaved(
        json.message ??
          `Akun wali ${parent.full_name} dihapus dan tautan NIS ${parent.student_nis} dibuka kembali.`
      );
      onClose();
    } catch {
      setErrorMsg("Koneksi ke server terputus.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleCopy() {
    if (!resultCreds) return;
    const text = resultCreds.password
      ? `Akun Wali Murid Jejak Absen\nNama: ${parent.full_name}\nSiswa: ${parent.student_name} (NIS ${parent.student_nis})\nUsername: ${resultCreds.username}\nPassword Baru: ${resultCreds.password}`
      : `Akun Wali Murid Jejak Absen\nNama: ${parent.full_name}\nUsername: ${resultCreds.username}`;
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
                Kelola Akun Wali Murid
              </h3>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                {parent.full_name} · Anak: {parent.student_name} ({parent.student_nis})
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
                Username:{" "}
                <strong className="font-mono-code">{resultCreds.username}</strong>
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
                Username Wali Murid (boleh spasi, tanpa @)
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
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-[var(--jh-danger-line)] bg-[var(--jh-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--jh-danger-fg)]">
                {errorMsg}
              </div>
            )}

            <div className="rounded-2xl border border-[var(--jh-danger-line)] bg-[var(--jh-danger-bg)] p-3 space-y-2">
              {!confirmDelete ? (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-[var(--jh-danger-fg)] leading-snug">
                    Hapus akun jika wali murid salah daftar atau ingin aktivasi ulang NIS.
                  </p>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--jh-danger-line)] bg-[var(--md-surface-container)] px-3 py-1.5 text-[11px] font-semibold text-[var(--jh-danger-fg)] hover:opacity-90"
                  >
                    <Trash2 className="h-3 w-3" />
                    Hapus
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-[var(--jh-danger-fg)]">
                    Yakin hapus akun {parent.full_name}? Tautan NIS {parent.student_nis} akan dibuka kembali.
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3 py-1 text-[11px] font-semibold"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={handleDelete}
                      className="rounded-full bg-[var(--md-error)] px-3 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                    >
                      {deleting ? "Menghapus..." : "Ya, Hapus Akun"}
                    </button>
                  </div>
                </div>
              )}
            </div>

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
