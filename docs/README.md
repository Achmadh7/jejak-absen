# Dokumentasi Resmi Jejak Hadir

[<- Kembali ke README Utama](../README.md)

**Jejak Hadir** adalah sistem absensi siswa SD (`Kelas 1`–`Kelas 6`) berbasis scan barcode statis (`QR Code` & `Code 128`) yang memisahkan kanal akses **Website Portal Admin** dan **Aplikasi Android Guru** di atas backend **Next.js App Router + Supabase PostgreSQL**.

---

## Daftar Dokumen

| Dokumen | Target Pembaca | Isi Utama |
| :--- | :--- | :--- |
| **[ARSITEKTUR.md](./ARSITEKTUR.md)** | Developer, Tim Teknis, Maintainer | Stack teknologi, diagram arsitektur, pemisahan kanal Web vs APK, ERD database PostgreSQL + RLS, sinkronisasi kelas-siswa, katalog API, urutan migrasi DB, dan panduan build Docker/APK. |
| **[PANDUAN_PENGGUNAAN.md](./PANDUAN_PENGGUNAAN.md)** | Admin Sekolah, Operator, Wali Kelas, Guru Bidang | Langkah penggunaan Website Admin dan Aplikasi Android Guru dari login, manajemen siswa, scan harian, hingga ekspor laporan Excel/PDF. |

---

## Ringkasan Pembagian Akses Sistem

| Komponen | Kanal Akses | Pengguna | Fungsi Utama |
| :--- | :--- | :--- | :--- |
| **Website Portal Admin** | Browser Laptop / PC | **Admin Sekolah Saja** | Pantau semua guru, lihat hasil scan aplikasi guru, lihat semua kelas & siswa, grafik trafik kehadiran, master CSV siswa, penugasan guru, ekspor Excel & PDF. |
| **Aplikasi Android APK** | APK Android 8.0+ | **Guru Saja** (`Wali Kelas`, `Guru Bidang`, `Wali + Bidang`) | Login username, scan barcode siswa via kamera/NIS, input manual tidak masuk (`Sakit`/`Izin`/`Alpa`), notifikasi WA orang tua, cetak kartu barcode statis, ekspor Excel 3 sheet. |

> [!NOTE]
> Detail kredensial awal akun Admin maupun Guru dikelola secara internal oleh administrator sekolah dan wajib diganti melalui menu ubah kata sandi sebelum pemakaian produksi.
