# Arsitektur Sistem Jejak Absen

Dokumen ini merangkum arsitektur teknis aktual repositori **Jejak Absen** (`absensi-sd`), mencakup aplikasi web Next.js, aplikasi Android native Kotlin + Jetpack Compose, pemisahan akses antar saluran, skema database PostgreSQL Supabase dan RLS, alur sinkronisasi data, katalog API, serta panduan setup produksi.

## 1. Stack teknologi dan versi inti

Versi diambil langsung dari [package.json](../package.json), [android/build.gradle](../android/build.gradle), dan [android/app/build.gradle](../android/app/build.gradle):

| Lapisan | Paket / Teknologi | Versi | Fungsi |
| :--- | :--- | :--- | :--- |
| Fullstack web | `next` (App Router + Turbopack + `standalone`), `react`, `typescript` | `16.5.2` / `19.3.1` / `6.0.3` | Website Portal Admin dan seluruh REST API server-side. |
| Styling web | `tailwindcss`, `lucide-react`, `@material/material-color-utilities` | `4.3.5` / `1.92.0` / `0.4.0` | Sistem tema dan komponen UI web responsif. |
| Database dan auth | `@supabase/ssr`, `@supabase/supabase-js` | `0.12.7` / `2.120.1` | Autentikasi Supabase (cookie HTTP-only untuk web, Bearer JWT untuk Android), RPC login, dan RLS per peran. |
| Android native | AGP, Kotlin Compose & Serialization plugin, Compose BOM | `9.4.1` / `2.3.0` / `2025.05.00` | Aplikasi Android native (`minSdk = 26`, `compileSdk = 36`, `targetSdk = 36`, `versionName = 2.0.0`). |
| Jaringan Android | `okhttp`, `retrofit`, `kotlinx-serialization-json`, `datastore-preferences` | `4.12.0` / `2.11.0` / `1.8.1` / `1.1.4` | Klien REST ke `https://jejak-absen.vercel.app` dengan interceptor token dan auto-refresh. |
| Kamera & barcode | `camera-*`, `com.google.mlkit:barcode-scanning`, `com.google.zxing:core` | `1.4.2` / `17.3.0` / `3.5.3` | Scan barcode `QR Code` / `Code 128` bundled di perangkat dan pembuatan gambar kartu barcode siswa. |
| Ekspor laporan | `exceljs`, `jspdf`, `jspdf-autotable` | `4.4.0` / `4.2.1` / `5.0.9` | Pembuatan file `.xlsx` dan `.pdf` di server. |
| Testing dan lint | `vitest`, `eslint`, `eslint-config-next`, `junit`, `mockwebserver` | `5.1.2` / `10.17.0` / `16.5.2` / `4.13.2` / `4.12.0` | Pengujian unit web, lint, dan pengujian unit Android. |

## 2. Diagram arsitektur tingkat tinggi

```mermaid
flowchart LR
    subgraph ClientChannels ["Saluran klien"]
        Browser["Browser Web Admin\n(UA browser standar)"]
        Apk["Aplikasi Android Native\n(Kotlin + Compose, UA JejakHadirApp/2.0)\nminSdk 26 / Android 8+"]
    end

    subgraph NextServer ["Next.js 16 Server (Vercel / Docker)"]
        Proxy["src/proxy.ts\n+ platform-guard.ts"]
        PagesAdmin["Portal Admin\n/admin, /login, /app-only"]
        ApiAuth["Auth API\n/api/auth/*"]
        ApiAdmin["Admin API\n/api/admin/*"]
        ApiTeacher["Teacher API\n/api/classes, /api/students*,\n/api/attendance/*, /api/export/*, /api/ai/*"]
    end

    subgraph SupabaseCloud ["Supabase PostgreSQL + Auth"]
        SupaAuth["auth.users + RPC\nresolve_login_email & is_school_admin"]
        DbTables["Tabel + RLS\nschool_classes, teachers, teacher_classes,\nstudents, attendance_sessions,\nattendance_logs, admin_users"]
    end

    Browser -->|"/admin, /api/admin/*"| Proxy
    Apk -->|"Bearer JWT + API guru"| Proxy

    Proxy -->|"WEB + path guru -> /app-only / 403"| Browser
    Proxy -->|"ANDROID_APP + path admin -> /login / 403"| Apk

    Proxy --> PagesAdmin
    Proxy --> ApiAuth
    Proxy --> ApiAdmin
    Proxy --> ApiTeacher

    ApiAuth --> SupaAuth
    ApiAdmin --> DbTables
    ApiTeacher --> DbTables
```

## 3. Pemisahan saluran akses (Website Admin vs Android native)

