# Arsitektur Sistem Jejak Absen

Dokumen ini menjelaskan arsitektur teknis repositori Jejak Absen (`absensi-sd`), mencakup aplikasi web Next.js, aplikasi Android native Kotlin + Jetpack Compose untuk guru dan wali murid, pemisahan akses antar saluran, skema database PostgreSQL Supabase beserta RLS, mekanisme notifikasi pop-up Android, katalog API, rate limiting, dan panduan deploy.

## 1. Stack teknologi dan versi inti

Versi diambil dari [package.json](../package.json), [android/build.gradle](../android/build.gradle), dan [android/app/build.gradle](../android/app/build.gradle):

| Lapisan | Paket / Teknologi | Versi | Fungsi |
| :--- | :--- | :--- | :--- |
| Fullstack web | `next` (App Router + Turbopack + `standalone`), `react`, `typescript` | `16.5.2` / `19.3.1` / `6.0.3` | Website Portal Admin dan seluruh REST API server-side. |
| Styling web | `tailwindcss`, `lucide-react`, `@material/material-color-utilities` | `4.3.5` / `1.92.0` / `0.4.0` | Sistem tema dan komponen UI web responsif. |
| Database dan auth | `@supabase/ssr`, `@supabase/supabase-js` | `0.12.7` / `2.120.1` | Autentikasi Supabase (cookie untuk web, Bearer JWT untuk Android), RPC login khusus `service_role`, dan RLS per peran. |
| Android native | AGP, Kotlin Compose & Serialization plugin, Compose BOM | `9.4.1` / `2.3.0` / `2026.12.00` | Aplikasi Android native (`minSdk = 26`, `compileSdk = 37` minor `1`, `targetSdk = 36`, `versionName = 1.0.0`, `versionCode = 4`). |
| Jaringan dan background Android | `okhttp`, `retrofit`, `kotlinx-serialization-json`, `datastore-preferences`, `work-runtime-ktx` | `4.12.0` / `2.11.0` / `1.8.1` / `1.1.4` / `2.10.1` | Klien REST ke `https://jejak-absen.vercel.app` dengan interceptor token, auto-refresh, dan polling notifikasi latar belakang. |
| Kamera dan barcode | `camera-*`, `com.google.mlkit:barcode-scanning`, `com.google.zxing:core` | `1.4.2` / `17.3.0` / `3.5.3` | Scan barcode `QR Code` / `Code 128` di perangkat dan pembuatan gambar kartu barcode siswa. |
| Ekspor laporan | `exceljs`, `jspdf`, `jspdf-autotable` | `4.4.0` / `4.2.1` / `5.0.9` | Pembuatan file `.xlsx` dan `.pdf` di server. |
| Testing dan lint | `vitest`, `eslint`, `eslint-config-next`, `junit`, `mockwebserver` | `5.1.2` / `10.17.0` / `16.5.2` / `4.13.2` / `4.12.0` | Pengujian unit web, lint, dan pengujian unit Android. |

## 2. Diagram arsitektur tingkat tinggi

```mermaid
flowchart LR
    subgraph ClientChannels ["Saluran klien"]
        Browser["Browser Web Admin\n(UA browser standar)"]
        Apk["Android App (Guru & Wali Murid)\n(UA JejakHadirApp/2.0)"]
    end

    WAF["Vercel Firewall WAF\n(opsional lintas instance)"]

    subgraph NextServer ["Next.js 16 Server (Vercel sin1 / Docker)"]
        Direct["Rute tanpa proxy.ts\n/, /login, /app-only,\n/api/auth/*, /api/me"]
        Proxy["src/proxy.ts + platform-guard.ts\n(cek string stateless)"]
        RateLimit["src/lib/rate-limit.ts\n(in-memory per instance)"]
        AdminHandlers["Portal Admin\n/admin, /api/admin/*"]
        TeacherHandlers["Teacher API\n/api/attendance/*, /api/students*,\n/api/leave-requests*, /api/export/*,\n/api/ai/*, /api/settings"]
        ParentHandlers["Parent API\n/api/parent/*"]
    end

    subgraph SupabaseCloud ["Supabase PostgreSQL + Auth"]
        SupaAuth["auth.users + RPC\nresolve_login_email (service_role)\nis_school_admin & is_parent_user"]
        DbTables["Tabel + RLS\nschool_classes, teachers, teacher_classes,\nstudents, attendance_sessions, attendance_logs,\nparent_users, leave_requests,\nschool_announcements, admin_users"]
    end

    Browser --> WAF
    Apk --> WAF
    WAF --> Direct
    WAF --> Proxy
    Direct --> RateLimit
    TeacherHandlers --> RateLimit

    Proxy -->|"ANDROID_APP + path admin -> /login / 403"| AdminHandlers
    Proxy -->|"WEB + path guru -> /app-only / 403"| TeacherHandlers
    Proxy -->|"WEB + path wali -> 403"| ParentHandlers

    Direct --> SupaAuth
    AdminHandlers --> DbTables
    TeacherHandlers --> DbTables
    ParentHandlers --> DbTables
```

