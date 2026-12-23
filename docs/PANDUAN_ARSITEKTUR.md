# Panduan arsitektur Jejak Absen

Dokumen ini menjelaskan cara kerja repositori Jejak Absen dalam praktik sehari-hari: cara menavigasi folder, alur request dari klien sampai database, batas keamanan yang wajib dijaga, resep menambah fitur baru, daftar cek rilis, dan cara menangani masalah umum. Untuk spesifikasi lengkap seperti daftar versi paket, ERD, dan seluruh katalog endpoint, baca [ARSITEKTUR.md](./ARSITEKTUR.md).

## 1. Cara membaca repositori ini

Repositori menggabungkan backend Next.js, antarmuka Website Portal Admin, skema database Supabase, dan aplikasi Android native dalam satu tempat:

| Folder | Tanggung jawab |
| :--- | :--- |
| `src/app/admin/` dan `src/components/` | Halaman dan komponen Website Portal Admin (khusus browser). |
| `src/app/api/` | Seluruh endpoint REST server-side untuk autentikasi, admin, guru, dan wali murid. |
| `src/lib/` | Logika murni yang dipakai ulang dan diuji unit (`attendance-rules.ts`, `parent-registration.ts`, `student-admin.ts`, `admin-overview-cache.ts`, `server-attendance.ts`, `server-parent.ts`, `server-wa.ts`, `platform-guard.ts`). |
| `src/lib/supabase/` | Pembuat klien Supabase (`client.ts`, `server.ts`) dan penjaga peran (`auth-guard.ts`). |
| `src/proxy.ts` | Filter awal ringan untuk memisahkan rute browser dan aplikasi Android sebelum handler berjalan. |
| `supabase/migrations/` | 10 file migrasi SQL berurutan yang menjadi sumber kebenaran skema, indeks, trigger, dan RLS. |
| `android/app/src/main/java/.../absensi/` | Aplikasi Android native Kotlin + Jetpack Compose (`data/` untuk model, API, repository, dan DataStore; `ui/screens/` untuk guru; `ui/screens/parent/` untuk wali murid). |
| `tests/` | Unit test Vitest untuk aturan absensi, AI, aktivasi wali murid, cache admin, dan filter SSRF. |

Jika baru masuk ke proyek ini, mulai dari tiga file ini: [platform-guard.ts](../src/lib/platform-guard.ts), [auth-guard.ts](../src/lib/supabase/auth-guard.ts), dan [MainActivity.kt](../android/app/src/main/java/id/sch/sdn1/absensi/MainActivity.kt). Ketiganya menjelaskan batas antar peran di web dan Android.

## 2. Model mental tiga peran

Satu backend melayani tiga peran yang terpisah penuh:

| Peran | Klien | Mekanisme sesi | Bukti peran di server |
| :--- | :--- | :--- | :--- |
| Admin sekolah | Browser web | Cookie Supabase HTTP-only | Baris pada `public.admin_users` |
| Guru | Android `JejakHadirApp/2.0` | Header `Authorization: Bearer <jwt>` | Baris pada `public.teachers` |
| Wali murid | Android `JejakHadirApp/2.0` | Header `Authorization: Bearer <jwt>` | Baris pada `public.parent_users` |

Ada dua lapis pemisahan yang sering disalahpahami sebagai satu hal yang sama:

1. Lapisan saluran di `src/proxy.ts` dan `platform-guard.ts` hanya membaca string `User-Agent` dan memeriksa prefix path (`startsWith`). Proses ini stateless, tidak menyentuh database, dan tidak melakukan panggilan jaringan. Tujuannya menghentikan request salah kanal lebih awal (sebelum memanggil Supabase Auth) dan menjaga pengalaman pengguna sesuai platform. Rute `/`, `/login`, `/app-only`, `/api/auth/*`, `/api/me`, dan aset statis tidak masuk `config.matcher`, jadi langsung diteruskan ke handler.
2. Lapisan keamanan sebenarnya berada di `src/lib/supabase/auth-guard.ts` dan kebijakan RLS PostgreSQL. Karena `User-Agent` bisa diubah oleh klien HTTP, server selalu memverifikasi JWT dan keberadaan baris akun pada tabel peran yang tepat (`admin_users`, `teachers`, atau `parent_users`).

