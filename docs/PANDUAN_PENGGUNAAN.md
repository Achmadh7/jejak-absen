# Panduan Penggunaan Jejak Hadir (Aplikasi Guru & Website Admin)

**Jejak Hadir** memisahkan peran pengguna secara tegas ke dalam dua saluran agar data sekolah rapi dan aman:

| Saluran | Pengguna | Akses Menu Utama | Keterangan Akses |
| :--- | :--- | :--- | :--- |
| **Website (Browser Laptop/PC)** | **Admin Sekolah / Kepala Sekolah** | `/login` -> `/admin` & `/admin/master` | Guru ditolak login dari browser web (`403` / dialihkan ke `/app-only`). |
| **Aplikasi Android APK (`Jejak Hadir`)** | **Seluruh Guru (Wali Kelas, Guru Bidang, Wali + Bidang)** | `Beranda`, `Scan QR`, `Siswa`, `Rekap`, `Setelan` | Admin ditolak login dari aplikasi Android (`403` / dialihkan ke `/login`). |

---

## Bagian A — Panduan Website Portal Admin

Portal Website dikhususkan bagi **Admin Sekolah** untuk memantau kehadiran dari seluruh guru, melihat daftar kelas beserta siswa, menganalisis grafik trafik kehadiran, mengelola data master, dan mengunduh laporan Excel/PDF.

### 1. Login & Ubah Kata Sandi Admin
1. Buka alamat web sekolah di browser (misalnya halaman `/login` pada server sekolah).
2. Masukkan username `<username-admin>` dan kata sandi awal yang diberikan oleh pengelola sistem, lalu klik **Masuk**.
3. Setelah masuk ke `/admin`, segera ganti kata sandi melalui tombol **Sandi** di sidebar kiri agar akun terlindungi.

### 2. Menyiapkan Data Siswa & Penugasan Guru (`/admin/master`)
1. Klik menu **Master Siswa & Guru** di sidebar kiri Dashboard Admin untuk membuka `/admin/master`.
2. **Impor Siswa Massal (CSV)**:
   - Pilih atau isi kelas default (misal `1A` sampai `6B`), lalu tempel/unggah daftar siswa dengan format `NIS;Nama Siswa;Kelas;Nama Ortu;No WA Ortu`.
   - Siswa otomatis mendapatkan barcode statis `STD:<NIS>` dan langsung tersinkron ke seluruh guru (Wali Kelas maupun Guru Bidang) yang mengampu kelas tersebut.
3. **Atur Penugasan Kelas Guru**:
   - Tambahkan atau lepaskan penugasan **Wali Kelas (`HOMEROOM`)** atau **Guru Bidang (`SUBJECT`)** untuk setiap guru.
   - Jika 1 guru menjadi Wali Kelas sekaligus Guru Bidang (termasuk di kelas yang sama), sistem mencatat keduanya secara terpisah di bawah profil guru berlabel **Wali + Bidang (`BOTH`)** agar absensi Wali Kelas dan Kelas Bidang tidak saling bercampur.

### 3. Mengoperasikan 3 Menu Utama Dashboard Admin (`/admin`)
Gunakan pemilih tanggal di pojok kanan atas untuk melihat data pada tanggal tertentu, atau atur tema warna (`Sora`, `GR`, `Teal`, `Lemon`, `WH`) dan mode **Terang / Gelap** di sidebar kiri.

1. **Overview & Grafik**:
   - Memantau 5 kartu statistik sekolah: **Total Guru**, **Kelas Sekolah**, **Siswa Terdaftar**, **Log Scan Hari Ini** (rincian barcode vs manual), dan **Persentase Hadir**.
   - Membaca **Grafik Trafik Kehadiran Siswa** dengan pilihan rentang **7 Hari**, **14 Hari**, atau **30 Hari** (klik/arahkan kursor pada batang harian untuk melihat jumlah `Hadir`, `Telat`, `Sakit`, `Izin`, `Alpa`, dan `% Hadir`).
   - Memantau panel **Kehadiran Per Kelas** (klik salah satu kelas untuk melompat ke detail siswanya) serta tabel ringkasan scan harian semua guru.
2. **Semua Guru & Absensi**:
   - Mencari guru lewat kolom pencarian atau menyaring berdasarkan peran (`Semua`, `Wali Kelas`, `Guru Bidang`, `Wali + Bidang`).
   - Klik nama guru atau tombol **Buka Absen** untuk memeriksa data absensi siswa yang sudah discan maupun diinput manual dari APK Android guru tersebut (status, waktu scan WIB, metode input, dan keterangan).
   - Untuk guru `Wali + Bidang` (`BOTH`) maupun `Guru Bidang` (`SUBJECT`), tersedia tab terpisah antara tugas **Wali Kelas** dan masing-masing **Kelas Bidang**.
