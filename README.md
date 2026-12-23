<div align="center">

# Jejak Absen

Sistem absensi siswa SD berbasis barcode statis yang memisahkan Website Admin dan aplikasi Android native Kotlin + Jetpack Compose untuk guru serta wali murid.

[![Next.js](https://img.shields.io/badge/Next.js-16.5.2-000000?style=flat-square&logo=nextdotjs)](package.json)
[![React](https://img.shields.io/badge/React-19.3.1-149ECA?style=flat-square&logo=react)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0.3-3178C6?style=flat-square&logo=typescript)](package.json)
[![Kotlin](https://img.shields.io/badge/Kotlin-2.3.0_%2B_Compose-7F52FF?style=flat-square&logo=kotlin)](android/build.gradle)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-3ECF8E?style=flat-square&logo=supabase)](supabase/migrations)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3.5-06B6D4?style=flat-square&logo=tailwindcss)](package.json)

[Arsitektur](docs/ARSITEKTUR.md) · [Panduan Arsitektur](docs/PANDUAN_ARSITEKTUR.md) · [Panduan Penggunaan](docs/PANDUAN_PENGGUNAAN.md) · [Indeks Docs](docs/README.md)

</div>

## Gambaran proyek

Jejak Absen mencatat kehadiran siswa SD kelas 1 sampai 6 dengan kartu barcode statis (`QR Code` dan `Code 128`). Satu backend Next.js dan database Supabase PostgreSQL melayani tiga peran pada dua saluran:

| Saluran | Pengguna | Cakupan kerja |
| :--- | :--- | :--- |
| Website Portal Admin (`https://jejak-absen.vercel.app`) | Admin sekolah atau kepala sekolah | Ringkasan harian, pemantauan guru, kelola kelas dan mutasi siswa (pindah, keluar, aktif ulang), kelola akun guru dan wali murid, terbitkan info sekolah, serta ekspor Excel dan PDF. |
| Aplikasi Android (`Jejak Absen`, min. Android 8.0) | Guru (wali kelas, guru bidang, atau keduanya) | Daftar mandiri dan login, scan barcode kamera dengan cadangan NIS, input manual sakit/izin/alpa, tinjau pengajuan izin wali murid, cetak kartu A4, kirim tautan WhatsApp orang tua, isi nomor WA guru, dan ekspor Excel/PDF. |
| Aplikasi Android (`Jejak Absen`, min. Android 8.0) | Wali murid (1 akun untuk 1 anak) | Aktivasi akun dengan NIS dan nomor WA terdaftar, pantau kehadiran anak hari ini per sesi guru, lihat rekap bulanan, ajukan sakit/izin online, baca info sekolah, dan hubungi guru lewat WhatsApp. |

Di browser web, halaman login tetap khusus admin. Pilihan peran guru dan wali murid hanya ada di aplikasi Android.

## Fitur utama

### Website Portal Admin
- Ringkasan KPI sekolah dan grafik trafik kehadiran 7, 14, atau 30 hari.
- Pemantauan guru per peran (semua, wali kelas, atau guru bidang) yang langsung menampilkan hasil scan dan input manual dari aplikasi.
- Kelola kelas dan siswa: tambah, edit, pindah kelas, tandai keluar (`is_active = false`), dan aktifkan ulang. Riwayat absensi lama tetap utuh setelah siswa pindah kelas atau keluar.
- Tab Akun memuat dua sub-tab, Akun Guru dan Akun Wali Murid. Admin bisa mengubah username, mereset kata sandi, atau menghapus tautan NIS pada akun wali murid agar wali bisa aktivasi ulang bila perlu.
- Panel Info dan Pengumuman Sekolah di tab Ringkasan untuk mengirim pengumuman (info, kegiatan, libur, atau penting) ke semua kelas atau kelas tertentu.
- Sinkronisasi otomatis lewat `useAutoSync` menyegarkan `/admin` saat tab kembali aktif atau tiap 25 detik, termasuk menampilkan pemberitahuan bila ada guru baru mendaftar. Endpoint `GET /api/admin/overview` memakai cache in-memory 15 detik dengan deduplikasi request bersamaan dan invalidasi otomatis saat admin mengubah data siswa atau kredensial guru.
- Ekspor laporan Excel (`.xlsx`) dan PDF (`.pdf`) tingkat sekolah maupun per guru.
- Navigasi responsif berupa sidebar di desktop/tablet dan bottom navbar di ponsel.

### Aplikasi Android native (Kotlin + Jetpack Compose)
- Layar awal login menampilkan dua pilihan peran: Masuk sebagai Guru dan Masuk sebagai Wali Murid. Server menolak login bila peran akun tidak cocok dengan menu yang dipilih.
- Alur guru mendukung login username/email dan pendaftaran mandiri dengan kode sekolah, scan barcode lewat CameraX + ML Kit bundled, input manual NIS, pencatatan sakit/izin/alpa, pemisahan sesi wali kelas dan guru bidang, cetak kartu A4 (`PdfDocument` + `PrintManager`), simpan kartu ke galeri (`MediaStore`), notifikasi `wa.me`, serta ekspor Excel/PDF dan ringkasan AI bulanan opsional via MaikaVerse.
- Wali kelas melihat daftar pengajuan sakit/izin dari wali murid langsung di Dashboard. Saat disetujui, server otomatis menyimpan log presensi `S` atau `I` pada sesi wali kelas di tanggal terkait.
- Pengaturan guru menyediakan kolom nomor WhatsApp opsional yang muncul sebagai tombol kontak cepat di aplikasi wali murid.
- Alur wali murid membuka `MainParentApp` dengan empat tab: Beranda (kehadiran hari ini per sesi wali kelas dan guru bidang plus pratinjau info sekolah), Rekap (ringkasan persentase dan log bulanan), Izin (form pengajuan sakit/izin beserta status tinjauan wali kelas), dan Info (kontak WhatsApp guru dan daftar pengumuman sekolah).

## Keamanan inti

- Isolasi peran dicek di server (`requireAdminUser`, `requireAuthenticatedTeacher`, `requireAuthenticatedParent`) dan di database lewat RLS Supabase.
- Satu kelas dibatasi satu wali kelas lewat partial unique index `uq_teacher_classes_single_homeroom`. Guru tidak bisa menetapkan sendiri kelas `HOMEROOM` lewat `POST /api/classes` maupun PostgREST langsung.
- Kolom sensitif pada `public.teachers` (seperti `email_prefix`, `email`, `role_type`, dan `is_default_password`) dikunci dari `UPDATE` langsung oleh klien, dan trigger `prevent_admin_username_shadow` mencegah username guru atau wali murid menimpa username admin.
- RPC `resolve_login_email` hanya dapat dipanggil oleh `service_role` di endpoint `/api/auth/login`.
- Logout Android (`POST /api/auth/logout`) mencabut token Bearer langsung di server Supabase Auth.
- Request ke URL WA Gateway melewati validasi IP privat/IPv6/resolusi DNS (`assertSafeResolvedGatewayUrl`) dan memakai `redirect: "manual"`.
- Rate limiting produksi disarankan memakai Vercel Firewall WAF pada `/api/auth/login`, `/api/auth/register*`, `/api/auth/refresh`, dan `/api/ai/summary`.

## Tech stack

- Web dan API: Next.js 16.5.2 (App Router), React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.5.
- Database dan autentikasi: Supabase PostgreSQL dengan Row Level Security (RLS).
- Aplikasi Android: AGP 9.4.1, Kotlin 2.3.0, Jetpack Compose BOM `2026.12.00`, Retrofit + OkHttp + Kotlinx Serialization, DataStore, CameraX `1.4.2`, ML Kit Barcode Scanning `17.3.0`, ZXing `3.5.3`.
- Laporan dan pengujian: ExcelJS, jsPDF, jsPDF AutoTable, Vitest, ESLint, JUnit + MockWebServer.

## Menjalankan di lokal

```powershell
git clone https://github.com/Achmadh7/jejak-absen.git
cd jejak-absen
npm install
Copy-Item .env.example .env.local
```

Isi variabel di `.env.local` sesuai proyek Supabase Anda. `SUPABASE_SERVICE_ROLE_KEY` wajib diisi karena dipakai untuk login username, pendaftaran guru, aktivasi dan API wali murid, logout Android, serta reset kredensial di panel admin. `TEACHER_REGISTRATION_CODE` wajib untuk pendaftaran mandiri guru. Setelah itu jalankan:

```powershell
npm run dev
```

Buka `http://localhost:3000/login` di browser untuk masuk ke Website Portal Admin.

Untuk membangun APK debug Android di lokal (membutuhkan JDK dan Android SDK):

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
cd android
.\gradlew.bat testDebugUnitTest assembleDebug
```

Hasil build tersimpan di `android/app/build/outputs/apk/debug/app-debug.apk`. Workflow GitHub Actions di `.github/workflows/android-build.yml` berjalan manual (`workflow_dispatch`).

## Dokumentasi lain

- [docs/ARSITEKTUR.md](docs/ARSITEKTUR.md): diagram arsitektur, alur dual-role dan pengajuan izin, ERD database, urutan migrasi SQL, katalog endpoint API, variabel lingkungan, hardening keamanan, dan deploy.
- [docs/PANDUAN_ARSITEKTUR.md](docs/PANDUAN_ARSITEKTUR.md): panduan praktis membaca repo, alur hidup request, aturan keamanan, resep menambah fitur baru, daftar cek rilis, dan troubleshooting.
- [docs/PANDUAN_PENGGUNAAN.md](docs/PANDUAN_PENGGUNAAN.md): langkah penggunaan harian untuk admin sekolah dan guru.
