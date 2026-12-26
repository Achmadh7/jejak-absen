# Panduan arsitektur Jejak Absen

Panduan ini membahas cara kerja repositori Jejak Absen sehari-hari: pembagian folder, alur request dari klien sampai database, batas keamanan yang wajib dijaga, cara menambah fitur baru, daftar cek rilis, dan pemecahan masalah umum. Untuk spesifikasi lengkap seperti daftar versi paket, ERD, dan katalog endpoint, lihat [ARSITEKTUR.md](./ARSITEKTUR.md).

## 1. Cara membaca repositori ini

Backend Next.js, antarmuka Website Portal Admin, skema database Supabase, dan aplikasi Android native berada di satu repositori:

| Folder | Tanggung jawab |
| :--- | :--- |
| `src/app/admin/` dan `src/components/` | Halaman dan komponen Website Portal Admin (khusus browser). |
| `src/app/api/` | Endpoint REST server-side untuk autentikasi, admin, guru, dan wali murid. |
| `src/lib/` | Logika murni yang dipakai ulang dan diuji unit (`attendance-rules.ts`, `parent-registration.ts`, `student-admin.ts`, `admin-overview-cache.ts`, `fcm.ts`, `rate-limit.ts`, `server-attendance.ts`, `server-parent.ts`, `platform-guard.ts`, `whatsapp.ts`). |
| `src/lib/supabase/` | Pembuat klien Supabase (`client.ts`, `server.ts`) dan penjaga peran (`auth-guard.ts`). |
| `src/proxy.ts` | Filter awal ringan untuk memisahkan rute browser dan aplikasi Android sebelum handler berjalan. |
| `supabase/migrations/` | 13 file migrasi SQL berurutan yang menjadi sumber kebenaran skema, indeks, trigger, dan RLS. |
| `android/app/src/main/java/.../absensi/` | Aplikasi Android native Kotlin + Jetpack Compose (`data/` untuk model, API, repository, dan DataStore; `ui/screens/` untuk guru; `ui/screens/parent/` untuk wali murid; `util/` untuk FCM messaging service, notifikasi pop-up/sistem, cetak kartu, dan normalisasi nomor HP). |
| `tests/` | Unit test Vitest untuk aturan absensi, AI, aktivasi wali murid, cache admin, ekspor, FCM, peran guru, dan rate limit. |

Jika baru masuk ke proyek ini, mulai dari [platform-guard.ts](../src/lib/platform-guard.ts), [auth-guard.ts](../src/lib/supabase/auth-guard.ts), dan [MainActivity.kt](../android/app/src/main/java/id/sch/sdn1/absensi/MainActivity.kt).

## 2. Model mental tiga peran

Satu backend melayani tiga peran yang terpisah penuh:

| Peran | Klien | Mekanisme sesi | Bukti peran di server |
| :--- | :--- | :--- | :--- |
| Admin sekolah | Browser web | Cookie Supabase HTTP-only | Baris pada `public.admin_users` |
| Guru | Android `JejakHadirApp/2.0` | Header `Authorization: Bearer <jwt>` | Baris pada `public.teachers` |
| Wali murid | Android `JejakHadirApp/2.0` | Header `Authorization: Bearer <jwt>` | Baris pada `public.parent_users` |

Ada dua lapis pemisahan yang bekerja berbeda:

1. `src/proxy.ts` dan `platform-guard.ts` hanya membaca string `User-Agent` dan memeriksa prefix path (`startsWith`). Proses ini stateless tanpa database atau jaringan, untuk menghentikan request salah kanal sebelum memanggil Supabase Auth. Rute `/`, `/login`, `/app-only`, `/api/auth/*`, `/api/me`, dan aset statis tidak masuk `config.matcher`.
2. Keamanan sebenarnya berada di `src/lib/supabase/auth-guard.ts` dan kebijakan RLS PostgreSQL. Karena `User-Agent` bisa diubah klien HTTP, server selalu memverifikasi JWT dan baris akun di tabel peran (`admin_users`, `teachers`, atau `parent_users`).

## 3. Alur hidup request dari ujung ke ujung