## 3. Pemisahan saluran dan peran

1. Aplikasi Android di [android/app/build.gradle](../android/app/build.gradle) menetapkan `BuildConfig.API_BASE_URL` ke `https://jejak-absen.vercel.app` dan `BuildConfig.APP_USER_AGENT` ke `JejakHadirApp/2.0 (Android Native)`.
2. Guard route Next.js 16 di [src/proxy.ts](../src/proxy.ts) dan [src/lib/platform-guard.ts](../src/lib/platform-guard.ts) memisahkan jalur UX antar platform memakai cek string stateless (`User-Agent` dan prefix path) tanpa query database atau panggilan jaringan:
   - Browser biasa yang membuka `/dashboard`, `/scanner`, `/students`, `/history`, atau `/settings` diarahkan ke `/app-only`. Panggilan ke API guru atau API wali murid (`/api/parent/*`) ditolak `403`.
   - Klien `JejakHadirApp/` yang mengakses `/admin` atau `/api/admin/*` dialihkan ke `/login` atau ditolak `403`.
   - Rute `/`, `/login`, `/app-only`, `/api/auth/*`, `/api/me`, dan aset statis tidak masuk `config.matcher`, jadi langsung diteruskan ke handler.
   - Karena `User-Agent` dapat dipalsukan dari klien HTTP, batas keamanan sebenarnya tetap dijaga oleh RBAC server dan RLS Supabase.
3. Guard autentikasi dan peran di [auth-guard.ts](../src/lib/supabase/auth-guard.ts) membedakan tiga akun:
   - `requireAdminUser()`: khusus browser dan harus terdaftar di `public.admin_users`.
   - `requireAuthenticatedTeacher()`: khusus `JejakHadirApp/`, bukan admin, dan wajib punya baris di `public.teachers`.
   - `requireAuthenticatedParent()`: khusus `JejakHadirApp/` dan wajib punya baris di `public.parent_users`.
4. Aplikasi Android memakai header `Authorization: Bearer <accessToken>` yang diperbarui otomatis lewat `/api/auth/refresh` ([ApiClient.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/remote/ApiClient.kt)). Saat logout, `POST /api/auth/logout` mencabut sesi token Bearer di Supabase Auth lewat `adminClient.auth.admin.signOut(token, "local")`.
5. `POST /api/auth/login` membatasi pencarian username per portal (`!isAndroidApp` ke `admin_users`, `expectedRole = TEACHER` ke `teachers`, `expectedRole = PARENT` ke `parent_users`). Bila peran akun tidak cocok dengan menu login yang dipilih, sesi langsung ditutup dan server mengembalikan `403`.

## 4. Alur pendaftaran, izin, dan notifikasi pop-up Android

### Pendaftaran guru baru ke Website Admin
- `POST /api/auth/register` ([register/route.ts](../src/app/api/auth/register/route.ts)) memvalidasi kode registrasi sekolah (`timingSafeEqual`, fail-closed `503` bila belum diatur), menolak duplikasi email secara global (dan duplikasi username dalam tabel `teachers`), serta menolak pendaftaran `HOMEROOM` bila kelas sudah memiliki wali kelas (`409`).
- Jika insert `teachers` atau `teacher_classes` gagal, user Auth yang baru dibuat dihapus kembali.
- Trigger `trg_sync_teacher_class_school_class` mengisi `school_class_id` dan membuat baris baru di `school_classes` bila nama kelas belum ada.
- Website Admin ([admin/page.tsx](../src/app/admin/page.tsx)) menyegarkan `/api/admin/overview` lewat `useAutoSync` ([useAutoSyncTick.ts](../src/hooks/useAutoSyncTick.ts)) saat tab kembali aktif dan tiap 25 detik.

