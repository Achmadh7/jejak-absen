# Arsitektur Sistem Jejak Absen

Dokumen ini menjelaskan arsitektur teknis repositori **Jejak Absen** (`absensi-sd`), mencakup aplikasi web Next.js, aplikasi Android native Kotlin + Jetpack Compose untuk guru dan wali murid, pemisahan akses antar saluran, skema database PostgreSQL Supabase beserta RLS, alur sinkronisasi, katalog API, pengamanan server, dan panduan setup produksi.

## 1. Stack teknologi dan versi inti

Versi diambil langsung dari [package.json](../package.json), [android/build.gradle](../android/build.gradle), dan [android/app/build.gradle](../android/app/build.gradle):

| Lapisan | Paket / Teknologi | Versi | Fungsi |
| :--- | :--- | :--- | :--- |
| Fullstack web | `next` (App Router + Turbopack + `standalone`), `react`, `typescript` | `16.5.2` / `19.3.1` / `6.0.3` | Website Portal Admin dan seluruh REST API server-side. |
| Styling web | `tailwindcss`, `lucide-react`, `@material/material-color-utilities` | `4.3.5` / `1.92.0` / `0.4.0` | Sistem tema dan komponen UI web responsif. |
| Database dan auth | `@supabase/ssr`, `@supabase/supabase-js` | `0.12.7` / `2.120.1` | Autentikasi Supabase (cookie untuk web, Bearer JWT untuk Android), RPC login khusus `service_role`, dan RLS per peran. |
| Android native | AGP, Kotlin Compose & Serialization plugin, Compose BOM | `9.4.1` / `2.3.0` / `2026.12.00` | Aplikasi Android native (`minSdk = 26`, `compileSdk = 37.1`, `targetSdk = 36`, `versionName = 2.0.0`). |
| Jaringan Android | `okhttp`, `retrofit`, `kotlinx-serialization-json`, `datastore-preferences` | `4.12.0` / `2.11.0` / `1.8.1` / `1.1.4` | Klien REST ke `https://jejak-absen.vercel.app` dengan interceptor token dan auto-refresh. |
| Kamera & barcode | `camera-*`, `com.google.mlkit:barcode-scanning`, `com.google.zxing:core` | `1.4.2` / `17.3.0` / `3.5.3` | Scan barcode `QR Code` / `Code 128` di perangkat dan pembuatan gambar kartu barcode siswa. |
| Ekspor laporan | `exceljs`, `jspdf`, `jspdf-autotable` | `4.4.0` / `4.2.1` / `5.0.9` | Pembuatan file `.xlsx` dan `.pdf` di server. |
| Testing dan lint | `vitest`, `eslint`, `eslint-config-next`, `junit`, `mockwebserver` | `5.1.2` / `10.17.0` / `16.5.2` / `4.13.2` / `4.12.0` | Pengujian unit web, lint, dan pengujian unit Android. |

## 2. Diagram arsitektur tingkat tinggi

```mermaid
flowchart LR
    subgraph ClientChannels ["Saluran klien"]
        Browser["Browser Web Admin\n(UA browser standar)"]
        Apk["Android App (Guru & Wali Murid)\n(UA JejakHadirApp/2.0)"]
    end

    WAF["Vercel Firewall WAF\n(Rate limit & bot block)"]

    subgraph NextServer ["Next.js 16 Server (Vercel / Docker)"]
        Direct["Rute tanpa proxy.ts\n/, /login, /app-only,\n/api/auth/*, /api/me"]
        Proxy["src/proxy.ts + platform-guard.ts\n(cek string stateless < 0.1 ms)"]
        AdminHandlers["Portal Admin\n/admin, /api/admin/*"]
        TeacherHandlers["Teacher API & Halaman\n/dashboard.. /api/attendance/*,\n/api/students*, /api/leave-requests*,\n/api/export/*, /api/ai/*"]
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

    Proxy -->|"ANDROID_APP + path admin -> /login / 403"| AdminHandlers
    Proxy -->|"WEB + path guru -> /app-only / 403"| TeacherHandlers
    Proxy -->|"WEB + path wali -> 403"| ParentHandlers

    Direct --> SupaAuth
    AdminHandlers --> DbTables
    TeacherHandlers --> DbTables
    ParentHandlers --> DbTables
```

## 3. Pemisahan saluran dan peran (Web Admin vs Android Guru dan Wali Murid)