### Scan barcode oleh guru
1. Guru memindai kartu siswa di [ScannerScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/ScannerScreen.kt) memakai CameraX dan ML Kit.
2. `ApiClient.kt` mengirim `POST /api/attendance/scan` dengan header `User-Agent: JejakHadirApp/2.0 (Android Native)` dan `Authorization: Bearer <accessToken>`.
3. `src/proxy.ts` meloloskan request karena `User-Agent` cocok dengan saluran Android.
4. `requireAuthenticatedTeacher()` memvalidasi JWT dan memastikan `auth.uid()` ada di `public.teachers`.
5. Handler memeriksa rate limit per user (`120` req / `60s`), memvalidasi format barcode (`parseStudentBarcode`), memverifikasi akses `classId`, mencari siswa aktif di `school_class_id`, memastikan sesi harian ada, lalu menyimpan log di `attendance_logs`.

### Pengajuan dan persetujuan izin wali murid
1. Wali murid mengirim form sakit (`S`) atau izin (`I`) dari [ParentLeaveScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/parent/ParentLeaveScreen.kt) ke `POST /api/parent/leave-requests`.
2. `requireAuthenticatedParent()` memeriksa saluran Android dan baris `public.parent_users`. Server memvalidasi tanggal (tidak boleh sebelum hari ini WIB), status (`S`/`I`), panjang alasan (5 sampai 300 karakter), dan menolak bila tanggal tersebut sudah berstatus `APPROVED`.
3. Server menyimpan pengajuan untuk `student_id` milik akun wali tersebut dan `school_class_id` aktif anak.
4. Wali kelas menerima push notification FCM pengajuan izin baru melalui [JejakMessagingService.kt](../android/app/src/main/java/id/sch/sdn1/absensi/util/JejakMessagingService.kt) dan melihat antrean `PENDING` di [DashboardScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/DashboardScreen.kt).
5. Saat wali kelas menekan Setujui, `PATCH /api/leave-requests/[id]` memverifikasi peran `HOMEROOM` dari `school_class_id` siswa, mengubah status menjadi `APPROVED`, melakukan upsert `attendance_logs` pada sesi wali kelas di tanggal terkait (`input_method = 'MANUAL'`), lalu mengirim push status ke wali murid lewat `after()`.

### Push notification Android (FCM)
1. Saat login berhasil di [MainActivity.kt](../android/app/src/main/java/id/sch/sdn1/absensi/MainActivity.kt), aplikasi meminta izin `POST_NOTIFICATIONS` (khusus Android 13+), lalu memanggil `JejakMessagingService.syncToken(...)` untuk mengunggah token FCM ke `POST /api/devices/token`.
2. Ketika scan baru, absen manual, pengajuan izin, keputusan izin, atau pengumuman disimpan, handler Next.js memanggil helper di [fcm.ts](../src/lib/fcm.ts) di dalam `after()` agar tidak memperlambat respons HTTP.
3. Server mengirim pesan FCM HTTP v1 berisikan `notification` dan `data` (`android.priority: "HIGH"`) ke channel `jejak_attendance` atau `jejak_school`, lalu menghapus token yang membalas `UNREGISTERED` atau `NOT_FOUND`.
4. Di Android, pesan tampil sebagai banner pop-up COUI di atas layar saat aplikasi terbuka, atau sebagai notifikasi heads-up OS saat aplikasi di latar belakang atau ditutup. Saat logout, `JejakMessagingService.unregisterAndClear(...)` memanggil `DELETE /api/devices/token` sebelum sesi ditutup.

### Memuat ringkasan Website Admin
1. [admin/page.tsx](../src/app/admin/page.tsx) memanggil `GET /api/admin/overview?date=...&range=...` saat dibuka, saat tab kembali fokus, dan tiap 25 detik lewat `useAutoSync`.
2. `requireAdminUser()` menolak request bila berasal dari klien Android atau bukan anggota `public.admin_users`.
3. `getOrLoadAdminOverview()` di [admin-overview-cache.ts](../src/lib/admin-overview-cache.ts) menyimpan cache in-memory selama 15 detik, menggabungkan request paralel untuk key yang sama ke satu query Supabase, dan mengabaikan penyimpanan bila terjadi invalidasi di tengah jalan (`cacheGeneration`).
4. Respons memakai `Cache-Control: private, no-store` dan header `X-Overview-Cache` (`HIT`, `MISS`, atau `BYPASS`). Parameter `?fresh=1` melewati cache.