### Aktivasi mandiri wali murid (1 akun = 1 anak)
- `POST /api/auth/register-parent` ([register-parent/route.ts](../src/app/api/auth/register-parent/route.ts)) memverifikasi keunikan email di seluruh tabel akun dan keunikan username di `parent_users`, lalu mencocokkan NIS aktif dengan `students.parent_wa_number` memakai `phonesMatch()` ([parent-registration.ts](../src/lib/parent-registration.ts)).
- Jika `students.parent_wa_number` kosong atau tidak cocok, server mengembalikan pesan generik agar NIS tidak mudah ditebak.
- Setelah masuk, seluruh endpoint `/api/parent/*` memakai `createServiceRoleSupabaseClient()` sesudah `requireAuthenticatedParent()` memverifikasi kepemilikan `parent_users.user_id` dan `student_id`, dengan projection kolom eksplisit sehingga email guru dan data siswa lain tidak dikirim ke wali murid.

### Alur pengajuan sakit/izin
1. Wali murid mengirim form dari tab Izin (`POST /api/parent/leave-requests`) untuk tanggal hari ini atau mendatang (`S` atau `I`, keterangan 5 sampai 300 karakter). Pengajuan yang sudah `APPROVED` tidak bisa ditimpa.
2. Wali kelas melihat antrean `PENDING` di `DashboardScreen.kt` (`GET /api/leave-requests`).
3. Saat wali kelas menyetujui (`PATCH /api/leave-requests/[id]` dengan `action: "APPROVE"`), server memperbarui status pengajuan dan langsung melakukan upsert `attendance_logs` pada sesi `HOMEROOM` di tanggal terkait (`input_method = 'MANUAL'`).

### Notifikasi pop-up dan notifikasi sistem Android (tanpa Firebase)
Komponen notifikasi terdiri dari [SystemNotifier.kt](../android/app/src/main/java/id/sch/sdn1/absensi/util/SystemNotifier.kt), [NotificationPollWorker.kt](../android/app/src/main/java/id/sch/sdn1/absensi/util/NotificationPollWorker.kt), dan [ic_stat_notification.xml](../android/app/src/main/res/drawable/ic_stat_notification.xml), dengan izin `POST_NOTIFICATIONS` di [AndroidManifest.xml](../android/app/src/main/AndroidManifest.xml).

- **Saat aplikasi di depan (foreground):** `MainActivity.kt` menjalankan loop coroutine `repeatOnLifecycle(Lifecycle.State.STARTED)` yang memanggil `NotificationPollWorker.pollOnce(...)` segera saat login lalu setiap 15 detik. Event baru muncul sebagai banner pop-up COUI di bagian atas layar dan hilang otomatis setelah 4,5 detik (atau saat diketuk).
- **Saat aplikasi di latar belakang atau ditutup:** `WorkManager` menjalankan `PeriodicWorkRequest` tiap 15 menit (batas minimum Android OS) saat jaringan tersedia. Event baru dikirim sebagai notifikasi heads-up Android (`IMPORTANCE_HIGH`, `PRIORITY_HIGH`, getar dan suara default) lewat dua channel: `jejak_attendance` (Presensi & Izin) dan `jejak_school` (Pengumuman Sekolah).
- **Pencegahan spam:** ID event disimpan di `SharedPreferences` (`jejak_notif_seen`, dibatasi 150 entri terbaru). Pengecekan pertama untuk sesi baru hanya mencatat ID yang sudah ada tanpa memunculkan pop-up riwayat lama. Saat logout, worker dibatalkan dan daftar ID dibersihkan.
- **Event yang dipantau:**
  - Wali murid: log presensi anak (`att:{id}:{status}`), perubahan status izin menjadi `APPROVED`/`REJECTED` (`lr:{id}:{reviewStatus}`), dan pengumuman sekolah (`ann:{id}`).
  - Guru: pengajuan izin baru berstatus `PENDING` di kelas yang diampu (`tlr:{id}`).
- **Batas arsitektur:** polling tanpa Firebase tidak bisa mengirim push detik itu juga ketika aplikasi ditutup atau tertahan Doze mode. Bila kebutuhan push instan saat aplikasi tertutup muncul nanti, integrasi Firebase Cloud Messaging (FCM) tetap diperlukan.