1. Identitas aplikasi Android di [android/app/build.gradle](../android/app/build.gradle) menetapkan `BuildConfig.API_BASE_URL` ke `https://jejak-absen.vercel.app` dan `BuildConfig.APP_USER_AGENT` ke `JejakHadirApp/2.0 (Android Native)`.
2. Guard route Next.js 16 di [src/proxy.ts](../src/proxy.ts) dan [src/lib/platform-guard.ts](../src/lib/platform-guard.ts) memisahkan jalur UX antar platform memakai cek string stateless (`User-Agent` dan prefix path) tanpa query database, network call, atau operasi kriptografi:
   - Browser biasa yang membuka `/dashboard`, `/scanner`, `/students`, `/history`, atau `/settings` diarahkan ke `/app-only`. Panggilan ke API guru (termasuk `/api/leave-requests/*`) atau API wali murid (`/api/parent/*`) ditolak `403`.
   - Klien `JejakHadirApp/` yang mengakses `/admin` atau `/api/admin/*` dialihkan ke `/login` atau ditolak `403`.
   - Rute `/`, `/login`, `/app-only`, `/api/auth/*`, `/api/me`, dan aset statis tidak masuk `config.matcher`, jadi langsung diteruskan ke route handler.
   - Karena `User-Agent` dapat dipalsukan dari klien HTTP, batas keamanan sebenarnya tetap dijaga oleh RBAC server dan RLS Supabase.
3. Guard autentikasi dan peran di [auth-guard.ts](../src/lib/supabase/auth-guard.ts) membedakan tiga jenis akun secara tegas:
   - `requireAdminUser()`: khusus browser dan harus terdaftar di `public.admin_users`.
   - `requireAuthenticatedTeacher()`: khusus `JejakHadirApp/`, bukan admin, dan wajib memiliki baris di `public.teachers`.
   - `requireAuthenticatedParent()`: khusus `JejakHadirApp/` dan wajib memiliki baris di `public.parent_users`.
4. Aplikasi Android memakai header `Authorization: Bearer <accessToken>` yang diperbarui otomatis lewat `/api/auth/refresh` ([ApiClient.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/remote/ApiClient.kt)). Saat logout, `POST /api/auth/logout` mencabut sesi token Bearer tersebut langsung di Supabase Auth lewat `adminClient.auth.admin.signOut(token, "local")`.
5. `POST /api/auth/login` menerima `expectedRole` (`TEACHER` atau `PARENT`) dari aplikasi Android. Bila akun guru mencoba masuk melalui menu wali murid (atau sebaliknya), sesi langsung ditutup dan server mengembalikan `403` dengan pesan peran yang sesuai.

## 4. Alur pendaftaran guru, aktivasi wali murid, dan pengajuan izin

### Pendaftaran guru baru ke Website Admin

```mermaid
flowchart LR
    A["Android LoginScreen\n(Menu Guru -> Buat Akun)"] --> B["POST /api/auth/register\n(cek kode sekolah + cek 1 wali kelas)"]
    B --> C["auth.users + teachers\n+ teacher_classes"]
    C --> D["Trigger DB:\nschool_classes"]
    E["Website Admin /admin"] --> F["useAutoSync\n(focus, visible, tiap 25 dtk)"]
    F --> G["GET /api/admin/overview\n(cache: no-store)"]
    G --> C
    G --> H["Banner guru baru\n+ baris teratas di tab Akun Guru"]
```

- `POST /api/auth/register` ([register/route.ts](../src/app/api/auth/register/route.ts)) memvalidasi kode registrasi sekolah (`timingSafeEqual`, fail-closed `503` jika belum diatur), menolak duplikasi email dan username di `teachers` serta `admin_users`, dan menolak pendaftaran `HOMEROOM` jika kelas tersebut sudah memiliki wali kelas (`409`).
- Jika insert `teachers` atau `teacher_classes` gagal, user Auth yang baru dibuat dihapus kembali.
- Trigger `trg_sync_teacher_class_school_class` mengisi `school_class_id` dan membuat baris baru di `school_classes` bila nama kelas belum ada.
- Di sisi Website Admin ([admin/page.tsx](../src/app/admin/page.tsx)), `useAutoSync` ([useAutoSyncTick.ts](../src/hooks/useAutoSyncTick.ts)) memanggil ulang `/api/admin/overview` setiap 25 detik saat tab terlihat serta saat fokus kembali ke halaman.

