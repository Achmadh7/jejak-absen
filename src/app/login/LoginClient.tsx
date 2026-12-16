"use client";

import {
  Eye,
  EyeOff,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  User,
} from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useState } from "react";

export function LoginClient({ isAndroidApp }: { isAndroidApp: boolean }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setLoginError("Masukkan username dan kata sandi Anda.");
      return;
    }

    setSubmitting(true);
    setLoginError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: trimmedUser,
          password,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        accountType?: "ADMIN" | "TEACHER";
      };
      if (!res.ok) {
        setLoginError(json.error ?? "Username atau kata sandi salah.");
        setSubmitting(false);
        return;
      }
      router.replace(json.accountType === "ADMIN" ? "/admin" : "/dashboard");
    } catch {
      setLoginError("Koneksi gagal saat mencoba masuk.");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--md-surface)] text-[var(--md-on-surface)] flex items-center justify-center p-4">
      <main className="w-full max-w-4xl grid md:grid-cols-12 gap-5 items-center">
        <section className="md:col-span-5 rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-6 space-y-4">
          <div className="inline-flex items-center gap-2 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] px-3.5 py-2 text-xs font-bold">
            {isAndroidApp ? (
              <QrCode className="w-4 h-4" />
            ) : (
              <ShieldCheck className="w-4 h-4" />
            )}
            <span>
              {isAndroidApp
                ? "Jejak Hadir | Aplikasi Guru"
                : "Jejak Hadir | Website Admin"}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight leading-snug">
            {isAndroidApp
              ? "Masuk Aplikasi Absensi Guru"
              : "Portal Website Admin Sekolah"}
          </h1>
          <p className="text-sm text-[var(--md-on-surface-variant)] leading-relaxed">
            {isAndroidApp
              ? "Gunakan username dan kata sandi guru yang diberikan admin sekolah. Peran Wali Kelas atau Guru Bidang langsung aktif otomatis untuk scan barcode siswa."
              : "Website ini khusus digunakan oleh Administrator Sekolah untuk memantau kehadiran semua guru, mengelola data master siswa, dan mengunduh rekap Excel."}
          </p>
          <div className="rounded-2xl bg-[var(--md-surface)] border border-[var(--md-outline-variant)] p-4 space-y-2 text-xs">
            <div className="font-bold flex items-center gap-1.5 text-[var(--md-primary)]">
              {isAndroidApp ? (
                <ShieldCheck className="w-4 h-4" />
              ) : (
                <Smartphone className="w-4 h-4" />
              )}
              <span>
                {isAndroidApp
                  ? "Panduan Akun Guru"
                  : "Akses Guru via Aplikasi Android"}
              </span>
            </div>
            <p className="text-[var(--md-on-surface-variant)] leading-relaxed">
              {isAndroidApp ? (
                <>
                  Masukkan username guru dan kata sandi pribadi Anda yang telah didaftarkan oleh Admin Sekolah. Setelah masuk, segera ganti kata sandi awal di menu Setelan.
                </>
              ) : (
                <>
                  Untuk guru (Wali Kelas maupun Guru Bidang), login dan scan barcode hanya tersedia melalui aplikasi Android{" "}
                  <strong>Jejak Hadir</strong>. Website ini khusus untuk{" "}
                  <strong>Admin Sekolah</strong>.
                </>
              )}
            </p>
          </div>
        </section>

        <section className="md:col-span-7 rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] p-6 sm:p-7">
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <h2 className="text-lg font-bold tracking-tight">
                {isAndroidApp ? "Login Guru" : "Login Administrator"}
              </h2>
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                {isAndroidApp
                  ? "Masukkan kredensial guru untuk membuka sesi scan kelas Anda."
                  : "Masukkan kredensial admin untuk membuka dashboard pemantauan sekolah."}
              </p>
            </div>

            <div>
              <label
                htmlFor="teacher-username"
                className="block text-xs font-bold mb-1.5"
              >
                {isAndroidApp ? "Username Guru" : "Username Admin"}
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--md-on-surface-variant)]" />
                <input
                  id="teacher-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={
                    isAndroidApp
                      ? "Masukkan username guru..."
                      : "Masukkan username admin..."
                  }
                  className="w-full min-h-[48px] rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface)] pl-10 pr-3.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="teacher-password"
                className="block text-xs font-bold mb-1.5"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--md-on-surface-variant)]" />
                <input
                  id="teacher-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi..."
                  className="w-full min-h-[48px] rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface)] pl-10 pr-12 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                  className="min-h-[44px] min-w-[44px] absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center rounded-lg text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container)]"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {loginError && (
              <div
                role="alert"
                className="rounded-xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] px-3.5 py-2.5 text-xs font-medium"
              >
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-2xl bg-[var(--md-primary)] text-[var(--md-on-primary)] font-bold text-sm hover:opacity-95 disabled:opacity-50 transition-opacity"
            >
              {submitting
                ? "Memverifikasi Akun..."
                : isAndroidApp
                  ? "Masuk ke Aplikasi Guru"
                  : "Masuk ke Dashboard Admin"}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