3. **Semua Kelas & Siswa**:
   - Memilih kelas (`1A`, `1B`, dst.) atau mencari berdasarkan nama siswa, NIS, atau guru pengampu.
   - Menampilkan daftar **Wali Kelas & Guru Bidang** yang terhubung, ringkasan status kehadiran hari ini, dan tabel lengkap seluruh siswa beserta kode barcode statis `STD:<NIS>` dan kontak orang tua.

### 4. Ekspor Laporan Detail Excel & PDF
- **Laporan Tingkat Sekolah** (di sidebar kiri Desktop atau tombol header Mobile):
  - **Ekspor Excel Sekolah (`.xlsx`)**: Menghasilkan file 3 sheet berisi `Ringkasan Semua Guru`, `Semua Kelas & Siswa`, serta `Log Scan Sekolah`.
  - **Ekspor PDF Sekolah (`.pdf`)**: Menghasilkan dokumen PDF lanskap berisi rekap sekolah lengkap.
- **Laporan Per Guru** (di tab **Semua Guru & Absensi**):
  - Klik **Excel Guru (`.xlsx`)** untuk file Excel 3 sheet bulanan (`Rekap Bulanan` dengan rumus `COUNTIF`, `Log Harian & Keterangan`, `Data Siswa & Barcode`).
  - Klik **PDF Guru (`.pdf`)** untuk mencetak/membagikan rekap bulanan siswa dan detail log guru terpilih.

---

## Bagian B — Panduan Aplikasi Android Guru (`Jejak Hadir` APK)

Aplikasi Android digunakan oleh **seluruh guru sekolah** (Android 8.0 Oreo ke atas) untuk melakukan absensi siswa harian di kelas tanpa saling menimpa data milik guru lain.

### 1. Instalasi & Login Guru
1. Pasang APK `Jejak Hadir` di ponsel Android guru dan izinkan akses **Kamera** saat diminta.
2. Jika memakai mode wrapper server fleksibel, masukkan alamat URL server sekolah satu kali saat pertama membuka aplikasi.
3. Masuk menggunakan **Username** pribadi guru dan kata sandi awal yang dibagikan oleh Admin sekolah (`Wali Kelas`, `Guru Bidang`, maupun `Wali + Bidang`).
4. Buka menu **Setelan** (atau tombol sandi di bilah atas) untuk segera mengganti kata sandi pribadi masing-masing guru.

### 2. Memahami Kategori Guru Otomatis
Begitu login, kelas dan peran guru sudah otomatis disiapkan tanpa pengaturan rumit:
- **Wali Kelas (`HOMEROOM`)**: Scan hingga pukul batas (default `07:15 WIB`) otomatis tercatat **Hadir (H)**; lewat dari batas tercatat **Terlambat (T)**.
- **Guru Bidang (`SUBJECT`)**: Seluruh scan pada sesi mata pelajaran tercatat **Hadir (H)**, dan setiap kelas bidang yang diajar tetap terpisah sesuai jadwalnya.
- **Wali + Bidang (`BOTH`)**: Data **Wali Kelas** dan **Kelas Bidang** tetap dipisahkan pada dropdown pilihan sesi di aplikasi guru sehingga rekap kehadiran pagi/wali kelas tidak tercampur dengan rekap jam pelajaran bidang.
- **Isolasi Data Antar Guru**: Catatan scan tiap guru terpisah per akun guru; guru A tidak dapat melihat atau mengubah absensi milik guru B.

### 3. Menyiapkan & Mencetak Kartu Barcode Siswa (`Menu Siswa`)
1. Buka tab **Siswa** di navigasi bawah.
2. Daftar siswa dan barcode statis (`STD:<NIS>`) sudah otomatis tersinkron berdasarkan kelas yang diampu (Wali Kelas maupun Admin juga dapat menambah/impor/edit siswa).
3. Setiap siswa punya kartu barcode statis (`QR Code` & `Code 128`) yang permanen dipakai dari awal hingga akhir tahun ajaran:
   - Gunakan tombol **Unduh PNG** atau **Kirim WA Kartu** untuk dibagikan ke orang tua/wali murid.
   - Gunakan tombol **Cetak Kartu (A4)** untuk mencetak kartu nama siswa massal ukuran siap potong.

