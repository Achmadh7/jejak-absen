<div align="center">

# Jejak Absen

Sistem absensi siswa SD berbasis barcode statis yang memisahkan Website Portal Admin dan aplikasi Android native Kotlin + Jetpack Compose untuk guru serta wali murid.

[![Next.js](https://img.shields.io/badge/Next.js-16.5.2-000000?style=flat-square&logo=nextdotjs)](package.json)
[![React](https://img.shields.io/badge/React-19.3.1-149ECA?style=flat-square&logo=react)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0.3-3178C6?style=flat-square&logo=typescript)](package.json)
[![Kotlin](https://img.shields.io/badge/Kotlin-2.3.0_%2B_Compose-7F52FF?style=flat-square&logo=kotlin)](android/build.gradle)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-3ECF8E?style=flat-square&logo=supabase)](supabase/migrations)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3.5-06B6D4?style=flat-square&logo=tailwindcss)](package.json)

[Arsitektur](docs/ARSITEKTUR.md) · [Panduan Arsitektur](docs/PANDUAN_ARSITEKTUR.md) · [Panduan Penggunaan](docs/PANDUAN_PENGGUNAAN.md) · [Indeks Docs](docs/README.md)

</div>

## Gambaran proyek

Jejak Absen mencatat kehadiran siswa SD kelas 1 sampai 6 dengan kartu barcode statis (`QR Code` dan `Code 128`). Satu backend Next.js dan database Supabase PostgreSQL melayani tiga peran di dua saluran.

| Saluran | Pengguna | Cakupan kerja |
| :--- | :--- | :--- |
| Website Portal Admin (`https://jejak-absen.vercel.app`) | Admin sekolah atau kepala sekolah | Ringkasan harian, pemantauan guru, kelola kelas dan mutasi siswa (pindah, keluar, aktif ulang), kelola akun guru dan wali murid, terbitkan pengumuman sekolah, serta ekspor Excel dan PDF. |
| Aplikasi Android (`Jejak Absen`, min. Android 8.0) | Guru (wali kelas, guru bidang, atau keduanya) | Daftar mandiri dan login, scan barcode kamera dengan cadangan NIS, input manual sakit/izin/alpa, tinjau pengajuan izin wali murid, cetak kartu A4, kelola profil dan nomor HP guru, notifikasi pop-up izin baru, serta ekspor Excel/PDF. |
| Aplikasi Android (`Jejak Absen`, min. Android 8.0) | Wali murid (1 akun untuk 1 anak) | Aktivasi akun dengan NIS dan nomor HP/WA orang tua yang terdaftar, pantau kehadiran anak hari ini per sesi guru, ajukan sakit/izin online, terima notifikasi pop-up presensi/izin/pengumuman, baca info sekolah, dan lihat kontak guru. |

Di browser web, halaman login khusus admin. Pilihan peran guru dan wali murid hanya tersedia di aplikasi Android.

## Fitur utama

### Website Portal Admin
- Ringkasan KPI sekolah dan grafik trafik kehadiran 7, 14, atau 30 hari.
- Pemantauan guru per peran (semua, wali kelas, atau guru bidang) yang menampilkan hasil scan dan input manual dari aplikasi.
- Pengelolaan kelas dan siswa: tambah, edit, pindah kelas, tandai keluar (`is_active = false`), dan aktifkan ulang. Riwayat absensi lama tetap tersimpan saat siswa pindah kelas atau keluar.
- Tab Akun berisi sub-tab Akun Guru dan Akun Wali Murid. Admin dapat mengubah username, mereset kata sandi, atau menghapus akun wali murid agar tautan NIS terbuka kembali untuk aktivasi ulang.
- Panel Info dan Pengumuman Sekolah di tab Ringkasan untuk mengirim pengumuman (info, kegiatan, libur, atau penting) ke semua kelas atau kelas tertentu.
- Sinkronisasi otomatis lewat `useAutoSync` menyegarkan `/admin` saat tab kembali aktif atau tiap 25 detik, termasuk menampilkan pemberitahuan bila ada guru baru mendaftar. Endpoint `GET /api/admin/overview` memakai cache in-memory 15 detik dengan deduplikasi request bersamaan dan invalidasi otomatis saat admin mengubah data siswa atau kredensial guru.
- Ekspor laporan Excel (`.xlsx`) dan PDF (`.pdf`) tingkat sekolah maupun per guru.
- Navigasi memakai sidebar di desktop/tablet dan bottom navbar di ponsel.

### Aplikasi Android native (Kotlin + Jetpack Compose)
- Layar login menampilkan pilihan Masuk sebagai Guru dan Masuk sebagai Wali Murid. Server menolak login jika peran akun tidak sesuai dengan menu yang dipilih.
- Mode guru (`MainTeacherApp`) memiliki empat tab bawah: Dashboard, Scan, Siswa, dan Akun. Fitur utamanya meliputi scan barcode CameraX + ML Kit bundled, input manual NIS, pencatatan sakit/izin/alpa, pemisahan sesi wali kelas dan guru bidang, cetak kartu A4 (`PdfDocument` + `PrintManager`), simpan PNG kartu ke galeri (`MediaStore`), dialog tambah siswa COUI dengan pratinjau kode `STD:<NIS>`, serta ekspor Excel/PDF.
- Wali kelas melihat pengajuan sakit/izin dari wali murid langsung di Dashboard. Saat disetujui, server otomatis menulis log presensi `S` atau `I` pada sesi wali kelas di tanggal terkait.
- Mode wali murid (`MainParentApp`) memiliki tiga tab bawah: Beranda (kehadiran hari ini per sesi wali kelas dan guru bidang beserta pratinjau info sekolah), Izin (form pengajuan sakit/izin dan status tinjauan guru), dan Info (kontak guru kelas dan daftar pengumuman sekolah).
- Notifikasi pop-up dan push real-time memakai Firebase Cloud Messaging (FCM HTTP v1) tanpa polling latar belakang. Saat aplikasi dibuka, `JejakMessagingService` menampilkan banner pop-up di bagian atas layar (otomatis hilang setelah 4,5 detik). Saat aplikasi ditutup atau di latar belakang, Google Play Services menampilkan notifikasi heads-up Android (`IMPORTANCE_HIGH`) pada channel `jejak_attendance` dan `jejak_school`. Dukungan dimulai dari Android 8.0, dan dialog izin `POST_NOTIFICATIONS` hanya diminta di Android 13+. Notifikasi dikirim untuk presensi anak (scan baru dan input manual), status izin, pengumuman sekolah (wali murid), serta pengajuan izin baru (guru).
- Layar Akun guru (`SettingsScreen.kt`) memakai tata letak baca dulu: kartu identitas guru dengan tombol Edit, baris `Sekolah` dan `Nomor WhatsApp` yang membuka dialog ubah profil, baris `Ubah Kata Sandi`, serta tombol `Keluar dari Akun` yang dipisahkan.
- Fitur notifikasi WhatsApp otomatis, WA Gateway, dan tautan klik `wa.me` telah dihapus karena seluruh wali murid memakai aplikasi yang sama. Nomor HP/WA di database (`students.parent_wa_number`, `parent_users.phone_number`, dan `teachers.phone_number`) tetap disimpan untuk verifikasi aktivasi akun wali murid dan info kontak.

## Keamanan inti

- Isolasi peran diverifikasi di server (`requireAdminUser`, `requireAuthenticatedTeacher`, `requireAuthenticatedParent`) dan di database lewat RLS Supabase.
- Satu kelas dibatasi satu wali kelas melalui partial unique index `uq_teacher_classes_single_homeroom`. Guru tidak bisa menetapkan sendiri kelas `HOMEROOM` lewat `POST /api/classes` maupun PostgREST langsung.
- Username dipisahkan per portal (`admin_users`, `teachers`, dan `parent_users`) sesuai migrasi `202612260001_portal_scoped_usernames.sql`, sementara email login tetap unik secara global di Supabase Auth.
- Kolom sensitif pada `public.teachers` (`email_prefix`, `email`, `role_type`, `is_default_password`) dikunci dari `UPDATE` langsung oleh klien `authenticated`.
- RPC `resolve_login_email` hanya dapat dipanggil oleh `service_role` di endpoint `/api/auth/login`.
- Logout Android (`POST /api/auth/logout`) mencabut token Bearer langsung di server Supabase Auth.
- Rate limit in-memory ([src/lib/rate-limit.ts](src/lib/rate-limit.ts)) aktif pada `/api/auth/login` (`10` req/menit per IP), `/api/auth/register` dan `/api/auth/register-parent` (`5` req/10 menit per IP), `/api/ai/summary` (`6` req/menit per user), `/api/attendance/scan` (`120` req/menit per user), `/api/devices/token` (`20` req/menit per user), dan `/api/notif/ping` (`12` req/menit per user). Untuk skala multi-instance, Vercel Firewall WAF atau Redis tetap disarankan.

## Tech stack

- Web dan API: Next.js 16.5.2 (App Router), React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.5.
- Database dan autentikasi: Supabase PostgreSQL dengan Row Level Security (RLS).
- Aplikasi Android: AGP 9.4.1, Kotlin 2.3.0, Jetpack Compose BOM `2026.12.00`, Retrofit + OkHttp + Kotlinx Serialization, DataStore, Firebase Messaging (BoM `35.3.0`), CameraX `1.4.2`, ML Kit Barcode Scanning `17.3.0`, ZXing `3.5.3`.
- Notifikasi push: FCM HTTP v1 lewat `node:crypto` RS256 JWT ([src/lib/fcm.ts](src/lib/fcm.ts)) tanpa dependensi `firebase-admin`.
- Laporan dan pengujian: ExcelJS, jsPDF, jsPDF AutoTable, Vitest, ESLint, JUnit + MockWebServer.

## Menjalankan di lokal

```powershell
git clone https://github.com/Achmadh7/jejak-absen.git
cd jejak-absen
npm install
Copy-Item .env.example .env.local
```

Isi variabel di `.env.local` sesuai proyek Supabase dan Firebase Anda. `SUPABASE_SERVICE_ROLE_KEY` wajib diisi karena dipakai untuk login username, pendaftaran guru, aktivasi dan API wali murid, logout Android, manajemen token perangkat, serta reset kredensial di panel admin. `TEACHER_REGISTRATION_CODE` wajib untuk pendaftaran mandiri guru. `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, dan `FIREBASE_PRIVATE_KEY` dipakai untuk mengirim push FCM dari server (tanpa ketiga variabel ini, pengiriman push dilewati tanpa memicu error). Untuk build Android dengan FCM, simpan `google-services.json` di `android/app/` (file ini diabaikan git). Jalankan server lokal:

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

## Catatan migrasi terbaru

- [202612260003_device_tokens.sql](supabase/migrations/202612260003_device_tokens.sql) menambahkan tabel `public.device_tokens` untuk token FCM per perangkat dan sudah diterapkan di database produksi.
- [202612260002_remove_wa_notifications.sql](supabase/migrations/202612260002_remove_wa_notifications.sql) menghapus tabel `teacher_private_settings`, kolom `teachers.wa_mode`, kolom `attendance_logs.wa_status`, dan tipe `wa_notify_status`. Jalankan migrasi ini hanya setelah web dan APK Android terbaru sudah terpasang di semua pengguna.

## Dokumentasi lain

- [docs/ARSITEKTUR.md](docs/ARSITEKTUR.md): diagram arsitektur, alur peran dan izin, ERD database, urutan 13 migrasi SQL, katalog endpoint API, rate limit, dan push notification FCM.
- [docs/PANDUAN_ARSITEKTUR.md](docs/PANDUAN_ARSITEKTUR.md): panduan membaca repo, alur hidup request, aturan keamanan, resep menambah fitur baru, daftar cek rilis, dan troubleshooting.
- [docs/PANDUAN_PENGGUNAAN.md](docs/PANDUAN_PENGGUNAAN.md): langkah penggunaan harian untuk admin sekolah dan guru.
