import { CheckCircle2, Download, ShieldCheck, Smartphone } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import { getLatestAppRelease } from "@/lib/app-release";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Unduh Jejak Absen | Aplikasi Android",
  description:
    "Halaman unduhan resmi aplikasi Android Jejak Absen untuk Guru dan Wali Murid.",
};

export default async function DownloadPage() {
  const release = await getLatestAppRelease();
  const qrDataUrl = await QRCode.toDataURL(release.pageUrl, {
    width: 240,
    margin: 1,
    color: { dark: "#111827", light: "#FFFFFF" },
  });

  return (
    <div className="min-h-screen bg-[var(--md-surface)] text-[var(--md-on-surface)] px-4 py-8 sm:py-12">
      <main className="mx-auto w-full max-w-2xl space-y-4">
        <section className="rounded-[24px] border border-[var(--coui-glass-border)] bg-[var(--md-surface-container)] p-6 sm:p-8 space-y-6 shadow-[var(--coui-card-shadow)]">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <Image
              src="/app-icon.png"
              alt={`Ikon ${release.name}`}
              width={64}
              height={64}
              priority
              className="h-16 w-16 rounded-2xl border border-[var(--md-outline-variant)] object-cover shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-md bg-[var(--md-primary-container)] px-2.5 py-1 text-[11px] font-semibold text-[var(--md-on-primary-container)]">
                <Smartphone className="h-3.5 w-3.5" />
                <span>Rilis Resmi Android</span>
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight">
                {release.name}
              </h1>
              <p className="text-xs sm:text-sm text-[var(--md-on-surface-variant)]">
                Versi {release.version} (build {release.versionCode}) ·{" "}
                {release.releaseDate} · {release.sizeLabel} ·{" "}
                {release.minAndroid}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <a
              href={release.downloadUrl}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-[var(--md-primary)] px-5 text-sm font-bold text-[var(--md-on-primary)] transition hover:opacity-95"
            >
              <Download className="h-4 w-4" />
              <span>Unduh {release.fileName}</span>
            </a>
            <a
              href={release.releasesUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-[var(--md-outline-variant)] px-5 text-xs font-semibold text-[var(--md-on-surface)] transition hover:bg-[var(--md-surface)]"
            >
              Lihat Halaman Rilis
            </a>
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-4">
            <div className="space-y-1.5">
              <h2 className="text-sm font-bold">Pindai QR untuk Unduh di HP</h2>
              <p className="text-xs text-[var(--md-on-surface-variant)] leading-relaxed">
                Cocok ditempel pada surat edaran sekolah atau papan pengumuman agar wali murid dan guru langsung membuka halaman resmi ini.
              </p>
              <p className="break-all font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                {release.pageUrl}
              </p>
            </div>
            <Image
              src={qrDataUrl}
              alt="QR Code halaman unduhan Jejak Absen"
              width={120}
              height={120}
              unoptimized
              className="h-[120px] w-[120px] rounded-xl border border-[var(--md-outline-variant)] bg-white p-1.5 shrink-0"
            />
          </div>
        </section>

        <section className="rounded-[24px] border border-[var(--coui-glass-border)] bg-[var(--md-surface-container)] p-6 space-y-3 shadow-[var(--coui-card-shadow)]">
          <h2 className="text-base font-bold">Yang Baru di v{release.version}</h2>
          <ul className="space-y-2">
            {release.changelog.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 text-sm text-[var(--md-on-surface-variant)] leading-relaxed"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--md-primary)]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-[24px] border border-[var(--coui-glass-border)] bg-[var(--md-surface-container)] p-6 space-y-4 shadow-[var(--coui-card-shadow)]">
          <h2 className="text-base font-bold">Cara Pasang di Ponsel Android</h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-[var(--md-on-surface-variant)] leading-relaxed">
            <li>
              Tekan tombol <strong>Unduh {release.fileName}</strong> di atas lalu tunggu file selesai diunduh.
            </li>
            <li>
              Buka file APK tersebut. Jika diminta pertama kali, izinkan pemasangan dari sumber browser Anda (<em>Install unknown apps</em>).
            </li>
            <li>
              Tekan <strong>Pasang</strong> (atau <strong>Update</strong> jika versi sebelumnya sudah terpasang), lalu masuk sebagai <strong>Guru</strong> atau <strong>Wali Murid</strong>.
            </li>
          </ol>

          <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--md-on-surface)]">
              <ShieldCheck className="h-4 w-4 text-[var(--md-primary)]" />
              <span>Verifikasi File (SHA-256)</span>
            </div>
            {release.sha256 ? (
              <p className="break-all font-mono text-[11px] text-[var(--md-on-surface-variant)]">
                {release.sha256}
              </p>
            ) : null}
            <p className="text-[11px] text-[var(--md-on-surface-variant)]">
              APK ditandatangani dengan release keystore resmi Jejak Absen. Pastikan mengunduh hanya dari tautan resmi sekolah ini.
            </p>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--md-on-surface-variant)]">
          <span>Jejak Absen · Portal Distribusi Resmi</span>
          <Link href="/login" className="font-semibold text-[var(--md-primary)] hover:underline">
            Masuk Admin Website
          </Link>
        </footer>
      </main>
    </div>
  );
}