### 4. Absensi Harian: Scan Barcode & Input Manual (`Menu Scan QR` & `Beranda`)
1. **Scan Barcode Siswa (Hadir/Terlambat)**:
   - Buka tab **Scan QR**, pilih kelas yang sedang diajar (bila mengampu >1 kelas).
   - Arahkan kamera ke kartu barcode `QR Code` / `Code 128` milik siswa. Sistem memproses pemindaian dengan jeda anti-duplikasi 3 detik agar tidak tercetak ganda.
   - Jika kamera terkendala pencahayaan, gunakan kolom input manual cepat dengan mengetik kode `STD:NIS` atau angka `NIS` siswa.
2. **Input Manual Siswa Tidak Masuk**:
   - Untuk siswa yang tidak hadir (`Sakit`, `Izin`, `Alpa`) atau perlu koreksi `Hadir Manual` / `Terlambat`, ketuk tombol **Input Manual Tidak Masuk** di **Beranda** atau **Scan QR**.
   - Cari/pilih nama siswa dari daftar kelas, pilih status (`Sakit`, `Izin`, `Alpa`), isi kolom keterangan (contoh: *Demam, surat orang tua*), lalu simpan. Data langsung masuk ke baris siswa tersebut dan otomatis terbaca di Dashboard Website Admin.

### 5. Mengirim Pesan Kehadiran ke Orang Tua (WhatsApp)
Aplikasi menyediakan dua opsi notifikasi orang tua di tab **Setelan**:
- **Mode Tautan WhatsApp Gratis (`WA_LINK` — Bawaan)**: Setelah scan berhasil atau dari daftar absensi di **Beranda**, guru cukup mengetuk tombol **Kirim WA Ortu** untuk membuka chat WhatsApp ke nomor orang tua dengan pesan kehadiran & jam masuk yang sudah terisi otomatis.
- **Mode Gateway Otomatis (`GATEWAY` — Opsional)**: Guru/sekolah dapat memasukkan URL & token webhook WhatsApp Gateway di menu **Setelan** bila ingin pesan terkirim otomatis di latar belakang saat scan.

### 6. Riwayat & Ekspor Excel Pribadi Guru (`Menu Rekap`)
1. Buka tab **Rekap** untuk melihat histori absensi kelas pada bulan berjalan maupun bulan sebelumnya.
2. Ketuk **Unduh Excel (.xlsx)** untuk menyimpan laporan absensi kelas pribadi guru dalam format 3 sheet:
   - Sheet 1: `Rekap Bulanan` (matriks tanggal 1–31 dengan formula `COUNTIF` & persentase hadir).
   - Sheet 2: `Log Harian & Keterangan` (jam scan, metode `Scan Barcode` / `Input Manual`, dan alasan tidak masuk).
   - Sheet 3: `Data Siswa & Barcode`.
3. Ketuk **Buat Ringkasan AI** pada panel **Ringkasan AI MaikaVerse** untuk mengubah rekap bulan terpilih menjadi naratif singkat berbahasa Indonesia (persentase hadir, kategori absensi, siswa yang perlu perhatian, dan rekomendasi tindak lanjut) yang siap disalin ke grup wali kelas atau kepala sekolah.

### 7. Konfigurasi Gateway AI MaikaVerse (Opsional)
Fitur ringkasan AI memakai **MaikaVerse AI Gateway** (endpoint OpenAI-compatible). Guru tidak perlu melakukan apa-apa — cukup pastikan Admin Sekolah telah mengisi variabel berikut di `.env.local` server:
- `MAIKAVERSE_BASE_URL` (bawaan: `https://maikaverse.cv/v1`)
- `MAIKAVERSE_API_KEY` (key privat `sk-mka-...`, hanya tersimpan di server)
- `MAIKAVERSE_MODEL` (bawaan: `brna/deepseek-v4.1-flash`)

Bila key belum diisi, panel AI tetap tampil namun tombol ringkasan akan menampilkan pesan *"Integrasi AI belum dikonfigurasi"*.

---

## Ringkasan Troubleshooting Cepat

- **Muncul pesan *"Halaman Guru Hanya Tersedia di Aplikasi Android"***: Anda membuka link guru (`/dashboard`, `/scanner`, dll.) dari browser web biasa. Gunakan **APK Android Jejak Hadir** untuk login guru, atau klik **Masuk Sebagai Admin Website** bila Anda Admin Sekolah.
- **Akun Admin ditolak di APK Android**: Login Admin memang dibatasi hanya lewat browser Website demi keamanan data master dan laporan sekolah.
- **Daftar siswa di kelas guru masih kosong**: Minta Admin mengimpor daftar siswa pada kelas tersebut lewat **Master Siswa & Guru (`/admin/master`)** atau Wali Kelas menambahkannya lewat tab **Siswa** di aplikasi Android; daftar siswa akan langsung muncul di Wali Kelas maupun seluruh Guru Bidang kelas yang sama.
