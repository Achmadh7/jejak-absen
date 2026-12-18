<div align="center">

# Jejak Absen

Sistem absensi siswa SD berbasis barcode statis dengan pemisahan Website Admin dan aplikasi Android native Kotlin + Jetpack Compose.

[![Next.js](https://img.shields.io/badge/Next.js-16.5.2-000000?style=flat-square&logo=nextdotjs)](package.json)
[![React](https://img.shields.io/badge/React-19.3.1-149ECA?style=flat-square&logo=react)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0.3-3178C6?style=flat-square&logo=typescript)](package.json)
[![Kotlin](https://img.shields.io/badge/Kotlin-2.3.0_%2B_Compose-7F52FF?style=flat-square&logo=kotlin)](android/build.gradle)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-3ECF8E?style=flat-square&logo=supabase)](supabase/migrations)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3.5-06B6D4?style=flat-square&logo=tailwindcss)](package.json)

[Arsitektur](docs/ARSITEKTUR.md) · [Panduan Penggunaan](docs/PANDUAN_PENGGUNAAN.md) · [Indeks Docs](docs/README.md)

</div>

## Gambaran proyek

Jejak Absen mencatat presensi siswa SD kelas 1 sampai 6 memakai kartu barcode statis (`QR Code` dan `Code 128`). Satu backend Next.js dan database Supabase PostgreSQL melayani dua saluran terpisah:

| Saluran | Pengguna | Cakupan kerja |
| :--- | :--- | :--- |
| Website Portal Admin (`https://jejak-absen.vercel.app`) | Admin sekolah atau kepala sekolah | Ringkasan harian, monitoring guru, kelola kelas dan mutasi siswa (pindah/keluar/aktif ulang), kelola akun guru (ubah username dan reset password), serta ekspor Excel dan PDF. |
| Aplikasi Android (`Jejak Absen`, min. Android 8.0) | Guru (wali kelas, guru bidang, atau keduanya) | Daftar akun mandiri dan login, scan barcode kamera dengan fallback NIS, input manual sakit/izin/alpa, cetak kartu barcode A4, kirim tautan WhatsApp orang tua, serta ekspor rekap Excel dan PDF. |

## Fitur utama

### Website Portal Admin
- Ringkasan KPI sekolah dan grafik trafik kehadiran 7, 14, atau 30 hari.
- Monitoring guru per peran (semua, wali kelas, atau guru bidang) yang langsung menampilkan hasil scan dan input manual dari aplikasi.
- Kelola kelas dan siswa: tambah, edit, pindah kelas, tandai keluar (`is_active = false`), dan aktifkan ulang siswa. Perubahan langsung tersinkron ke aplikasi guru tanpa menghapus riwayat absensi lama.
- Tab **Akun Guru**: menampilkan daftar akun guru terdaftar (diurutkan dari yang terbaru beserta tanggal daftar), status sandi (`Default / Reset` atau `Sandi Pribadi`), ubah username, dan reset password baru.
- Sinkronisasi otomatis (`useAutoSync`): halaman `/admin` menyegarkan data saat tab kembali aktif atau tiap 10 detik, serta menampilkan notifikasi saat ada guru baru mendaftar dari aplikasi Android.
- Ekspor laporan Excel (`.xlsx`) dan PDF (`.pdf`) tingkat sekolah maupun per guru dari menu navigasi **Ekspor**.
- Navigasi responsif: sidebar di laptop/tablet dan bottom navbar putih di ponsel.

### Aplikasi Android native (Kotlin + Jetpack Compose)
- Login dengan username bebas atau email, plus pendaftaran mandiri **Buat Akun** dengan kode sekolah, kategori guru (wali kelas, guru bidang, atau keduanya), serta input kelas manual yang langsung login dan sinkron ke Website Admin.
- Pemindaian barcode statis memakai CameraX dan ML Kit bundled (`QR Code` dan `Code 128`), ditambah input manual NIS.
- Data sesi absensi wali kelas dan guru bidang disimpan terpisah per penugasan kelas.
- Cetak grid kartu barcode A4 (`PdfDocument` dan `PrintManager`), simpan gambar ke galeri (`MediaStore`), dan kirim notifikasi orang tua lewat `wa.me`.
- Tab **Rekap** untuk melihat riwayat bulanan, mengunduh Excel dan PDF, serta membuat ringkasan naratif bulanan opsional via endpoint OpenAI-compatible MaikaVerse.

## Tech stack

- Web dan API: Next.js 16.5.2 (App Router), React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.5.
- Database dan autentikasi: Supabase PostgreSQL dengan Row Level Security (RLS).
- Aplikasi Android: AGP 9.4.1, Kotlin 2.3.0, Jetpack Compose BOM `2025.05.00`, Retrofit + OkHttp + Kotlinx Serialization, DataStore, CameraX `1.4.2`, ML Kit Barcode Scanning `17.3.0`, ZXing `3.5.3`.
- Laporan dan testing: ExcelJS, jsPDF, jsPDF AutoTable, Vitest, ESLint, JUnit + MockWebServer.

## Menjalankan di lokal

```powershell
git clone https://github.com/Achmadh7/jejak-absen.git
cd jejak-absen
npm install
Copy-Item .env.example .env.local
```

Isi variabel di `.env.local` sesuai proyek Supabase Anda (`SUPABASE_SERVICE_ROLE_KEY` dan `TEACHER_REGISTRATION_CODE` wajib untuk endpoint daftar akun dan reset kredensial guru). Setelah itu jalankan:

```powershell
npm run dev
```

Buka `http://localhost:3000/login` di browser untuk masuk ke Website Portal Admin.

Build APK Android debug dari lokal (JDK 21 dan Android SDK diperlukan):

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
cd android
.\gradlew.bat testDebugUnitTest assembleDebug
```

Hasil build tersimpan di `android/app/build/outputs/apk/debug/app-debug.apk`. Workflow GitHub Actions di `.github/workflows/android-build.yml` berjalan manual (`workflow_dispatch`) sehingga push ke GitHub tidak langsung memicu build APK.

## Dokumentasi lain

- [docs/ARSITEKTUR.md](docs/ARSITEKTUR.md): diagram arsitektur, alur sinkronisasi guru baru ke admin, ERD database, urutan migrasi SQL, katalog endpoint API, variabel lingkungan, dan panduan deploy.
- [docs/PANDUAN_PENGGUNAAN.md](docs/PANDUAN_PENGGUNAAN.md): langkah penggunaan harian untuk admin sekolah dan guru.