### Penghapusan notifikasi WhatsApp otomatis
Integrasi WA Gateway, `wa_mode`, `wa_status`, `server-wa.ts`, dan semua tautan `wa.me` telah dihapus karena wali murid memakai aplikasi yang sama. Kolom nomor HP (`students.parent_wa_number`, `parent_users.phone_number`, dan `teachers.phone_number`) tetap dipertahankan untuk verifikasi aktivasi akun wali murid dan info kontak.

## 5. Arsitektur database dan keamanan RLS (Supabase PostgreSQL)

Skema tersusun dalam 12 file migrasi berurutan di [supabase/migrations/](../supabase/migrations):
1. `202612150001_absensi_sd_schema.sql`: tabel inti `teachers`, `teacher_private_settings`, `teacher_classes`, `students`, `attendance_sessions`, dan `attendance_logs` beserta RLS awal.
2. `202612160001_username_login_security.sql`: penutupan akses anonim direktori guru dan RPC `resolve_login_email`.
3. `202612160002_clear_dummy_students.sql`: pembersihan data siswa dummy awal.
4. `202612160003_school_sync_and_admin.sql`: tabel `school_classes`, `admin_users`, trigger `trg_sync_teacher_class_school_class`, fungsi `is_school_admin()`, dan policy sinkronisasi kelas.
5. `202612160004_unify_both_teacher_classes.sql`: trigger `trg_sync_teacher_role_from_classes` untuk menyinkronkan `teachers.role_type`.
6. `202612170001_separate_both_teacher_classes.sql`: pemisahan penugasan `HOMEROOM` dan `SUBJECT` menjadi baris `teacher_classes` terpisah.
7. `202612180001_student_lifecycle_sync.sql`: indeks `idx_attendance_logs_student_teacher` dan policy `students_select_class_or_admin` agar nama/NIS siswa historis tetap terbaca sesudah mutasi atau keluar sekolah.
8. `202612190001_perf_indexes.sql`: indeks tambahan untuk query absensi.
9. `202612240001_parent_portal_and_leave_requests.sql`: kolom `teachers.phone_number`, tabel `parent_users` (`UNIQUE (student_id)`), `leave_requests`, `school_announcements`, helper `is_parent_user()`, dan perluasan `resolve_login_email`.
10. `202612240002_security_hardening.sql`: partial unique index `uq_teacher_classes_single_homeroom`, penguncian mutasi baris `HOMEROOM` khusus admin, grant kolom terbatas pada `public.teachers`, dan pencabutan akses publik `resolve_login_email` agar hanya bisa dieksekusi `service_role`.
11. `202612260001_portal_scoped_usernames.sql`: menghapus trigger `prevent_admin_username_shadow` sehingga admin, guru, dan wali murid dapat memakai username tampilan masing-masing selama email Auth tetap unik secara global; pencarian login dipersempit per portal di `/api/auth/login`.
12. `202612260002_remove_wa_notifications.sql`: menghapus tabel `teacher_private_settings`, kolom `teachers.wa_mode`, kolom `attendance_logs.wa_status`, dan tipe `wa_notify_status`, lalu memperbarui grant `UPDATE` kolom `public.teachers` menjadi `(name, school_name, phone_number, late_cutoff_time)`. Jalankan migrasi ini setelah kode web dan APK Android terbaru terpasang.

### Diagram relasi entitas (ERD)

