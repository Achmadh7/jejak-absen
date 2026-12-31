"use client";

import {
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  Smartphone,
  User,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { AdminLoginCardFan3D } from "@/components/AdminLoginCardFan3D";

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

  const accentWord = isAndroidApp ? "scan kartu." : "dipercaya.";

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-[var(--md-surface)] p-3 text-[var(--md-on-surface)] sm:p-6"
      style={{
        backgroundImage: "radial-gradient(var(--coui-dot-grid) 1px, transparent 1px)",
        backgroundSize: "22px 22px",
      }}
    >
      <main className="grid w-full max-w-[1180px] overflow-hidden rounded-[24px] border border-[var(--coui-glass-border)] bg-[var(--md-surface-container)] shadow-[0_20px_48px_-22px_rgba(165,27,20,0.22),0_2px_6px_rgba(17,24,39,0.04)] lg:grid-cols-[1.06fr_1fr]">
        <section className="relative flex flex-col justify-between gap-6 overflow-hidden bg-[#D4281F] px-6 py-7 text-white sm:px-11 sm:py-10 lg:px-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "radial-gradient(rgba(255,255,255,0.16) 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          />

          <div className="relative flex items-center gap-3">
            <Image
              src="/school-logo.png"
              alt="Logo SDS KUSUMA BANGSA II"
              width={48}
              height={48}
              priority
              className="h-10 w-10 shrink-0 object-contain drop-shadow-sm sm:h-12 sm:w-12"
            />
            <div>
              <strong className="block text-base font-semibold leading-tight tracking-tight text-white sm:text-lg">
                Jejak Absen
              </strong>
              <small className="mt-0.5 block text-xs font-medium text-white/90">
                SDS KUSUMA BANGSA II
              </small>
            </div>
          </div>

          <div className="relative space-y-2">
            <h1 className="text-2xl font-semibold leading-tight tracking-tight text-white sm:text-4xl">
              {isAndroidApp ? (
                <>
                  Absensi kelas, cukup dengan{" "}
                  <em className="not-italic text-[#FECACA]">{accentWord}</em>
                </>
              ) : (
                <>
                  Kehadiran tertib, data yang{" "}
                  <em className="not-italic text-[#FECACA]">{accentWord}</em>
                </>
              )}
            </h1>

            <p className="max-w-[40ch] text-sm leading-relaxed text-white/85">
              {isAndroidApp
                ? "Scan kartu siswa, catat siswa tidak masuk, dan pantau kehadiran kelas Anda langsung dari ponsel."
                : "Satu tempat untuk memantau presensi seluruh rombel, aktivitas guru, dan laporan bulanan sekolah."}
            </p>
          </div>

          <AdminLoginCardFan3D />
        </section>

        <section className="flex flex-col justify-center px-6 py-9 sm:px-12 lg:px-14 lg:py-12">
          <div className="mx-auto w-full max-w-[430px]">
            <span className="jh-eyebrow">
              {isAndroidApp ? "Aplikasi Guru" : "Portal Admin"}
            </span>
            <h2 className="mt-2.5 text-[26px] font-bold leading-tight tracking-[-0.02em] text-[var(--jh-ink)]">
              {isAndroidApp ? "Masuk sebagai guru" : "Masuk ke akun Anda"}
            </h2>
            <p className="mt-1.5 text-[12.5px] text-[var(--jh-muted)]">
              {isAndroidApp
                ? "Gunakan username guru dan kata sandi pribadi dari admin sekolah."
                : "Gunakan username dan kata sandi administrator yang terdaftar."}
            </p>

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="teacher-username"
                  className="mb-1.5 block text-[11px] font-semibold tracking-wide text-[var(--jh-ink-2)]"
                >
                  {isAndroidApp ? "Username Guru" : "Username Admin"}
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--jh-muted-2)]" />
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
                    className="jh-input pl-10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="teacher-password"
                  className="mb-1.5 block text-[11px] font-semibold tracking-wide text-[var(--jh-ink-2)]"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--jh-muted-2)]" />
                  <input
                    id="teacher-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi..."
                    className="jh-input pl-10 pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword
                        ? "Sembunyikan kata sandi"
                        : "Tampilkan kata sandi"
                    }
                    className="absolute right-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-lg text-[var(--jh-muted-2)] hover:bg-[var(--jh-canvas)]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {loginError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[var(--jh-danger-line)] bg-[var(--jh-danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--jh-danger-fg)]"
                >
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="jh-btn jh-btn-primary min-h-[46px] w-full text-[13.5px]"
              >
                {submitting
                  ? "Memverifikasi Akun..."
                  : isAndroidApp
                    ? "Masuk ke Aplikasi Guru"
                    : "Masuk ke Portal Admin"}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--jh-muted-2)]">
              <span className="h-px flex-1 bg-[var(--jh-line)]" />
              atau
              <span className="h-px flex-1 bg-[var(--jh-line)]" />
            </div>

            <div className="flex items-start gap-2.5 rounded-[14px] border border-[var(--jh-line)] bg-[#F5F6F8] px-3 py-3 text-[11.5px] leading-relaxed text-[var(--jh-muted)]">
              {isAndroidApp ? (
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--jh-brand)]" />
              ) : (
                <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[var(--jh-brand)]" />
              )}
              <div>
                {isAndroidApp ? (
                  <>
                    Setelah masuk, segera ganti kata sandi awal melalui menu{" "}
                    <strong className="font-semibold text-[var(--jh-ink)]">
                      Setelan
                    </strong>{" "}
                    agar akun pribadi Anda tetap aman.
                  </>
                ) : (
                  <>
                    Guru? Gunakan aplikasi Android{" "}
                    <strong className="font-semibold text-[var(--jh-ink)]">
                      Jejak Absen
                    </strong>{" "}
                    untuk memindai kartu siswa. Akun guru tidak dapat masuk ke
                    portal ini.
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
