"use client";

import {
  Check,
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

  const accentWord = isAndroidApp ? "scan kartu." : "dipercaya.";

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-[#EFECE2] p-3 text-[var(--jh-ink)] sm:p-6"
      style={{
        backgroundImage: "radial-gradient(#D6D0C1 1px, transparent 1px)",
        backgroundSize: "22px 22px",
      }}
    >
      <main className="grid w-full max-w-[1180px] overflow-hidden rounded-2xl border border-[var(--jh-line-strong)] bg-white shadow-[0_18px_50px_-18px_rgba(11,32,39,0.25),0_2px_6px_rgba(11,32,39,0.05)] lg:grid-cols-[1.02fr_1fr]">
        {/* Brand panel */}
        <section className="relative flex flex-col overflow-hidden bg-[#0C2328] px-6 py-7 text-[#E6EFEE] sm:px-11 sm:py-11 lg:px-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)",
              backgroundSize: "44px 44px",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-48 -right-40 h-[420px] w-[420px] rounded-full"
            style={{
              background:
                "radial-gradient(circle, rgba(13,110,110,0.55), transparent 68%)",
            }}
          />

          <div className="relative flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-[10px] border border-white/15 bg-[#0D6E6E]/60 text-[#BFE6E1]">
              <QrCode className="h-5 w-5" />
            </span>
            <div>
              <strong className="jh-serif block text-[19px] leading-tight text-white">
                Jejak Absen
              </strong>
              <small className="mt-0.5 block text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[#7E9C99]">
                {isAndroidApp ? "Aplikasi Guru" : "Portal Admin"}
              </small>
            </div>
          </div>

          <h1 className="jh-serif relative mt-auto pt-10 text-[32px] font-medium leading-[1.14] tracking-[-0.015em] text-[#F6F9F8] sm:pt-14 sm:text-[42px]">
            {isAndroidApp ? (
              <>
                Absensi kelas, cukup dengan{" "}
                <em className="not-italic text-[#8FE0D6]">{accentWord}</em>
              </>
            ) : (
              <>
                Kehadiran tertib, data yang{" "}
                <em className="not-italic text-[#8FE0D6]">{accentWord}</em>
              </>
            )}
          </h1>

          <p className="relative mt-4 max-w-[42ch] text-[13.5px] leading-relaxed text-[#A9C0BD]">
            {isAndroidApp
              ? "Scan kartu siswa, catat siswa tidak masuk, dan pantau kehadiran kelas Anda langsung dari ponsel."
              : "Satu tempat untuk memantau presensi seluruh rombel, aktivitas guru, dan laporan bulanan sekolah."}
          </p>

          <ul className="relative mt-7 hidden flex-col gap-2.5 sm:flex">
            {(isAndroidApp
              ? [
                  "Scan QR Code / Code 128 kartu siswa langsung dari kamera.",
                  "Catat Sakit, Izin, atau Alpa lewat input manual.",
                  "Kirim kabar kehadiran ke WhatsApp orang tua siswa.",
                ]
              : [
                  "Rekap otomatis dari scan barcode dan input manual guru.",
                  "Data terisolasi per guru dengan kontrol akses berlapis.",
                  "Ekspor Excel dan PDF siap diserahkan ke dinas pendidikan.",
                ]
            ).map((point) => (
              <li
                key={point}
                className="flex items-start gap-2.5 text-[12.5px] leading-snug text-[#CBDCDA]"
              >
                <span className="mt-px grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-[#8FE0D6]/15 text-[#8FE0D6]">
                  <Check className="h-3 w-3" strokeWidth={2.6} />
                </span>
                <span>{point}</span>
              </li>
            ))}
          </ul>

          <div className="relative mt-auto flex flex-wrap justify-between gap-3 pt-8 text-[10.5px] uppercase tracking-[0.06em] text-[#708B88]">
            <span>
              {isAndroidApp ? "Aplikasi Guru Android" : "Portal Admin Sekolah"}
            </span>
            <span>Jejak Absen</span>
          </div>
        </section>

        {/* Form panel */}
        <section className="flex flex-col justify-center px-6 py-9 sm:px-12 lg:px-14 lg:py-12">
          <div className="mx-auto w-full max-w-[430px]">
            <span className="jh-eyebrow">
              {isAndroidApp ? "Aplikasi Guru" : "Portal Admin"}
            </span>
            <h2 className="jh-serif mt-2.5 text-[27px] leading-tight text-[var(--jh-ink)]">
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
                  className="rounded-[10px] border border-[#EBC7CC] bg-[#F7E3E5] px-3.5 py-2.5 text-xs font-medium text-[#8E2A3A]"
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

            <div className="flex items-start gap-2.5 rounded-[10px] border border-[var(--jh-line)] bg-[#FBF9F3] px-3 py-3 text-[11.5px] leading-relaxed text-[var(--jh-muted)]">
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

            <p className="mt-4 text-center text-[10.5px] leading-relaxed text-[var(--jh-muted-2)]">
              Dengan masuk, Anda menyetujui kebijakan penggunaan data sekolah.
              <br />
              Butuh bantuan akun? Hubungi operator/admin sekolah Anda.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