## 4. Aturan keamanan yang tidak boleh dilanggar

1. Satu kelas hanya memiliki satu wali kelas (`uq_teacher_classes_single_homeroom`). Guru tidak boleh menetapkan sendiri baris `HOMEROOM` lewat `POST /api/classes`, `POST /api/auth/register` pada kelas yang sudah terisi, maupun PostgREST langsung.
2. Klien `authenticated` tidak boleh mengubah kolom identitas di `public.teachers` (`email_prefix`, `email`, `role_type`, `is_default_password`). Setelah migrasi `202612260002`, grant `UPDATE` dibatasi ke `name`, `school_name`, `phone_number`, dan `late_cutoff_time`. Perubahan `is_default_password` selalu dilakukan di server memakai `createServiceRoleSupabaseClient()`.
3. Username diisolasi per portal (`admin_users`, `teachers`, `parent_users`). Jangan menghapus filter portal pada `POST /api/auth/login`.
4. Fungsi `public.resolve_login_email` hanya boleh dieksekusi oleh `service_role`. Jangan beri hak `EXECUTE` ke `anon` atau `authenticated`.
5. Logout Android (`POST /api/auth/logout`) harus mencabut token Bearer di server melalui `adminClient.auth.admin.signOut(token, "local")`.
6. Endpoint `/api/parent/*` hanya boleh membaca data milik `parent.student_id` dengan projection kolom eksplisit. Email guru dan data siswa lain tidak boleh dikirim ke klien wali murid.
7. Kredensial privat Firebase (`FIREBASE_PRIVATE_KEY` dan file `*firebase-adminsdk*.json`) serta `android/app/google-services.json` tidak boleh di-commit ke Git dan harus selalu diabaikan oleh `.gitignore`.

## 5. Resep menambah fitur baru dengan aman

### Menambah endpoint API baru
1. Tentukan peran pemiliknya: admin, guru, atau wali murid.
2. Pilih guard dari `src/lib/supabase/auth-guard.ts` (`requireAdminUser`, `requireAuthenticatedTeacher`, atau `requireAuthenticatedParent`).
3. Tambahkan prefix route ke daftar di [platform-guard.ts](../src/lib/platform-guard.ts) dan ke `config.matcher` di [src/proxy.ts](../src/proxy.ts).
4. Untuk endpoint auth atau endpoint berat, tambahkan pemeriksaan `checkRateLimit` dari [rate-limit.ts](../src/lib/rate-limit.ts).
5. Validasi seluruh input di helper murni di `src/lib/` agar mudah diuji dengan Vitest.
6. Jika endpoint admin mengubah data siswa, penugasan kelas, atau profil guru yang tampil di ringkasan `/admin`, panggil `invalidateAdminOverviewCache()` setelah mutasi berhasil.
7. Untuk respons yang memuat data pribadi, kirim `Cache-Control: private, no-store`.

### Menambah migrasi database Supabase
1. Buat file baru di `supabase/migrations/` dengan prefix tanggal berurutan (`YYYYMMDDNNNN_deskripsi.sql`).
2. Untuk setiap tabel baru, langsung aktifkan `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`, jalankan `REVOKE ALL ... FROM anon, authenticated;`, lalu berikan `GRANT` minimum yang diperlukan (bila memungkinkan per kolom).
3. Tambahkan `SET search_path = ''` pada fungsi `SECURITY DEFINER`, lalu `REVOKE ALL ON FUNCTION ... FROM PUBLIC`.
4. Jika hak tulis kolom diperketat, alihkan mutasi server terkait ke `createServiceRoleSupabaseClient()` setelah validasi peran.
5. Perbarui daftar migrasi di [ARSITEKTUR.md](./ARSITEKTUR.md).

### Menambah layar baru di aplikasi Android
1. Tambahkan data class `@Serializable` di [Models.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/model/Models.kt) dengan `@SerialName` sesuai snake_case JSON server.
2. Daftarkan endpoint Retrofit di [JejakHadirApi.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/remote/JejakHadirApi.kt).
3. Bungkus pemanggilan di [AttendanceRepository.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/repository/AttendanceRepository.kt) memakai `safeCall(...)`. Jika menambah cache di memori, bersihkan juga di `clearAllCaches()`.
4. Simpan layar guru di `ui/screens/` dan layar wali murid di `ui/screens/parent/`.
5. Gunakan token warna dari `JejakColors` dan `LightColorScheme` di [Theme.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/theme/Theme.kt) supaya warna default Material 3 tidak bocor ke dialog atau chip.
6. Jika menambah method ke interface `TokenStorage`, perbarui juga `InMemoryTokenStorage` di [NetworkAndHelpersTest.kt](../android/app/src/test/java/id/sch/sdn1/absensi/NetworkAndHelpersTest.kt).