1. **Identitas aplikasi Android** ([android/app/build.gradle](../android/app/build.gradle)):
   - `BuildConfig.API_BASE_URL` diarahkan ke `https://jejak-absen.vercel.app`.
   - `BuildConfig.APP_USER_AGENT` menyertakan token `JejakHadirApp/2.0 (Android Native)`. Token `JejakHadirApp/` dipertahankan agar kompatibel dengan guard server di [platform-guard.ts](../src/lib/platform-guard.ts).
2. **Guard route Next.js 16** ([src/proxy.ts](../src/proxy.ts) dan [src/lib/platform-guard.ts](../src/lib/platform-guard.ts)):
   - Browser biasa yang membuka halaman guru (`/dashboard`, `/scanner`, `/students`, `/history`, `/settings`) diarahkan ke `/app-only`, dan panggilan API guru ditolak `403`.
   - Klien `JejakHadirApp/` yang mengakses `/admin` atau `/api/admin/*` dialihkan ke `/login` atau ditolak `403`.
3. **Autentikasi ganda (cookie dan Bearer JWT)** ([auth-guard.ts](../src/lib/supabase/auth-guard.ts)):
   - Website Admin memakai sesi cookie Supabase HTTP-only.
   - Aplikasi Android memakai header `Authorization: Bearer <accessToken>` yang diperoleh dari `/api/auth/login` atau `/api/auth/register`, dan diperbarui otomatis oleh `TokenRefreshAuthenticator` lewat `/api/auth/refresh` ([ApiClient.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/remote/ApiClient.kt)).
   - Saat login, server memeriksa `admin_users` vs `teachers` sehingga akun guru ditolak di browser dan akun admin ditolak di APK.

## 4. Alur pendaftaran guru baru ke Website Admin

```mermaid
flowchart LR
    A["Android LoginScreen\n(tab Buat Akun)"] --> B["POST /api/auth/register\n(cek kode sekolah + service role)"]
    B --> C["auth.users + teachers\n+ teacher_classes"]
    C --> D["Trigger DB:\nschool_classes"]
    E["Website Admin /admin"] --> F["useAutoSync\n(focus, visible, tiap 10 dtk)"]
    F --> G["GET /api/admin/overview\n(cache: no-store)"]
    G --> C
    G --> H["Deteksi ID guru baru -> banner notice\n+ baris teratas di tab Akun Guru"]
```

- `POST /api/auth/register` ([register/route.ts](../src/app/api/auth/register/route.ts)) memvalidasi kode registrasi sekolah (`timingSafeEqual`, fail-closed `503` jika belum dikonfigurasi), menolak duplikasi email dan username dengan query `.eq()` terpisah di `teachers` dan `admin_users`, membuat user di Supabase Auth (`email_confirm: true`), menyisipkan baris `teachers` (`is_default_password: false`), dan menautkan penugasan kelas lewat `assignTeacherClass`. Jika insert profil atau kelas gagal, user Auth yang baru dibuat dihapus kembali.
- Trigger `trg_sync_teacher_class_school_class` otomatis mengisi `school_class_id` dan membuat baris baru di `school_classes` bila nama kelas belum ada.
- Di sisi Website Admin ([admin/page.tsx](../src/app/admin/page.tsx)), `useAutoSync` ([useAutoSyncTick.ts](../src/hooks/useAutoSyncTick.ts)) memanggil ulang `/api/admin/overview` dengan `cache: "no-store"` setiap 10 detik saat halaman terlihat serta setiap kali tab kembali fokus. Jika ditemukan ID guru baru dibanding muatan sebelumnya, banner notifikasi muncul di atas halaman dan akun baru langsung tampil di baris teratas tab **Akun Guru** (diurutkan berdasarkan `created_at` terbaru).

## 5. Arsitektur database dan sinkronisasi kelas (Supabase + RLS)