### Aktivasi mandiri wali murid (1 akun = 1 anak)

```mermaid
flowchart LR
    P["Android LoginScreen\n(Menu Wali Murid -> Aktivasi)"] --> R["POST /api/auth/register-parent"]
    R --> V["Cek unik username & email\ndi teachers, admin_users, parent_users"]
    V --> M["Cocokkan NIS aktif + phone_number\n(students.parent_wa_number tidak boleh kosong)"]
    M --> U["Cek UNIQUE student_id\n(belum diklaim wali lain)"]
    U --> C["Buat auth.users + parent_users\n(rollback bila gagal)"]
    C --> S["Sign-in otomatis -> MainParentApp"]
```

- Verifikasi nomor WA memakai `phonesMatch()` di [parent-registration.ts](../src/lib/parent-registration.ts). Jika `students.parent_wa_number` di database kosong atau tidak cocok, request ditolak dengan pesan generik agar NIS tidak mudah ditebak.
- Setelah masuk, seluruh endpoint `/api/parent/*` membaca data memakai `createServiceRoleSupabaseClient()` hanya sesudah `requireAuthenticatedParent()` memverifikasi kepemilikan `parent_users.user_id` dan `student_id`, dengan projection kolom eksplisit sehingga email guru, token gateway, dan data siswa lain tidak pernah dikirim ke wali murid.

### Alur pengajuan sakit/izin dari wali murid ke wali kelas

1. Wali murid mengirim form dari tab **Izin** (`POST /api/parent/leave-requests`) untuk tanggal hari ini atau mendatang (`S` atau `I`, keterangan 5 sampai 300 karakter). Pengajuan yang sudah `APPROVED` tidak dapat ditimpa.
2. Wali kelas dari `school_class_id` tersebut melihat banner antrean `PENDING` di `DashboardScreen.kt` (`GET /api/leave-requests`).
3. Ketika wali kelas menekan **Setujui** (`PATCH /api/leave-requests/[id]` dengan `action: "APPROVE"`), server memperbarui status pengajuan dan otomatis melakukan upsert ke `attendance_logs` pada sesi `HOMEROOM` di tanggal terkait dengan `input_method = 'MANUAL'`.

## 5. Arsitektur database dan keamanan RLS (Supabase PostgreSQL)