## 6. Menyiapkan environment, migrasi, dan rilis

1. Salin `.env.example` menjadi `.env.local` dan atur variabel yang sama di Vercel Environment Variables (`SUPABASE_SERVICE_ROLE_KEY`, `TEACHER_REGISTRATION_CODE`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`). Jangan beri prefix `NEXT_PUBLIC_` pada variabel server-side tersebut.
2. Pastikan siswa yang wali muridnya akan melakukan aktivasi sudah memiliki `students.parent_wa_number` yang valid, dan pastikan `android/app/google-services.json` tersedia lokal saat build APK.
3. Deploy aplikasi web dan rilis APK Android terbaru terlebih dahulu, lalu jalankan migrasi `202612260002_remove_wa_notifications.sql` sesudah versi lama tidak lagi aktif. (Untuk environment baru, jalankan seluruh 13 migrasi dari `202612150001` sampai `202612260003` secara berurutan.)
4. Jalankan verifikasi sebelum push atau deploy:

```powershell
$env:VITE_CONFIG_NATIVE_IGNORE_WARNING="true"
npm test
npm run lint
npx tsc --noEmit
npm run build
```

Untuk verifikasi Android:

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
| Endpoint login, daftar, AI, atau scan mengembalikan `429` | Terkena rate limit in-memory di `src/lib/rate-limit.ts` (sering terjadi bila banyak pengguna berbagi satu Wi-Fi sekolah). | Tunggu sesuai header `Retry-After`, atau sesuaikan batas / key di route terkait. |
| Request ke `/api/parent/*` atau `/api/attendance/*` mengembalikan `403` | Diakses dari browser tanpa `User-Agent: JejakHadirApp/`, atau akun berbeda peran dengan menu login. | Gunakan aplikasi Android dan pilih menu login sesuai akun (Guru atau Wali Murid). |
| Aktivasi wali murid gagal dengan pesan NIS/WA tidak cocok | `students.parent_wa_number` masih kosong atau berbeda dengan yang dicatat sekolah. | Minta wali kelas atau admin mengisi nomor HP/WA orang tua di data siswa lebih dulu. |
| Pendaftaran guru `HOMEROOM` ditolak `409` | Kelas tersebut sudah memiliki wali kelas. | Ubah penugasan lewat admin bila perlu pergantian wali kelas. |
| Notifikasi push tidak muncul saat aplikasi ditutup | Izin `POST_NOTIFICATIONS` belum aktif (Android 13+), app di-Force Stop, env var `FIREBASE_*` belum lengkap di Vercel, atau ROM pabrikan menahan pop-up. | Cek izin notifikasi HP, pastikan `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, dan `FIREBASE_PRIVATE_KEY` aktif di Vercel serta migrasi `202612260003` sudah berjalan. |
| Perubahan data di `/admin` belum terlihat selama beberapa detik | Terkena cache in-memory 15 detik pada `GET /api/admin/overview`. | Tunggu TTL habis atau panggil dengan `?fresh=1`. |
| Build Android lokal gagal dengan `JAVA_HOME is not set` | Terminal Windows belum menunjuk ke JDK. | Set `$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"` sebelum menjalankan `.\gradlew.bat`. |

## 8. Rujukan terkait

- [ARSITEKTUR.md](./ARSITEKTUR.md): referensi versi paket, diagram arsitektur, ERD, 13 migrasi SQL, dan katalog endpoint API.
- [PANDUAN_PENGGUNAAN.md](./PANDUAN_PENGGUNAAN.md): panduan operasional harian untuk pengguna sekolah.
- [README.md](../README.md): ringkasan proyek dan perintah mulai cepat.
- Folder [tests/](../tests): unit test aturan absensi, aktivasi wali murid, cache admin, AI, ekspor, FCM, peran guru, dan rate limit.