## 3. Alur hidup request dari ujung ke ujung

### Scan barcode oleh guru
1. Guru memindai kartu siswa di [ScannerScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/ScannerScreen.kt) memakai CameraX dan ML Kit.
2. `ApiClient.kt` mengirim `POST /api/attendance/scan` dengan header `User-Agent: JejakHadirApp/2.0 (Android Native)` dan `Authorization: Bearer <accessToken>`.
3. `src/proxy.ts` meloloskan request karena `User-Agent` cocok dengan saluran Android.
4. `requireAuthenticatedTeacher()` memvalidasi JWT lewat Supabase Auth dan memastikan `auth.uid()` ada di tabel `public.teachers`.
5. Handler memvalidasi format barcode (`parseStudentBarcode`), memastikan guru berhak mengakses `classId`, mencari siswa aktif di `school_class_id`, memastikan sesi harian ada, menyimpan log di `attendance_logs`, lalu menyiapkan tautan atau kiriman WA Gateway (`prepareParentNotification`).
6. Jika guru mengaktifkan mode `GATEWAY`, URL tujuan divalidasi lewat `assertSafeResolvedGatewayUrl()` dan dipanggil dengan `redirect: "manual"`.

### Pengajuan dan persetujuan izin wali murid
1. Wali murid mengirim form sakit (`S`) atau izin (`I`) dari [ParentLeaveScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/parent/ParentLeaveScreen.kt) ke `POST /api/parent/leave-requests`.
2. `requireAuthenticatedParent()` memeriksa saluran Android dan baris `public.parent_users`. Server memvalidasi tanggal (tidak boleh sebelum hari ini WIB), status (`S`/`I`), panjang alasan (5 sampai 300 karakter), dan menolak bila tanggal tersebut sudah berstatus `APPROVED`.
3. Server menyimpan pengajuan untuk `student_id` milik akun wali tersebut dan `school_class_id` aktif milik anak.
4. Saat wali kelas membuka [DashboardScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/DashboardScreen.kt), aplikasi memanggil `GET /api/leave-requests?classId=...&status=PENDING`.
5. Ketika wali kelas menekan Setujui, `PATCH /api/leave-requests/[id]` memverifikasi bahwa pemanggil benar wali kelas (`context_type = 'HOMEROOM'`) dari `school_class_id` siswa, mengubah status menjadi `APPROVED`, lalu otomatis melakukan upsert baris `attendance_logs` pada sesi wali kelas di tanggal tersebut dengan `input_method = 'MANUAL'`.

### Memuat ringkasan Website Admin
1. Halaman [admin/page.tsx](../src/app/admin/page.tsx) memanggil `GET /api/admin/overview?date=...&range=...` saat dibuka, saat tab kembali fokus, dan tiap 25 detik lewat `useAutoSync`.
2. `requireAdminUser()` menolak request bila berasal dari klien Android atau bukan anggota `public.admin_users`.
3. Route handler membangun cache key dari `admin.user_id`, tanggal valid (`YYYY-MM-DD`), dan rentang yang dinormalisasi (`7`, `14`, atau `30`).
4. `getOrLoadAdminOverview()` di [admin-overview-cache.ts](../src/lib/admin-overview-cache.ts) melayani nilai cache in-memory selama 15 detik, menggabungkan request paralel untuk key yang sama ke satu query Supabase, dan mengabaikan penyimpanan bila terjadi invalidasi di tengah jalan (`cacheGeneration`).
5. Respons selalu memakai `Cache-Control: private, no-store` agar data siswa tidak tersimpan di CDN atau browser, disertai header `X-Overview-Cache` (`HIT`, `MISS`, atau `BYPASS`). Parameter `?fresh=1` melewati cache bila dibutuhkan.

## 4. Aturan keamanan yang tidak boleh dilanggar

Saat mengubah kode atau skema database, pertahankan enam aturan berikut:

1. Satu kelas hanya memiliki satu wali kelas (`uq_teacher_classes_single_homeroom`). Guru tidak boleh menetapkan sendiri baris `HOMEROOM` lewat `POST /api/classes`, `POST /api/auth/register` pada kelas yang sudah terisi, maupun PostgREST langsung. Penetapan atau penggantian wali kelas menjadi wewenang admin.
2. Klien `authenticated` tidak boleh mengubah kolom identitas di `public.teachers` (`email_prefix`, `email`, `role_type`, `is_default_password`). Grant `UPDATE` dibatasi ke `name`, `school_name`, `phone_number`, `late_cutoff_time`, dan `wa_mode`. Perubahan status `is_default_password` selalu dilakukan di server memakai `createServiceRoleSupabaseClient()`.
3. Fungsi `public.resolve_login_email` hanya boleh dieksekusi oleh `service_role`. Jangan beri hak `EXECUTE` ke `anon` atau `authenticated` karena dapat membocorkan email akun dari username.
4. Logout Android (`POST /api/auth/logout`) harus mencabut token Bearer di server melalui `adminClient.auth.admin.signOut(token, "local")`. Menghapus cookie saja tidak membatalkan sesi Android.
5. Semua panggilan keluar ke URL buatan pengguna (seperti WA Gateway) harus melewati `assertSafeResolvedGatewayUrl()` dan memakai `redirect: "manual"` agar tidak bisa dialihkan ke IP privat, IPv6 loopback, atau endpoint metadata.
6. Endpoint `/api/parent/*` hanya boleh membaca data milik `parent.student_id` dengan projection kolom eksplisit. Jangan pernah mengembalikan email guru, token gateway, atau data siswa lain ke klien wali murid.

## 5. Resep menambah fitur baru dengan aman

### Menambah endpoint API baru
1. Tentukan peran pemiliknya: admin, guru, atau wali murid.
2. Pilih guard yang cocok dari `src/lib/supabase/auth-guard.ts` (`requireAdminUser`, `requireAuthenticatedTeacher`, atau `requireAuthenticatedParent`).
3. Tambahkan prefix route ke daftar di [platform-guard.ts](../src/lib/platform-guard.ts) dan ke `config.matcher` di [src/proxy.ts](../src/proxy.ts).
4. Validasi seluruh input di helper murni di `src/lib/` agar mudah diuji dengan Vitest.
5. Jika endpoint admin mengubah data siswa, penugasan kelas, atau profil guru yang tampil di ringkasan `/admin`, panggil `invalidateAdminOverviewCache()` setelah mutasi berhasil.
6. Untuk respons yang memuat data pribadi, tetap kirim `Cache-Control: private, no-store`.

### Menambah migrasi database Supabase
1. Buat file baru di `supabase/migrations/` dengan prefix tanggal berurutan (format `YYYYMMDDNNNN_deskripsi.sql`).
2. Untuk setiap tabel baru, langsung aktifkan `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`, jalankan `REVOKE ALL ... FROM anon, authenticated;`, lalu berikan `GRANT` minimum yang benar-benar diperlukan (bila memungkinkan per kolom).
3. Tambahkan `SET search_path = ''` pada fungsi `SECURITY DEFINER`, lalu `REVOKE ALL ON FUNCTION ... FROM PUBLIC`.
4. Cek apakah ada route API yang sebelumnya menulis kolom tersebut memakai klien `authenticated`. Jika hak tulisnya diperketat, alihkan mutasi server terkait ke `createServiceRoleSupabaseClient()` setelah validasi peran.
5. Perbarui daftar migrasi di [ARSITEKTUR.md](./ARSITEKTUR.md).

### Menambah layar baru di aplikasi Android
1. Tambahkan data class `@Serializable` di [Models.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/model/Models.kt) dengan `@SerialName` sesuai snake_case JSON dari server.
2. Daftarkan endpoint Retrofit di [JejakHadirApi.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/remote/JejakHadirApi.kt).
3. Bungkus pemanggilan di [AttendanceRepository.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/repository/AttendanceRepository.kt) memakai `safeCall(...)`. Jika menambah cache di memori, pastikan ikut dibersihkan di `clearAllCaches()` saat logout.
4. Simpan layar guru di `ui/screens/` dan layar wali murid di `ui/screens/parent/` agar alur kedua peran tidak bercampur.
5. Jika menambah method ke interface `TokenStorage`, perbarui juga test double `InMemoryTokenStorage` di [NetworkAndHelpersTest.kt](../android/app/src/test/java/id/sch/sdn1/absensi/NetworkAndHelpersTest.kt).

