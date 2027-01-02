import { CheckCircle2, Download, ShieldCheck } from "lucide-react";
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
    <div className="min-h-screen bg-[var(--md-surface)] px-4 py-8 text-[var(--md-on-surface)] sm:py-12">
      <main className="mx-auto w-full max-w-2xl space-y-4">
        <article className="overflow-hidden rounded-[20px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] shadow-[var(--coui-card-shadow)]">
          <section className="space-y-5 p-6 sm:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <Image
                src="/app-icon.png"
                alt={`Ikon ${release.name}`}
                width={60}
                height={60}
                priority
                className="h-[60px] w-[60px] shrink-0 rounded-[14px] border border-[var(--md-outline-variant)] object-cover"
              />
              <div className="min-w-0 space-y-1">
                <h1 className="text-2xl font-bold tracking-tight">
                  {release.name}
                </h1>
                <p className="text-xs text-[var(--md-on-surface-variant)] sm:text-sm">
                  Rilis resmi Android · Versi {release.version} (build{" "}
                  {release.versionCode}) · {release.releaseDate} ·{" "}
                  {release.sizeLabel} · {release.minAndroid}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <a
                href={release.downloadUrl}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-[12px] bg-[var(--md-primary)] px-5 text-sm font-semibold text-[var(--md-on-primary)] transition hover:bg-[#BE231B]"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Unduh {release.fileName}</span>
              </a>
              <a
                href={release.releasesUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center justify-center rounded-[12px] border border-[var(--md-outline-variant)] px-5 text-sm font-semibold text-[var(--md-on-surface)] transition hover:bg-[var(--md-surface)]"
              >
                Halaman rilis
              </a>
            </div>
          </section>

          <section className="grid gap-4 border-t border-[#EEF1F6] p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:px-8">
            <div className="space-y-1.5">
              <h2 className="text-sm font-bold">Pindai QR untuk unduh di HP</h2>
              <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                Cocok ditempel pada surat edaran sekolah atau papan pengumuman agar wali murid dan guru langsung membuka halaman resmi ini.
              </p>
              <p className="break-all font-mono-code text-[11.5px] text-[var(--md-on-surface-variant)]">
                {release.pageUrl}
              </p>
            </div>
            <Image
              src={qrDataUrl}
              alt="QR Code halaman unduhan Jejak Absen"
              width={112}
              height={112}
              unoptimized
              className="h-[112px] w-[112px] shrink-0 rounded-[12px] border border-[var(--md-outline-variant)] bg-white p-1.5"
            />
          </section>

          <section className="space-y-3 border-t border-[#EEF1F6] p-6 sm:px-8">
            <h2 className="text-base font-bold">Yang baru di v{release.version}</h2>
            <ul className="space-y-2">
              {release.changelog.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-[var(--md-on-surface-variant)]"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--md-primary)]"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-4 border-t border-[#EEF1F6] p-6 sm:px-8">
            <h2 className="text-base font-bold">Cara pasang di ponsel Android</h2>
            <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[var(--md-on-surface-variant)]">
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

            <div className="space-y-1 border-t border-[#EEF1F6] pt-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--md-on-surface)]">
                <ShieldCheck
                  className="h-4 w-4 text-[var(--md-primary)]"
                  aria-hidden="true"
                />
                <span>Verifikasi file (SHA-256)</span>
              </div>
              {release.sha256 ? (
                <p className="break-all font-mono-code text-[11.5px] text-[var(--md-on-surface-variant)]">
                  {release.sha256}
                </p>
              ) : null}
              <p className="text-xs text-[var(--md-on-surface-variant)]">
                APK ditandatangani dengan release keystore resmi Jejak Absen. Pastikan mengunduh hanya dari tautan resmi sekolah ini.
              </p>
            </div>
          </section>
        </article>

        <footer className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--md-on-surface-variant)]">
          <span>Jejak Absen · Portal Distribusi Resmi</span>
          <Link
            href="/login"
            className="font-semibold text-[var(--md-on-primary-container)] hover:underline"
          >
            Masuk admin website
          </Link>
        </footer>
      </main>
    </div>
  );
}
