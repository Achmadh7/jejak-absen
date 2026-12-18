<div align="center">

# Jejak Hadir

**Sistem Absensi Siswa SD Berbasis Scan Barcode Statis dengan Pemisahan Kanal Website Admin & Aplikasi Android Guru**

[![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?style=flat-square&logo=nextdotjs)](package.json)
[![React](https://img.shields.io/badge/React-19.3-149ECA?style=flat-square&logo=react)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=flat-square&logo=typescript)](package.json)
[![Capacitor](https://img.shields.io/badge/Capacitor-Android_8%2B-119EFF?style=flat-square&logo=capacitor)](capacitor.config.ts)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-3ECF8E?style=flat-square&logo=supabase)](supabase/migrations)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=flat-square&logo=tailwindcss)](package.json)

[Dokumentasi Arsitektur](docs/ARSITEKTUR.md) · [Panduan Penggunaan](docs/PANDUAN_PENGGUNAAN.md) · [Indeks Docs](docs/README.md)

</div>

---

## Ringkasan Proyek

**Jejak Hadir** adalah sistem presensi siswa Sekolah Dasar (`Kelas 1`–`Kelas 6`) menggunakan kartu barcode statis (`QR Code` dan `Code 128`). Platform ini memisahkan operasional sekolah ke dalam dua saluran akses di atas satu backend terpusat dengan isolasi data kehadiran per guru dan sinkronisasi daftar siswa per kelas:

| Saluran | Pengguna | Fungsi Utama |
| :--- | :--- | :--- |
| **Website Portal Admin** | **Admin Sekolah / Kepala Sekolah** | Pemantauan seluruh guru, daftar kelas & siswa, grafik trafik kehadiran, master CSV siswa, penugasan guru, serta ekspor Excel & PDF. |
| **Aplikasi Android (`Jejak Hadir`)** | **Guru (`Wali Kelas`, `Guru Bidang`, `Wali + Bidang`)** | Scan barcode siswa harian, input manual tidak masuk, cetak kartu barcode, notifikasi WhatsApp orang tua, serta ekspor Excel kelas pribadi. |

---

## Fitur Utama

### Website Portal Admin
- **Overview & Grafik Trafik Kehadiran**: Ringkasan KPI sekolah, diagram batang bertumpuk harian + garis tren persentase hadir (`7`/`14`/`30` hari), serta rasio kehadiran per rombel.
- **Monitoring Guru**: Daftar seluruh guru dengan filter peran; memilih guru langsung menampilkan data hasil scan barcode maupun input manual dari aplikasi Android guru tersebut.
- **Direktori Kelas & Siswa**: Daftar seluruh kelas, guru pengampu, daftar nama siswa, NIS, barcode statis, dan kontak orang tua.
- **Master Sekolah & Ekspor Laporan**: Impor CSV siswa lintas kelas, penugasan guru otomatis, serta unduhan **Excel (`.xlsx`)** dan **PDF (`.pdf`)** baik tingkat sekolah maupun per guru.

### Aplikasi Android Guru (Android 8.0+)
- **Scan Barcode Kamera + Fallback NIS**: Pemindaian `QR Code` / `Code 128` cepat dengan pencegahan scan ganda.
- **Kategori & Pemisahan Data Peran**: Otomatis membedakan aturan **Wali Kelas** (batas jam tepat waktu), **Guru Bidang** (terpisah per kelas ajar), dan **Wali + Bidang** (data Wali Kelas dan Kelas Bidang tetap tercatat terpisah pada sesi masing-masing).
- **Input Manual Tidak Masuk**: Mencatat status `Sakit`, `Izin`, `Alpa`, atau koreksi `Hadir`/`Terlambat` beserta keterangan.
- **Kartu Barcode & Notifikasi WhatsApp**: Cetak grid kartu A4 / unduh PNG dan kirim kabar kehadiran siswa ke orang tua via tautan `wa.me` maupun gateway opsional.
- **Ringkasan AI MaikaVerse**: Ubah rekap bulanan menjadi naratif singkat berbahasa Indonesia (persentase hadir, kategori absensi, dan rekomendasi tindak lanjut) via endpoint OpenAI-compatible `maikaverse.cv/v1`.
- **Tema Material Design 3**: Pilihan palet warna adaptif (`Terang`, `Gelap`, `AMOLED`).

---

## Tech Stack

- **Frontend & API**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4
- **Database & Auth**: Supabase PostgreSQL dengan Row Level Security (RLS)
- **Mobile Android**: Capacitor 9 (`minSdkVersion` 26 / Android 8.0 Oreo ke atas)
- **Barcode & Laporan**: `@yudiel/react-qr-scanner`, `qrcode`, `jsbarcode`, `exceljs`, `jspdf`, `jspdf-autotable`

---

## Quick Start (Pengembangan Lokal)

```powershell
git clone https://github.com/Achmadh7/jejak-hadir.git
cd jejak-hadir
npm install
Copy-Item .env.example .env.local
```

Lengkapi variabel lingkungan di `.env.local` sesuai proyek Supabase Anda, lalu jalankan server lokal:

```powershell
npm run dev
```

Buka `http://localhost:3000/login` dari browser untuk mengakses Portal Web Admin.

---

## Dokumentasi Lanjutan

Instruksi teknis developer (urutan migrasi database Supabase, spesifikasi API, build Docker produksi, dan build APK Android Capacitor) serta panduan operasional harian tersedia di folder [docs/](docs/README.md):

- **[docs/ARSITEKTUR.md](docs/ARSITEKTUR.md)** — Arsitektur sistem, ERD database, setup migrasi SQL, deployment Docker & APK Android, serta verifikasi build.
- **[docs/PANDUAN_PENGGUNAAN.md](docs/PANDUAN_PENGGUNAAN.md)** — Panduan penggunaan Website Portal Admin dan Aplikasi Android Guru.