Skema tersusun dalam 10 file migrasi berurutan di [supabase/migrations/](../supabase/migrations):
1. `202612150001_absensi_sd_schema.sql`: tabel inti `teachers`, `teacher_private_settings`, `teacher_classes`, `students`, `attendance_sessions`, dan `attendance_logs` beserta RLS awal.
2. `202612160001_username_login_security.sql`: penutupan akses anonim direktori guru dan RPC `resolve_login_email`.
3. `202612160002_clear_dummy_students.sql`: pembersihan data siswa dummy awal.
4. `202612160003_school_sync_and_admin.sql`: tabel `school_classes`, `admin_users`, trigger `trg_sync_teacher_class_school_class`, fungsi `is_school_admin()`, dan policy sinkronisasi kelas.
5. `202612160004_unify_both_teacher_classes.sql`: trigger `trg_sync_teacher_role_from_classes` untuk menyinkronkan `teachers.role_type`.
6. `202612170001_separate_both_teacher_classes.sql`: pemisahan penugasan `HOMEROOM` dan `SUBJECT` menjadi baris `teacher_classes` terpisah.
7. `202612180001_student_lifecycle_sync.sql`: indeks `idx_attendance_logs_student_teacher` dan policy `students_select_class_or_admin` agar guru tetap dapat membaca nama/NIS siswa pada log historis sesudah mutasi atau keluar sekolah.
8. `202612190001_perf_indexes.sql`: indeks tambahan untuk query absensi.
9. `202612240001_parent_portal_and_leave_requests.sql`: kolom `teachers.phone_number`, tabel `parent_users` (`UNIQUE (student_id)`), `leave_requests`, `school_announcements`, helper `is_parent_user()`, dan perluasan `resolve_login_email` ke `parent_users`.
10. `202612240002_security_hardening.sql`:
    - `uq_teacher_classes_single_homeroom` (partial unique index) agar 1 `school_class_id` hanya memiliki 1 wali kelas.
    - Policy `teacher_classes` mengunci `INSERT`/`UPDATE`/`DELETE` baris `HOMEROOM` khusus `is_school_admin()`.
    - `REVOKE UPDATE ON public.teachers FROM authenticated;` diganti grant tingkat kolom (`name`, `school_name`, `phone_number`, `late_cutoff_time`, `wa_mode`).
    - Trigger `trg_teachers_no_admin_shadow` dan `trg_parent_users_no_admin_shadow` menolak bentrok username dengan `admin_users`.
    - `resolve_login_email` dicabut dari `PUBLIC`, `anon`, dan `authenticated`, hanya dapat dieksekusi oleh `service_role`, dan memeriksa `admin_users` lebih dahulu.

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
        text wa_mode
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
        wa_notify_status wa_status
    }
    teacher_private_settings {
        uuid teacher_id PK
        text wa_gateway_url
        text wa_gateway_token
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
    teachers ||--o| teacher_private_settings : "token WA"
    teacher_classes ||--o{ attendance_sessions : "konteks sesi"
    attendance_sessions ||--o{ attendance_logs : "berisi"
    students ||--o{ attendance_logs : "memiliki"
    students ||--o| parent_users : "1 anak = 1 akun"
    students ||--o{ leave_requests : "pengajuan izin"
    parent_users ||--o{ leave_requests : "mengirim"
```

### Aturan isolasi dan keamanan outbound
- Daftar siswa terikat pada `school_classes.id`, dan siswa nonaktif (`is_active = false`) tidak muncul di daftar aktif, *Belum Scan*, atau *Scanner*, tetapi tetap muncul pada riwayat absensi lama lewat `fetchHistoricalStudentsForLogs`.
- `attendance_sessions` dan `attendance_logs` dibatasi per `teacher_id = auth.uid()`. Admin membaca seluruh tabel melalui `public.is_school_admin()`.
- Guru berperan ganda (`BOTH`) memiliki baris `teacher_classes` terpisah untuk `HOMEROOM` dan `SUBJECT`.
- Panggilan keluar ke URL WA Gateway pada [server-wa.ts](../src/lib/server-wa.ts) dan penyimpanan pengaturan pada [settings/route.ts](../src/app/api/settings/route.ts) memakai `assertSafeResolvedGatewayUrl()` ([server-attendance.ts](../src/lib/server-attendance.ts)) yang menolak HTTP non-TLS, kredensial URL, `localhost`, IP privat/loopback/link-local/CGNAT/multicast, IPv6 internal dan IPv4-mapped, format IPv4 non-kanonik, serta host hasil DNS yang mengarah ke IP privat. `fetch()` menggunakan `redirect: "manual"` dan menolak respons 3xx.

## 6. Katalog endpoint API

### Autentikasi dan profil
- `POST /api/auth/login`: resolusi username via `resolve_login_email` (memakai `service_role`), cek peran `ADMIN`, `PARENT`, atau `TEACHER` serta `expectedRole`, dan mengeluarkan token sesi untuk klien `JejakHadirApp/`.
- `POST /api/auth/register`: pendaftaran mandiri guru khusus Android (`JejakHadirApp/`). Memvalidasi kode sekolah dan mencegah pengambilalihan slot `HOMEROOM` kelas yang sudah terisi.
- `POST /api/auth/register-parent`: aktivasi mandiri wali murid khusus Android (`JejakHadirApp/`) dengan verifikasi `NIS` aktif dan `parent_wa_number`, menegakkan 1 anak = 1 akun.
- `POST /api/auth/refresh`: pembaruan JWT Supabase untuk klien Android (`TEACHER` atau `PARENT`, menolak `ADMIN`).
- `POST /api/auth/logout`: mencabut sesi Bearer Android di server Supabase Auth atau menutup sesi cookie browser admin.
- `POST /api/auth/change-password`: verifikasi sandi lama, ganti sandi, dan set `is_default_password = false` lewat `service_role` pada `teachers` atau `parent_users`.
- `GET /api/me`: mengembalikan profil sesuai peran (`ADMIN`, `TEACHER`, atau `PARENT`).

### Portal Website Admin (khusus browser admin)
- `GET /api/admin/overview?date=YYYY-MM-DD&range=7|14|30&fresh=1`: ringkasan sekolah, daftar guru, kelas dan siswa aktif/nonaktif, serta grafik trafik melalui [admin-reports.ts](../src/lib/admin-reports.ts). Dilengkapi cache in-memory 15 detik (`admin-overview-cache.ts`) per `admin.user_id`, tanggal valid, dan rentang (`7`, `14`, atau `30`). Request paralel untuk key yang sama digabung ke satu query Supabase, header HTTP tetap `Cache-Control: private, no-store` agar data privat tidak tersimpan di CDN atau browser, dan parameter `fresh=1` melewati cache. Header `X-Overview-Cache` mencatat status `HIT`, `MISS`, atau `BYPASS`.
- `GET /api/admin/teacher-attendance?teacherId=...&classId=...&date=YYYY-MM-DD`: detail kehadiran siswa dari guru terpilih.
- `POST /api/admin/students` dan `PATCH/DELETE /api/admin/students/[id]`: tambah, edit, pindah kelas, tandai keluar, atau aktifkan ulang siswa ([student-admin.ts](../src/lib/student-admin.ts)). Perubahan sukses otomatis memanggil `invalidateAdminOverviewCache()`.
- `PATCH /api/admin/teachers/[id]/credentials`: ubah username dan/atau reset sandi guru, lalu memanggil `invalidateAdminOverviewCache()`.
- `GET /api/admin/parents` dan `PATCH/DELETE /api/admin/parents/[id]`: lihat daftar akun wali murid, ubah username, reset sandi, atau hapus akun untuk membuka kembali tautan NIS.
- `GET/POST /api/admin/announcements` dan `DELETE /api/admin/announcements/[id]`: kelola info dan pengumuman sekolah untuk aplikasi wali murid.
- `GET /api/admin/export/excel?scope=SCHOOL|TEACHER&...` dan `GET /api/admin/export/pdf?scope=SCHOOL|TEACHER&...`: ekspor `.xlsx` dan `.pdf`.

### Aplikasi Android guru (khusus klien `JejakHadirApp/` dengan baris `teachers`)
- `GET/POST /api/classes`: daftar kelas ampuannya dan penambahan kelas `SUBJECT` mandiri (penambahan `HOMEROOM` ditolak `403`).
- `GET/POST /api/students` dan `PATCH/DELETE /api/students/[id]`: kelola siswa kelas dan barcode statis `STD:<NIS>`.
- `GET /api/attendance/today` dan `GET /api/attendance/history`: data absensi harian dan riwayat bulanan guru.
- `POST /api/attendance/scan` dan `POST /api/attendance/manual`: catat presensi scan kamera atau input manual (`H`, `T`, `S`, `I`, `A`).
- `GET /api/leave-requests` dan `PATCH /api/leave-requests/[id]`: daftar dan tinjauan pengajuan sakit/izin oleh wali kelas (`APPROVE` otomatis menulis `attendance_logs`).
- `PATCH /api/settings`: kelola `name`, `school_name`, `phone_number` (WA guru), `late_cutoff_time`, `wa_mode`, dan `teacher_private_settings`.
- `GET /api/export/excel` dan `GET /api/export/pdf`: ekspor rekap bulanan guru.
- `POST /api/ai/summary`: ringkasan naratif bulanan via MaikaVerse ([server-ai.ts](../src/lib/server-ai.ts)).

### Aplikasi Android wali murid (khusus klien `JejakHadirApp/` dengan baris `parent_users`)
- `GET /api/parent/dashboard?date=YYYY-MM-DD`: profil anak, status kehadiran hari ini per wali kelas dan guru bidang, status izin hari ini, dan 3 pengumuman terbaru.
- `GET /api/parent/history?month=M&year=Y`: ringkasan persentase serta daftar log bulanan milik anak terkait.
- `GET/POST /api/parent/leave-requests`: riwayat dan pengiriman pengajuan sakit/izin ke wali kelas.
- `GET /api/parent/info`: daftar kontak guru kelas (dengan nomor WA bila sudah diisi) dan pengumuman sekolah.

### Modul utama kode sumber
- Web admin: [src/app/admin/page.tsx](../src/app/admin/page.tsx), [AdminMobileBottomNav.tsx](../src/components/AdminMobileBottomNav.tsx), [AdminStudentModal.tsx](../src/components/AdminStudentModal.tsx), [AdminTeacherAccountModal.tsx](../src/components/AdminTeacherAccountModal.tsx), [AdminParentAccountModal.tsx](../src/components/AdminParentAccountModal.tsx), [AdminAnnouncementsPanel.tsx](../src/components/AdminAnnouncementsPanel.tsx), [AttendanceTrafficChart.tsx](../src/components/AttendanceTrafficChart.tsx), [useAutoSyncTick.ts](../src/hooks/useAutoSyncTick.ts).
- Logika server: [admin-overview-cache.ts](../src/lib/admin-overview-cache.ts), [admin-reports.ts](../src/lib/admin-reports.ts), [attendance-rules.ts](../src/lib/attendance-rules.ts), [registration.ts](../src/lib/registration.ts), [parent-registration.ts](../src/lib/parent-registration.ts), [student-admin.ts](../src/lib/student-admin.ts), [server-attendance.ts](../src/lib/server-attendance.ts), [server-parent.ts](../src/lib/server-parent.ts), [server-wa.ts](../src/lib/server-wa.ts), [server-ai.ts](../src/lib/server-ai.ts), [supabase/auth-guard.ts](../src/lib/supabase/auth-guard.ts), [supabase/server.ts](../src/lib/supabase/server.ts).
- Android Compose (guru dan navigasi utama): [MainActivity.kt](../android/app/src/main/java/id/sch/sdn1/absensi/MainActivity.kt), [MainViewModel.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/MainViewModel.kt), [MainAppScaffold.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/navigation/MainAppScaffold.kt), [MainParentApp.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/navigation/MainParentApp.kt), [LoginScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/LoginScreen.kt), [DashboardScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/DashboardScreen.kt), [ScannerScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/ScannerScreen.kt), [StudentsScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/StudentsScreen.kt), [HistoryScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/HistoryScreen.kt), [SettingsScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/SettingsScreen.kt).
- Android Compose (wali murid): [ParentHomeScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/parent/ParentHomeScreen.kt), [ParentHistoryScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/parent/ParentHistoryScreen.kt), [ParentLeaveScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/parent/ParentLeaveScreen.kt), [ParentInfoScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/parent/ParentInfoScreen.kt).
- Data dan jaringan Android: [Models.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/model/Models.kt), [SessionStore.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/local/SessionStore.kt), [ApiClient.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/remote/ApiClient.kt), [JejakHadirApi.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/remote/JejakHadirApi.kt), [AttendanceRepository.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/repository/AttendanceRepository.kt), [AppHelpers.kt](../android/app/src/main/java/id/sch/sdn1/absensi/util/AppHelpers.kt).

## 7. Variabel lingkungan, deployment, WAF, dan pengujian

### Variabel lingkungan (`.env.example`)
- `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`: URL dan anon key proyek Supabase.
- `NEXT_PUBLIC_APP_NAME`: `Jejak Absen`.
- `SUPABASE_SERVICE_ROLE_KEY` (server-side saja): wajib untuk login username (`resolve_login_email`), pendaftaran guru, aktivasi dan API wali murid, logout Android, reset kredensial admin, serta penghapusan status default password. Jangan pakai prefix `NEXT_PUBLIC_`.
- `TEACHER_REGISTRATION_CODE` (server-side saja): kode sekolah wajib untuk pendaftaran mandiri guru.
- `MAIKAVERSE_BASE_URL`, `MAIKAVERSE_API_KEY`, `MAIKAVERSE_MODEL` (opsional, server-side saja): konfigurasi ringkasan AI bulanan.

### Urutan migrasi database Supabase
Jalankan seluruh 10 file di [supabase/migrations/](../supabase/migrations) sesuai urutan nama file (`202612150001` sampai `202612240002`).

### Rekomendasi rate limit Vercel Firewall WAF
Tambahkan aturan rate limit di dashboard Vercel (Project > Firewall > Configure):
- `POST /api/auth/login`: 10 request / 60 detik per IP (aksi `Deny` 429 atau `Challenge`).
- `POST /api/auth/register*`: 5 request / 60 detik per IP (aksi `Deny` 429).
- `POST /api/auth/refresh`: 20 request / 60 detik per IP (aksi `Deny` 429).
- `POST /api/ai/summary`: 10 request / 60 detik per IP (aksi `Deny` 429).

### Deployment
- Produksi web berjalan di Vercel (`https://jejak-absen.vercel.app`) terhubung ke repositori `Achmadh7/jejak-absen`.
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
