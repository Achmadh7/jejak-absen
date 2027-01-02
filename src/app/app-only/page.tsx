import { Download, ShieldCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export default function AppOnlyNoticePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--md-surface)] p-4 text-[var(--md-on-surface)]">
      <main className="w-full max-w-md space-y-5 rounded-[20px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] p-6 shadow-[var(--coui-card-shadow)] sm:p-7">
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
              SDS Kusuma Bangsa II
            </p>
          </div>
        </div>
        <div className="space-y-2.5">
          <h1 className="text-xl font-bold leading-snug tracking-tight">
            Halaman guru hanya tersedia di aplikasi Android
          </h1>
          <p className="text-sm leading-relaxed text-[var(--md-on-surface-variant)]">
            Website browser ini dikhususkan untuk <strong>Admin Sekolah</strong>. Guru (Wali Kelas maupun Guru Bidang) menggunakan aplikasi Android <strong>Jejak Absen</strong> untuk scan barcode, input manual, dan ekspor Excel kelas.
          </p>
        </div>
        <div className="space-y-2.5">
          <Link
            href="/download"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[12px] bg-[var(--md-primary)] text-sm font-semibold text-[var(--md-on-primary)] transition hover:bg-[#BE231B]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Unduh aplikasi Android
          </Link>
          <Link
            href="/login"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[12px] border border-[var(--md-outline-variant)] text-sm font-semibold text-[var(--md-on-surface)] transition hover:bg-[var(--md-surface)]"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Masuk admin website
          </Link>
        </div>
      </main>
    </div>
  );
}
