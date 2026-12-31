import { Download, ShieldCheck, Smartphone } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export default function AppOnlyNoticePage() {
  return (
    <div className="min-h-screen bg-[var(--md-surface)] text-[var(--md-on-surface)] flex items-center justify-center p-4">
      <main className="max-w-md w-full rounded-[24px] bg-[var(--md-surface-container)] border border-[var(--coui-glass-border)] p-6 space-y-4 shadow-[var(--coui-card-shadow)]">
        <div className="flex items-center gap-3">
          <Image
            src="/school-logo.png"
            alt="Logo SDS KUSUMA BANGSA II"
            width={44}
            height={44}
            className="h-11 w-11 shrink-0 object-contain"
          />
          <div>
            <p className="text-sm font-bold leading-tight">Jejak Absen</p>
            <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
              SDS KUSUMA BANGSA II
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 rounded-md bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] px-3 py-1.5 text-xs font-semibold">
          <Smartphone className="w-4 h-4" />
          <span>Aplikasi Android Jejak Absen</span>
        </div>
        <h1 className="text-xl font-bold tracking-tight">
          Halaman Guru Hanya Tersedia di Aplikasi Android
        </h1>
        <p className="text-sm text-[var(--md-on-surface-variant)] leading-relaxed">
          Website browser ini dikhususkan untuk <strong>Admin Sekolah</strong>. Untuk guru (Wali Kelas maupun Guru Bidang), silakan buka aplikasi Android <strong>Jejak Absen</strong> di ponsel Anda untuk melakukan scan barcode, input manual, dan ekspor Excel kelas.
        </p>
        <div className="space-y-2.5">
          <Link
            href="/download"
            className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-sm font-semibold"
          >
            <Download className="w-4 h-4" />
            Unduh Aplikasi Android
          </Link>
          <Link
            href="/login"
            className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 rounded-full border border-[var(--md-outline-variant)] text-[var(--md-on-surface)] text-sm font-semibold"
          >
            <ShieldCheck className="w-4 h-4" />
            Masuk Sebagai Admin Website
          </Link>
        </div>
      </main>
    </div>
  );
}
