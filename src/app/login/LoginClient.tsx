"use client";

import { Eye, EyeOff } from "lucide-react";
import Image from "next/image";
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
    <div className="flex min-h-screen items-center justify-center bg-[var(--md-surface)] p-4 text-[var(--md-on-surface)] sm:p-6">
      <main className="grid w-full max-w-[860px] overflow-hidden rounded-[20px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] shadow-[var(--coui-card-shadow)] md:grid-cols-[0.88fr_1.12fr]">
        <section className="flex flex-col items-center justify-center border-b border-[#EEF1F6] bg-[#FAFBFD] px-8 py-10 text-center md:border-b-0 md:border-r sm:px-10 sm:py-12">
          <Image
            src="/school-logo.png"
            alt="Logo SDS KUSUMA BANGSA II"
            width={96}
            height={96}
            priority
            className="h-24 w-24 object-contain"
          />

          <h1 className="mt-5 text-3xl font-bold tracking-tight text-[var(--md-on-surface)] [text-wrap:balance]">
            Jejak Absen
          </h1>
          <p className="mt-1.5 text-sm font-medium text-[var(--md-secondary)] [text-wrap:pretty]">
            SDS Kusuma Bangsa II Tangerang
          </p>
          <p className="mt-4 max-w-[26ch] text-sm leading-relaxed text-[var(--md-on-surface-variant)] [text-wrap:pretty]">
            {isAndroidApp
              ? "Scan kartu siswa dan kelola kehadiran kelas langsung dari ponsel."
              : "Ringkasan hadir, kelola kelas, dan ekspor laporan bulanan."}
          </p>
        </section>

        <section className="flex flex-col justify-center px-6 py-8 sm:px-10 sm:py-12">
          <div className="mx-auto w-full max-w-[360px]">
            <h2 className="text-2xl font-bold tracking-tight text-[var(--md-on-surface)] [text-wrap:balance]">
              {isAndroidApp ? "Masuk guru" : "Masuk admin"}
            </h2>
            <p className="mt-1.5 text-sm text-[var(--md-on-surface-variant)] [text-wrap:pretty]">
              {isAndroidApp
                ? "Gunakan username dan kata sandi guru Anda."
                : "Gunakan kredensial administrator Anda."}
            </p>

            <form onSubmit={handleLogin} className="mt-6 space-y-4" noValidate>
              <div className="divide-y divide-[#EEF1F6] overflow-hidden rounded-[12px] border border-[var(--md-outline-variant)] bg-[var(--md-surface)]">
                <div className="flex min-h-[72px] flex-col justify-center rounded-t-[11px] px-4 py-1.5 transition-colors duration-200 has-[input:focus]:bg-white has-[input:focus]:ring-2 has-[input:focus]:ring-inset has-[input:focus]:ring-[var(--md-primary)]">
                  <label
                    htmlFor="login-username"
                    className="block cursor-text pt-1 text-xs font-semibold text-[var(--md-secondary)]"
                  >
                    {isAndroidApp ? "Username guru" : "Username admin"}
                  </label>
                  <input
                    id="login-username"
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
                        ? "Masukkan username guru"
                        : "Masukkan username admin"
                    }
                    className="min-h-[44px] w-full bg-transparent text-sm font-normal text-[var(--md-on-surface)] placeholder:font-normal placeholder:text-[var(--md-on-surface-variant)] focus:outline-none focus-visible:outline-none"
                  />
                </div>

                <div className="flex min-h-[72px] items-center justify-between gap-2 rounded-b-[11px] px-4 py-1.5 transition-colors duration-200 has-[input:focus]:bg-white has-[input:focus]:ring-2 has-[input:focus]:ring-inset has-[input:focus]:ring-[var(--md-primary)]">
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor="login-password"
                      className="block cursor-text pt-1 text-xs font-semibold text-[var(--md-secondary)]"
                    >
                      Kata sandi
                    </label>
                    <input
                      id="login-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="min-h-[44px] w-full bg-transparent text-sm font-normal text-[var(--md-on-surface)] placeholder:font-normal placeholder:text-[var(--md-on-surface-variant)] focus:outline-none focus-visible:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword
                        ? "Sembunyikan kata sandi"
                        : "Tampilkan kata sandi"
                    }
                    className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-[10px] text-[var(--md-secondary)] transition-colors duration-200 hover:bg-[#EEF1F6] hover:text-[var(--md-on-surface)] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--md-primary)]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
                    ) : (
                      <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {loginError && (
                <div
                  role="alert"
                  className="rounded-[10px] border border-[var(--jh-danger-line)] bg-[var(--md-error-container)] px-4 py-3 text-xs font-medium text-[var(--md-on-error-container)]"
                >
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-[var(--md-primary)] px-4 py-3 text-sm font-semibold text-white transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#BE231B] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--md-primary)]"
              >
                {submitting
                  ? "Memverifikasi akun..."
                  : isAndroidApp
                    ? "Masuk ke aplikasi guru"
                    : "Masuk ke portal admin"}
              </button>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}