## 6. Menyiapkan environment, migrasi, dan rilis

Jalankan langkah berikut secara berurutan untuk lingkungan baru atau setelah update besar:

1. Salin `.env.example` menjadi `.env.local` (untuk lokal) dan atur variabel yang sama di Vercel Environment Variables. Pastikan `SUPABASE_SERVICE_ROLE_KEY` dan `TEACHER_REGISTRATION_CODE` tidak memakai prefix `NEXT_PUBLIC_`.
2. Jalankan seluruh 10 file migrasi di `supabase/migrations/` sesuai urutan nama file dari `202612150001` sampai `202612240002`.
3. Aktifkan aturan rate limit di dashboard Vercel (Project > Firewall > Configure):
   - `POST /api/auth/login`: 10 request / 60 detik per IP.
   - `POST /api/auth/register*`: 5 request / 60 detik per IP.
   - `POST /api/auth/refresh`: 20 request / 60 detik per IP.
   - `POST /api/ai/summary`: 10 request / 60 detik per IP.
4. Pastikan siswa yang wali muridnya akan melakukan aktivasi sudah memiliki `students.parent_wa_number` yang valid.
5. Jalankan verifikasi sebelum push atau deploy:

```powershell
$env:VITE_CONFIG_NATIVE_IGNORE_WARNING="true"
npm test
npm run lint
npx tsc --noEmit
npm run build
```

Untuk verifikasi dan build APK debug Android:

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
Set-Location android
.\gradlew.bat compileDebugKotlin testDebugUnitTest --no-daemon
```

## 7. Troubleshooting masalah umum

| Gejala | Penyebab paling sering | Cara mengatasi |
| :--- | :--- | :--- |
| Login username mengembalikan `503` | `SUPABASE_SERVICE_ROLE_KEY` belum diisi di server atau Vercel. | Isi `SUPABASE_SERVICE_ROLE_KEY` lalu redeploy. |
| Request ke `/api/parent/*` atau `/api/attendance/*` mengembalikan `403` | Diakses dari browser tanpa `User-Agent: JejakHadirApp/`, atau akun yang dipakai beda peran. | Gunakan aplikasi Android dan pastikan menu login cocok dengan jenis akun (Guru atau Wali Murid). |
| Aktivasi wali murid gagal dengan pesan NIS/WA tidak cocok | `students.parent_wa_number` masih kosong di data siswa, atau nomor WA berbeda dengan yang dicatat sekolah. | Minta wali kelas atau admin mengisi nomor WA orang tua di data siswa lebih dulu. |
| Pendaftaran guru `HOMEROOM` ditolak `409` | Kelas tersebut sudah memiliki wali kelas. | Satu kelas dibatasi satu wali kelas; ubah penugasan lewat admin bila perlu pergantian. |
| Perubahan data di `/admin` belum terlihat di tab lain selama beberapa detik | Terkena cache in-memory 15 detik pada `GET /api/admin/overview`. | Tunggu sampai TTL habis atau panggil dengan `?fresh=1`. Untuk mutasi admin lewat API, pastikan `invalidateAdminOverviewCache()` dipanggil. |
| `POST /api/auth/change-password` gagal memperbarui status `is_default_password` | Kolom tersebut tidak bisa di-update oleh klien `authenticated` setelah migrasi `202612240002`. | Pastikan server memiliki `SUPABASE_SERVICE_ROLE_KEY` karena route memakai service role untuk pembaruan kolom itu. |
| Build Android lokal gagal dengan `JAVA_HOME is not set` | Terminal Windows belum menunjuk ke JDK. | Set `$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"` sebelum menjalankan `.\gradlew.bat`. |

## 8. Rujukan terkait

- [ARSITEKTUR.md](./ARSITEKTUR.md): referensi versi paket, diagram arsitektur, ERD, daftar 10 migrasi SQL, dan katalog endpoint API.
- [PANDUAN_PENGGUNAAN.md](./PANDUAN_PENGGUNAAN.md): panduan operasional harian untuk pengguna sekolah.
- [README.md](../README.md): ringkasan proyek dan perintah mulai cepat.
- Folder [tests/](../tests): contoh penggunaan helper murni untuk aturan absensi, aktivasi wali murid, cache admin, dan filter SSRF.
