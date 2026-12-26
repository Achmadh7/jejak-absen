# Dokumentasi Jejak Absen

[<- Kembali ke README utama](../README.md)

Jejak Absen adalah sistem absensi siswa SD (kelas 1 sampai 6) berbasis scan barcode statis (`QR Code` dan `Code 128`). Satu backend Next.js App Router dan Supabase PostgreSQL melayani Website Portal Admin serta aplikasi Android native untuk guru dan wali murid.

## Daftar dokumen

| Dokumen | Target pembaca | Isi utama |
| :--- | :--- | :--- |
| [ARSITEKTUR.md](./ARSITEKTUR.md) | Developer, maintainer | Stack teknologi, diagram arsitektur, pemisahan akses web dan Android, alur push notification FCM, ERD database dan RLS, rate limit API, katalog endpoint, 13 migrasi SQL, dan perintah verifikasi. |
| [PANDUAN_ARSITEKTUR.md](./PANDUAN_ARSITEKTUR.md) | Developer, maintainer | Panduan membaca repositori, model mental tiga peran, alur request ujung ke ujung, aturan keamanan, resep menambah fitur/migrasi/layar Android, daftar cek rilis, dan troubleshooting. |
| [PANDUAN_PENGGUNAAN.md](./PANDUAN_PENGGUNAAN.md) | Admin sekolah, operator, wali kelas, guru bidang | Langkah penggunaan Website Admin dan aplikasi Android dari login, kelola siswa, scan harian, sampai ekspor Excel dan PDF. |

## Pembagian akses sistem

| Komponen | Kanal akses | Pengguna | Fungsi utama |
| :--- | :--- | :--- | :--- |
| Website Portal Admin | Browser web | Admin sekolah | Pantau semua guru, lihat hasil scan, kelola kelas dan mutasi siswa, kelola akun guru dan wali murid, terbitkan pengumuman sekolah, dan ekspor Excel/PDF. |
| Aplikasi Android (mode guru) | APK Android 8.0+ | Guru (wali kelas, guru bidang, atau keduanya) | Login/daftar akun, scan barcode kamera atau input NIS, input manual sakit/izin/alpa, tinjau pengajuan izin wali murid, notifikasi pop-up izin baru, cetak kartu A4, kelola profil dan nomor HP guru, dan ekspor Excel/PDF. |
| Aplikasi Android (mode wali murid) | APK Android 8.0+ | Wali murid (1 akun untuk 1 anak) | Aktivasi mandiri dengan NIS dan nomor HP/WA terdaftar, pantau kehadiran hari ini, ajukan sakit/izin, notifikasi pop-up presensi/izin/pengumuman, baca info sekolah, dan lihat kontak guru. |

Kredensial awal akun admin maupun guru dikelola internal oleh admin sekolah dan perlu segera diganti setelah login pertama.