```mermaid
erDiagram
    school_classes {
        uuid id PK
        text class_key UK
        text class_name
        smallint grade_level
    }
    teachers {
        uuid id PK
        text name
        text email_prefix UK
        text email UK
        teacher_role role_type
        text homeroom_class_name
        smallint homeroom_grade
        text phone_number
        text late_cutoff_time
        boolean is_default_password
        timestamptz created_at
    }
    teacher_classes {
        uuid id PK
        uuid teacher_id FK
        uuid school_class_id FK
        smallint grade_level
        text class_name
        text subject_name
        session_context context_type
    }
    students {
        uuid id PK
        uuid school_class_id FK
        smallint grade_level
        text nis
        text full_name
        text barcode_value UK
        barcode_format barcode_format
        text parent_name
        text parent_wa_number
        boolean is_active
    }
    parent_users {
        uuid user_id PK
        uuid student_id UK
        text username UK
        text email UK
        text full_name
        text phone_number
        boolean is_default_password
        timestamptz created_at
    }
    leave_requests {
        uuid id PK
        uuid parent_id FK
        uuid student_id FK
        uuid school_class_id FK
        date request_date
        attendance_status status
        text reason
        text review_status
        uuid reviewed_by_teacher_id FK
        text review_note
        timestamptz reviewed_at
    }
    school_announcements {
        uuid id PK
        text title
        text body
        text category
        uuid target_school_class_id FK
        uuid created_by_admin_id FK
        uuid created_by_teacher_id FK
        boolean is_pinned
        timestamptz published_at
    }
    attendance_sessions {
        uuid id PK
        uuid teacher_id FK
        uuid class_id FK
        date session_date
        session_context context_type
    }
    attendance_logs {
        uuid id PK
        uuid teacher_id FK
        uuid session_id FK
        uuid student_id FK
        attendance_status status
        timestamptz recorded_at
        input_method input_method
        text note
    }
    admin_users {
        uuid user_id PK
        text username UK
        text email UK
        text full_name
        text school_name
    }

    school_classes ||--o{ teacher_classes : "menautkan kelas"
    school_classes ||--o{ students : "daftar siswa bersama"
    school_classes ||--o{ leave_requests : "antrean wali kelas"
    school_classes ||--o{ school_announcements : "target opsional"
    teachers ||--o{ teacher_classes : "mengampu"
    teachers ||--o{ attendance_sessions : "sesi pribadi"
    teachers ||--o{ attendance_logs : "log pribadi"
    teachers ||--o{ leave_requests : "meninjau"
    teacher_classes ||--o{ attendance_sessions : "konteks sesi"
    attendance_sessions ||--o{ attendance_logs : "berisi"
    students ||--o{ attendance_logs : "memiliki"
    students ||--o| parent_users : "1 anak = 1 akun"
    students ||--o{ leave_requests : "pengajuan izin"
    parent_users ||--o{ leave_requests : "mengirim"
```

## 6. Katalog endpoint API dan rate limit

Rate limiter in-memory di [rate-limit.ts](../src/lib/rate-limit.ts) menyimpan hitungan fixed-window per instance serverless (maksimal `5_000` bucket) dan mengembalikan `429` dengan header `Retry-After`.

### Autentikasi dan profil
- `POST /api/auth/login` (`10` req / `60s` per IP): resolusi username per portal (`admin_users`, `teachers`, `parent_users`), cek peran dan `expectedRole`, dan keluarkan token sesi untuk klien Android.
- `POST /api/auth/register` (`5` req / `10m` per IP): pendaftaran mandiri guru khusus Android dengan kode sekolah dan perlindungan slot `HOMEROOM`.
- `POST /api/auth/register-parent` (`5` req / `10m` per IP): aktivasi mandiri wali murid khusus Android dengan verifikasi `NIS` aktif dan `parent_wa_number`.
- `POST /api/auth/refresh`: pembaruan JWT Supabase untuk klien Android (`TEACHER` atau `PARENT`, menolak `ADMIN`).
- `POST /api/auth/logout`: mencabut sesi Bearer Android di server Supabase Auth atau menutup sesi cookie browser admin.
- `POST /api/auth/change-password`: verifikasi sandi lama, ganti sandi, dan set `is_default_password = false` lewat `service_role`.
- `GET /api/me`: profil sesuai peran (`ADMIN`, `TEACHER`, atau `PARENT`).

### Portal Website Admin (khusus browser admin)
- `GET /api/admin/overview?date=YYYY-MM-DD&range=7|14|30&fresh=1`: ringkasan sekolah, daftar guru, kelas dan siswa aktif/nonaktif, serta grafik trafik melalui [admin-reports.ts](../src/lib/admin-reports.ts). Cache in-memory 15 detik (`admin-overview-cache.ts`) per `admin.user_id`, tanggal, dan rentang, dengan header `Cache-Control: private, no-store` dan `X-Overview-Cache` (`HIT`, `MISS`, atau `BYPASS`).
- `GET /api/admin/teacher-attendance?teacherId=...&classId=...&date=YYYY-MM-DD`: detail kehadiran siswa dari guru terpilih.
- `POST /api/admin/students` dan `PATCH/DELETE /api/admin/students/[id]`: tambah, edit, pindah kelas, tandai keluar, atau aktifkan ulang siswa ([student-admin.ts](../src/lib/student-admin.ts)). Mutasi sukses memanggil `invalidateAdminOverviewCache()`.
- `PATCH /api/admin/teachers/[id]/credentials`: ubah username dan/atau reset sandi guru, lalu memanggil `invalidateAdminOverviewCache()`.
- `GET /api/admin/parents` dan `GET/PATCH/DELETE /api/admin/parents/[id]`: daftar, detail, ubah username, reset sandi, atau hapus akun wali murid.
- `GET/POST /api/admin/announcements` dan `DELETE /api/admin/announcements/[id]`: kelola pengumuman sekolah.
- `GET /api/admin/export/excel` dan `GET /api/admin/export/pdf`: ekspor `.xlsx` dan `.pdf`.