Skema didefinisikan melalui 7 file migrasi berurutan di [supabase/migrations/](../supabase/migrations):
1. `202612150001_absensi_sd_schema.sql`: tabel inti `teachers`, `teacher_private_settings`, `teacher_classes`, `students`, `attendance_sessions`, dan `attendance_logs` beserta RLS awal.
2. `202612160001_username_login_security.sql`: penutupan akses anonim direktori guru dan RPC `resolve_login_email`.
3. `202612160002_clear_dummy_students.sql`: pembersihan data siswa dummy awal.
4. `202612160003_school_sync_and_admin.sql`: tabel `school_classes`, `admin_users`, trigger `trg_sync_teacher_class_school_class`, fungsi `is_school_admin()`, dan kebijakan RLS sinkronisasi kelas.
5. `202612160004_unify_both_teacher_classes.sql`: trigger `trg_sync_teacher_role_from_classes` untuk menyinkronkan `teachers.role_type`.
6. `202612170001_separate_both_teacher_classes.sql`: memisahkan penugasan `HOMEROOM` dan `SUBJECT` menjadi baris `teacher_classes` terpisah.
7. `202612180001_student_lifecycle_sync.sql`: indeks `idx_attendance_logs_student_teacher` dan pembaruan policy `students_select_class_or_admin` agar guru tetap bisa membaca nama/NIS siswa pada log historis setelah siswa pindah kelas atau keluar sekolah (`is_active = false`).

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
    teachers ||--o{ teacher_classes : "mengampu"
    teachers ||--o{ attendance_sessions : "sesi pribadi"
    teachers ||--o{ attendance_logs : "log pribadi"
    teachers ||--o| teacher_private_settings : "token WA"
    teacher_classes ||--o{ attendance_sessions : "konteks sesi"
    attendance_sessions ||--o{ attendance_logs : "berisi"
    students ||--o{ attendance_logs : "memiliki"
```

### Aturan sinkronisasi dan isolasi
- Daftar siswa terikat pada `school_classes.id`, bukan satu guru. Normalisasi nama kelas (mis. `"Kelas 1A"` dan `"1A"`) memakai `normalize_class_key()`.
- Siswa yang pindah kelas atau keluar sekolah dikelola dari tab **Kelas & Siswa** di Website Admin ([student-admin.ts](../src/lib/student-admin.ts)). Siswa nonaktif (`is_active = false`) hilang dari daftar aktif, *Belum Scan*, dan *Scanner* guru, namun tetap tampil di log absensi lama berkat `fetchHistoricalStudentsForLogs` dan migrasi `202612180001_student_lifecycle_sync.sql`.
- `attendance_sessions` dan `attendance_logs` dibatasi per `teacher_id = auth.uid()`. Admin membaca seluruh tabel melalui `public.is_school_admin()`.
- Guru berperan ganda (`BOTH`) memiliki baris `teacher_classes` terpisah untuk `HOMEROOM` dan `SUBJECT` sehingga rekap, histori, dan ekspor tetap terpisah per penugasan.

## 6. Katalog endpoint API

### Autentikasi dan profil
- `POST /api/auth/login`: resolusi username via `resolve_login_email`, autentikasi ke Supabase Auth, cek kanal `ADMIN` vs `TEACHER`, dan mengembalikan `session` token untuk klien `JejakHadirApp/`.
- `POST /api/auth/register`: pendaftaran mandiri guru khusus aplikasi Android (`JejakHadirApp/`). Memvalidasi kode sekolah, username (minimal 12 karakter saat daftar baru, boleh spasi, tanpa `@`), membuat akun Auth + profil `teachers` + `teacher_classes`, dan langsung mengembalikan token sesi.
- `POST /api/auth/refresh`: pembaruan JWT Supabase untuk klien Android.
- `POST /api/auth/logout`: menutup sesi cookie browser.
- `POST /api/auth/change-password`: verifikasi sandi lama dan ganti kata sandi akun aktif.
- `GET /api/me`: mengembalikan profil akun dan daftar kelas guru.

### Portal Website Admin (khusus browser admin)
- `GET /api/admin/overview?date=YYYY-MM-DD&range=7|14|30`: ringkasan sekolah, daftar seluruh guru, daftar kelas beserta siswa aktif dan nonaktif (`schoolClassesOverview`), serta data grafik trafik (`trafficSeries`) melalui [admin-reports.ts](../src/lib/admin-reports.ts).
- `GET /api/admin/teacher-attendance?teacherId=...&classId=...&date=YYYY-MM-DD`: detail kehadiran siswa dari hasil scan dan input manual guru terpilih.
- `POST /api/admin/students` dan `PATCH/DELETE /api/admin/students/[id]`: tambah, edit, pindah kelas, tandai keluar, atau aktifkan ulang siswa ([student-admin.ts](../src/lib/student-admin.ts)).
- `PATCH /api/admin/teachers/[id]/credentials`: ubah username login (cek konflik `.eq`/`.neq`) dan/atau reset password guru via `auth.admin.updateUserById` tanpa menyimpan password teks biasa. Membutuhkan `SUPABASE_SERVICE_ROLE_KEY`.
- `GET /api/admin/export/excel?scope=SCHOOL|TEACHER&...`: ekspor `.xlsx` melalui [excel-export.ts](../src/lib/excel-export.ts).
- `GET /api/admin/export/pdf?scope=SCHOOL|TEACHER&...`: ekspor `.pdf` melalui [pdf-export.ts](../src/lib/pdf-export.ts).

### Aplikasi Android guru (khusus klien `JejakHadirApp/`)
- `GET /api/classes`: daftar kelas ampuannya (`teacher_classes`).
- `GET/POST /api/students` dan `PATCH/DELETE /api/students/[id]`: kelola siswa kelas dan barcode statis `STD:<NIS>`.
- `GET /api/attendance/today` dan `GET /api/attendance/history`: data absensi harian dan riwayat bulanan guru.
- `POST /api/attendance/scan`: catat hasil scan kamera atau input NIS (`BARCODE_SCAN`).
- `POST /api/attendance/manual`: catat status manual (`H`, `T`, `S`, `I`, `A`) beserta keterangan.
- `GET/PATCH /api/settings`: kelola `late_cutoff_time`, `wa_mode`, dan `teacher_private_settings`.
- `GET /api/export/excel` dan `GET /api/export/pdf`: ekspor rekap bulanan guru dalam format Excel dan PDF.
- `POST /api/ai/summary`: ringkasan naratif bulanan via endpoint OpenAI-compatible MaikaVerse ([server-ai.ts](../src/lib/server-ai.ts)).

### Modul utama kode sumber
- Web admin: [src/app/admin/page.tsx](../src/app/admin/page.tsx), [AdminMobileBottomNav.tsx](../src/components/AdminMobileBottomNav.tsx), [AdminStudentModal.tsx](../src/components/AdminStudentModal.tsx), [AdminTeacherAccountModal.tsx](../src/components/AdminTeacherAccountModal.tsx), [AttendanceTrafficChart.tsx](../src/components/AttendanceTrafficChart.tsx), [useAutoSyncTick.ts](../src/hooks/useAutoSyncTick.ts).
- Logika server: [admin-reports.ts](../src/lib/admin-reports.ts), [attendance-rules.ts](../src/lib/attendance-rules.ts), [registration.ts](../src/lib/registration.ts), [student-admin.ts](../src/lib/student-admin.ts), [server-attendance.ts](../src/lib/server-attendance.ts), [server-ai.ts](../src/lib/server-ai.ts), [supabase/server.ts](../src/lib/supabase/server.ts).
- Android Compose: [MainActivity.kt](../android/app/src/main/java/id/sch/sdn1/absensi/MainActivity.kt), [MainAppScaffold.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/navigation/MainAppScaffold.kt), [LoginScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/LoginScreen.kt), [DashboardScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/DashboardScreen.kt), [ScannerScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/ScannerScreen.kt), [StudentsScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/StudentsScreen.kt), [HistoryScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/HistoryScreen.kt), [SettingsScreen.kt](../android/app/src/main/java/id/sch/sdn1/absensi/ui/screens/SettingsScreen.kt).
- Data dan jaringan Android: [SessionStore.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/local/SessionStore.kt), [ApiClient.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/remote/ApiClient.kt), [JejakHadirApi.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/remote/JejakHadirApi.kt), [AttendanceRepository.kt](../android/app/src/main/java/id/sch/sdn1/absensi/data/repository/AttendanceRepository.kt), [AppHelpers.kt](../android/app/src/main/java/id/sch/sdn1/absensi/util/AppHelpers.kt).

## 7. Variabel lingkungan, deployment, dan pengujian

### Variabel lingkungan (`.env.example`)
- `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`: URL dan anon key proyek Supabase.
- `NEXT_PUBLIC_APP_NAME`: `Jejak Absen`.
- `SUPABASE_SERVICE_ROLE_KEY` (server-side saja): wajib untuk `/api/auth/register` dan `/api/admin/teachers/[id]/credentials`. Jangan gunakan prefix `NEXT_PUBLIC_`.
- `TEACHER_REGISTRATION_CODE` (server-side saja): kode sekolah wajib untuk pendaftaran mandiri guru dari aplikasi Android.
- `MAIKAVERSE_BASE_URL`, `MAIKAVERSE_API_KEY`, `MAIKAVERSE_MODEL` (opsional, server-side saja): konfigurasi ringkasan AI bulanan.

### Urutan migrasi database Supabase
Jalankan seluruh file di [supabase/migrations/](../supabase/migrations) sesuai urutan nama file (`202612150001` sampai `202612180001`).

### Deployment
- Produksi berjalan di Vercel (project `jejak-absen`, domain aktif `https://jejak-absen.vercel.app`) terhubung ke repositori `Achmadh7/jejak-absen`.
- Alternatif container memakai [Dockerfile](../Dockerfile) dengan `output: "standalone"` pada [next.config.ts](../next.config.ts).
- APK debug Android dibangun lokal dengan Gradle atau manual lewat GitHub Actions (`workflow_dispatch` di [.github/workflows/android-build.yml](../.github/workflows/android-build.yml)).

### Perintah verifikasi
```powershell
$env:VITE_CONFIG_NATIVE_IGNORE_WARNING="true"
npm test
npm run lint
npm run build
```

Untuk Android:
```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
Set-Location android
.\gradlew.bat testDebugUnitTest assembleDebug
```
