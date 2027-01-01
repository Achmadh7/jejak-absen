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
    <div className="flex min-h-screen items-center justify-center bg-[#F8F6F5] p-4 text-[#111827] sm:p-6">
      <main className="grid w-full max-w-[920px] gap-4 md:grid-cols-[0.94fr_1.06fr] md:gap-6">
        <section className="flex flex-col items-center justify-center rounded-[24px] border border-[#EAE5E3] bg-white px-8 py-10 text-center sm:px-10 sm:py-12">
          <div className="flex h-[136px] w-[136px] items-center justify-center rounded-full border border-[#F9CFCB] bg-white p-2.5">
            <div className="flex h-full w-full items-center justify-center rounded-full border border-[#FDECEA] bg-white p-1.5">
              <Image
                src="/school-logo.png"
                alt="Logo SDS KUSUMA BANGSA II"
                width={96}
                height={96}
                priority
                className="h-24 w-24 object-contain"
              />
            </div>
          </div>

          <h1 className="mt-5 text-3xl font-semibold tracking-tight text-[#111827] [text-wrap:balance]">
            Jejak Absen
          </h1>
          <p className="mt-1.5 text-sm font-medium text-[#475569] [text-wrap:pretty]">
            SDS Kusuma Bangsa II Tangerang
          </p>
          <p className="mt-4 max-w-[28ch] text-sm leading-relaxed text-[#475569] [text-wrap:pretty]">
            {isAndroidApp
              ? "Scan kartu siswa dan kelola kehadiran kelas langsung dari ponsel."
              : "Ringkasan hadir, kelola kelas, dan ekspor laporan bulanan."}
          </p>
        </section>

        <section className="flex flex-col justify-center rounded-[24px] border border-[#EAE5E3] bg-white px-6 py-8 sm:px-10 sm:py-12">
          <div className="mx-auto w-full max-w-[380px]">
            <h2 className="text-2xl font-semibold tracking-tight text-[#111827] [text-wrap:balance]">
              {isAndroidApp ? "Masuk guru" : "Masuk admin"}
            </h2>
            <p className="mt-1.5 text-sm text-[#475569] [text-wrap:pretty]">
              {isAndroidApp
                ? "Gunakan username dan kata sandi guru Anda."
                : "Gunakan kredensial administrator Anda."}
            </p>

            <form onSubmit={handleLogin} className="mt-6 space-y-5" noValidate>
              <div className="overflow-hidden rounded-[16px] border border-[#EAE5E3] bg-[#F8F6F5] divide-y divide-[#EFEAE8]">
                <div className="flex min-h-[76px] flex-col justify-center rounded-t-[15px] px-4 py-2 transition-colors duration-200 has-[input:focus]:bg-white has-[input:focus]:ring-2 has-[input:focus]:ring-inset has-[input:focus]:ring-[#D4281F]">
                  <label
                    htmlFor="login-username"
                    className="block cursor-text pt-1 text-xs font-semibold text-[#475569]"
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
                    className="min-h-[44px] w-full bg-transparent text-sm font-normal text-[#111827] placeholder:font-normal placeholder:text-[#526071] focus:outline-none focus-visible:outline-none"
                  />
                </div>

                <div className="flex min-h-[76px] items-center justify-between gap-2 rounded-b-[15px] px-4 py-2 transition-colors duration-200 has-[input:focus]:bg-white has-[input:focus]:ring-2 has-[input:focus]:ring-inset has-[input:focus]:ring-[#D4281F]">
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor="login-password"
                      className="block cursor-text pt-1 text-xs font-semibold text-[#475569]"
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
                      className="min-h-[44px] w-full bg-transparent text-sm font-normal text-[#111827] placeholder:font-normal placeholder:text-[#526071] focus:outline-none focus-visible:outline-none"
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
                    className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-[#475569] transition-colors duration-200 hover:bg-[#EFEAE8] hover:text-[#111827] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#D4281F]"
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
                  className="rounded-xl border border-[#EBC7CC] bg-[#FEE2E2] px-4 py-3 text-xs font-medium text-[#991B1B]"
                >
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-full bg-[#D4281F] px-4 py-3 text-sm font-semibold text-white transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#BE231B] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4281F]"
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