### Aplikasi Android guru (khusus klien `JejakHadirApp/`)
- `GET/POST /api/classes`: daftar kelas ampuannya dan penambahan kelas `SUBJECT` mandiri (`HOMEROOM` ditolak `403`).
- `GET/POST /api/students` dan `PATCH/DELETE /api/students/[id]`: kelola siswa kelas dan barcode statis `STD:<NIS>`.
- `GET /api/attendance/today` dan `GET /api/attendance/history`: data absensi harian dan riwayat bulanan guru.
- `POST /api/attendance/scan` (`120` req / `60s` per user) dan `POST /api/attendance/manual`: catat presensi scan kamera atau input manual (`H`, `T`, `S`, `I`, `A`).
- `GET /api/leave-requests` dan `PATCH /api/leave-requests/[id]`: daftar dan tinjauan pengajuan sakit/izin oleh wali kelas.
- `PATCH /api/settings`: kelola `name`, `school_name`, `phone_number` (nomor HP/WA guru), dan `late_cutoff_time`.
- `GET /api/export/excel` dan `GET /api/export/pdf`: ekspor rekap bulanan guru.
- `POST /api/ai/summary` (`6` req / `60s` per user): ringkasan naratif bulanan via MaikaVerse ([server-ai.ts](../src/lib/server-ai.ts)).

### Aplikasi Android wali murid (khusus klien `JejakHadirApp/`)
- `GET /api/parent/dashboard?date=YYYY-MM-DD`: profil anak, status kehadiran hari ini per wali kelas dan guru bidang, status izin hari ini, dan 3 pengumuman terbaru.
- `GET /api/parent/history?month=M&year=Y`: ringkasan persentase serta daftar log bulanan milik anak terkait.
- `GET/POST /api/parent/leave-requests`: riwayat dan pengiriman pengajuan sakit/izin ke wali kelas.
- `GET /api/parent/info`: daftar kontak guru kelas (termasuk nomor HP bila sudah diisi) dan pengumuman sekolah.

### Modul utama kode sumber
- Web admin: [src/app/admin/page.tsx](../src/app/admin/page.tsx), [AdminMobileBottomNav.tsx](../src/components/AdminMobileBottomNav.tsx), [AdminStudentModal.tsx](../src/components/AdminStudentModal.tsx), [AdminTeacherAccountModal.tsx](../src/components/AdminTeacherAccountModal.tsx), [AdminParentAccountModal.tsx](../src/components/AdminParentAccountModal.tsx), [AdminParentDetailModal.tsx](../src/components/AdminParentDetailModal.tsx), [AdminAnnouncementsPanel.tsx](../src/components/AdminAnnouncementsPanel.tsx), [AttendanceTrafficChart.tsx](../src/components/AttendanceTrafficChart.tsx), [useAutoSyncTick.ts](../src/hooks/useAutoSyncTick.ts).
- Logika server: [admin-overview-cache.ts](../src/lib/admin-overview-cache.ts), [admin-reports.ts](../src/lib/admin-reports.ts), [attendance-rules.ts](../src/lib/attendance-rules.ts), [rate-limit.ts](../src/lib/rate-limit.ts), [registration.ts](../src/lib/registration.ts), [parent-registration.ts](../src/lib/parent-registration.ts), [student-admin.ts](../src/lib/student-admin.ts), [server-attendance.ts](../src/lib/server-attendance.ts), [server-parent.ts](../src/lib/server-parent.ts), [server-ai.ts](../src/lib/server-ai.ts), [whatsapp.ts](../src/lib/whatsapp.ts) (hanya `normalizeIndonesianPhone`), [supabase/auth-guard.ts](../src/lib/supabase/auth-guard.ts), [supabase/server.ts](../src/lib/supabase/server.ts).
- Android Compose: [MainActivity.kt](../android/app/src/main/java/id/sch/sdn1/absensi/MainActivity.kt), [MainViewModel.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/MainViewModel.kt), [MainAppScaffold.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/navigation/MainAppScaffold.kt), [MainParentApp.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/navigation/MainParentApp.kt), [LoginScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/LoginScreen.kt), [DashboardScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/DashboardScreen.kt), [ScannerScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/ScannerScreen.kt), [StudentsScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/StudentsScreen.kt), [SettingsScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/SettingsScreen.kt), [ParentHomeScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/parent/ParentHomeScreen.kt), [ParentLeaveScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/parent/ParentLeaveScreen.kt), [ParentInfoScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/parent/ParentInfoScreen.kt).
- Data, tema, dan utilitas Android: [Models.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/model/Models.kt), [SessionStore.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/local/SessionStore.kt), [ApiClient.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/remote/ApiClient.kt), [JejakHadirApi.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/remote/JejakHadirApi.kt), [AttendanceRepository.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/repository/AttendanceRepository.kt), [Theme.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/theme/Theme.kt), [SystemNotifier.kt](../android/app/src/main/java/id/sch/sdn1/absensi/util/SystemNotifier.kt), [NotificationPollWorker.kt](../android/app/src/main/java/id/sch/sdn1/absensi/util/NotificationPollWorker.kt), [AppHelpers.kt](../android/app/src/main/java/id/sch/sdn1/absensi/util/AppHelpers.kt).

## 7. Variabel lingkungan, deployment, WAF, dan pengujian

### Variabel lingkungan (`.env.example`)
- `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`: URL dan anon key proyek Supabase.
- `NEXT_PUBLIC_APP_NAME`: `Jejak Absen`.
- `SUPABASE_SERVICE_ROLE_KEY` (server-side saja): wajib untuk login username, pendaftaran guru, aktivasi dan API wali murid, logout Android, reset kredensial admin, serta penghapusan status default password. Jangan pakai prefix `NEXT_PUBLIC_`.
- `TEACHER_REGISTRATION_CODE` (server-side saja): kode sekolah wajib untuk pendaftaran mandiri guru.
- `MAIKAVERSE_BASE_URL`, `MAIKAVERSE_API_KEY`, `MAIKAVERSE_MODEL` (opsional, server-side saja): konfigurasi ringkasan AI bulanan.

### Urutan migrasi database Supabase
Jalankan 12 file di [supabase/migrations/](../supabase/migrations) sesuai urutan nama file (`202612150001` sampai `202612260002`). Khusus `202612260002_remove_wa_notifications.sql`, jalankan sesudah aplikasi web dan APK Android terbaru sudah terpasang agar klien lama tidak gagal membaca kolom yang dihapus.

### Catatan rate limit produksi (Vercel WAF / Redis)
Limiter di `src/lib/rate-limit.ts` bekerja per instance serverless. Jika sekolah memakai satu IP publik Wi-Fi bersama atau trafik mulai menyebar ke banyak instance, pertimbangkan mengatur aturan di Vercel Firewall (Project > Firewall > Configure) atau memindahkan hitungan ke Upstash Redis.

### Deployment
- Produksi web berjalan di Vercel (`https://jejak-absen.vercel.app`, region `sin1` di [vercel.json](../vercel.json)) terhubung ke repositori `Achmadh7/jejak-absen`.
- Alternatif container memakai [Dockerfile](../Dockerfile) dengan `output: "standalone"` pada [next.config.ts](../next.config.ts).
- APK debug Android dibangun lokal dengan Gradle atau manual lewat GitHub Actions (`workflow_dispatch` di [.github/workflows/android-build.yml](../.github/workflows/android-build.yml)).

### Perintah verifikasi
```powershell
$env:VITE_CONFIG_NATIVE_IGNORE_WARNING="true"
npm test
npm run lint
npx tsc --noEmit
npm run build
```

Untuk Android:
```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
Set-Location android
.\gradlew.bat compileDebugKotlin testDebugUnitTest --no-daemon
```
