# Arsitektur Sistem Jejak Hadir

Dokumen ini menjelaskan arsitektur teknis aktual proyek **Jejak Hadir** (`absensi-sd`) pada repositori ini, meliputi lapisan aplikasi web & Android wrapper, pemisahan akses saluran, skema database PostgreSQL Supabase beserta Row Level Security (RLS), mekanisme sinkronisasi kelas-siswa, struktur endpoint API, hingga alur deployment.

---

## 1. Stack Teknologi & Versi Inti

Berdasarkan [package.json](../package.json) dan [android/variables.gradle](../android/variables.gradle):

| Lapisan | Teknologi / Paket | Versi | Peran |
| :--- | :--- | :--- | :--- |
| **Fullstack Web** | `next` (App Router + Turbopack + `standalone`), `react`, `typescript` | `16.5.2` / `19.3.1` / `6.0.3` | UI Portal Web Admin, UI Mobile Web untuk Android APK, serta REST API Routes server-side. |
| **Styling & UI** | `tailwindcss` v4, `lucide-react`, `@material/material-color-utilities` | `4.3.5` / `1.92.0` / `0.4.0` | Desain sistem Material Design 3 adaptif (referensi tema `legado-with-MD3`). |
| **Database & Auth** | Supabase PostgreSQL Cloud (`@supabase/ssr`, `@supabase/supabase-js`) | `0.12.7` / `2.120.1` | Autentikasi berbasis JWT cookie HTTP-only, RPC keamanan login, RLS per peran. |
| **Android Wrapper** | `@capacitor/core`, `@capacitor/android` | `9.2.0` | Pembungkus APK Android native (`minSdkVersion = 26` / Android 8.0 Oreo, `targetSdkVersion = 37`). |
| **Barcode & Scanner** | `@yudiel/react-qr-scanner`, `qrcode`, `jsbarcode` | `2.6.0` / `1.5.4` / `3.12.3` | Pemindaian kamera QR Code/Code 128 dan generator kartu barcode statis `STD:<NIS>`. |
| **Ekspor Laporan** | `exceljs`, `jspdf`, `jspdf-autotable` | `4.4.0` / `4.2.1` / `5.0.9` | Pembuatan laporan Excel `.xlsx` multi-sheet berformula dan dokumen `.pdf` siap cetak. |
| **Testing & Lint** | `vitest`, `eslint`, `eslint-config-next` | `5.1.2` / `10.17.0` | Unit test logika aturan absensi, theme, channel guard, ekspor Excel/PDF, dan lint. |

---

## 2. Arsitektur Tingkat Tinggi (High-Level Architecture)

```mermaid
flowchart LR
    subgraph ClientChannels ["Kanal Klien"]
        Browser["Browser Web Admin\n(UA Browser Standar)"]
        Apk["APK Android Guru\n(UA Khusus Aplikasi Android)\nminSdk 26 / Android 8+"]
    end

    subgraph NextEdge ["Next.js 16 Server (Standalone / VPS)"]
        Proxy["src/proxy.ts\n+ platform-guard.ts"]
        PagesAdmin["Portal Admin\n/admin, /admin/master"]
        PagesTeacher["UI Aplikasi Guru\n/dashboard, /scanner,\n/students, /history, /settings"]
        ApiAuth["Auth API\n/api/auth/*"]
        ApiAdmin["Admin APIs\n/api/admin/*"]
        ApiTeacher["Teacher APIs\n/api/classes, /api/students*,\n/api/attendance/*, /api/export/*"]
    end

    subgraph SupabaseCloud ["Supabase PostgreSQL Cloud + Auth"]
        SupaAuth["auth.users + RPC\nresolve_login_email & is_school_admin"]
        DbTables["Tables + RLS\nschool_classes, teachers, teacher_classes,\nstudents, attendance_sessions,\nattendance_logs, admin_users"]
    end

    Browser -->|"/admin*, /api/admin/*"| Proxy
    Apk -->|"/dashboard*, /scanner*, /api/attendance/*"| Proxy

    Proxy -->|"WEB + Teacher Path -> Redirect /app-only / 403"| Browser
    Proxy -->|"ANDROID_APP + Admin Path -> Redirect /login / 403"| Apk

    Proxy --> PagesAdmin
    Proxy --> PagesTeacher
    Proxy --> ApiAuth
    Proxy --> ApiAdmin
    Proxy --> ApiTeacher

    ApiAuth --> SupaAuth
    ApiAdmin --> DbTables
    ApiTeacher --> DbTables
```

---

## 3. Arsitektur Pemisahan Saluran Akses (Website vs APK Android)

Sistem menerapkan pemisahan saluran berlapis agar Admin hanya mengakses Portal Website dari browser, sedangkan Guru hanya mengakses aplikasi dari APK Android **Jejak Hadir**:

1. **Identitas APK Android** ([capacitor.config.ts](../capacitor.config.ts)):
   - Konfigurasi `appId` dan `android.appendUserAgent` pada Capacitor menyematkan penanda klien aplikasi Android di setiap request HTTP dari WebView.
   - Mode muat server: jika environment `CAPACITOR_SERVER_URL` diisi saat `npx cap sync android`, APK langsung membuka URL server; jika kosong, APK memuat shell lokal [cap-shell/index.html](../cap-shell/index.html) agar pengguna dapat mengisikan alamat server secara dinamis (`localStorage`).
2. **Penjaga Route Next.js 16** ([src/proxy.ts](../src/proxy.ts) & [src/lib/platform-guard.ts](../src/lib/platform-guard.ts)):
   - **Browser Web (`!isAndroidApp`)** yang mencoba membuka route guru (`/dashboard`, `/scanner`, `/students`, `/history`, `/settings`) otomatis dialihkan ke [/app-only](../src/app/app-only/page.tsx), sedangkan panggilan API guru (`/api/attendance/*`, `/api/students/*`, `/api/classes`, `/api/export/*`, `/api/settings`) ditolak dengan HTTP `403`.
   - **Aplikasi Android (`isAndroidApp`)** yang mencoba membuka route Admin (`/admin`, `/admin/*`) dialihkan ke `/login`, dan panggilan `/api/admin/*` ditolak dengan HTTP `403`.
3. **Penjaga Autentikasi & API** ([src/app/api/auth/login/route.ts](../src/app/api/auth/login/route.ts) & [src/lib/supabase/auth-guard.ts](../src/lib/supabase/auth-guard.ts)):
   - Saat login berhasil, server memeriksa apakah user terdaftar di `public.admin_users` atau `public.teachers`. Akun guru ditolak `403` jika login dari browser biasa; akun Admin ditolak `403` jika login dari APK Android.
   - Setiap handler API memakai `requireAdminUser(request)` atau `requireAuthenticatedTeacher(request)` untuk menegakkan kembali validasi sesi JWT + kanal akses.

---

## 4. Arsitektur Database & Sinkronisasi Kelas (Supabase + RLS)

Skema database didefinisikan melalui 6 migrasi berurutan di [supabase/migrations/](../supabase/migrations):
1. `202612150001_absensi_sd_schema.sql`: tabel inti guru, kelas guru, siswa, sesi, dan log absensi + RLS awal.
2. `202612160001_username_login_security.sql`: penutupan direktori guru anonim + RPC `resolve_login_email`.
3. `202612160002_clear_dummy_students.sql`: pembersihan data siswa dummy awal.
4. `202612160003_school_sync_and_admin.sql`: tabel `school_classes`, `admin_users`, `school_class_id`, trigger `trg_sync_teacher_class_school_class`, fungsi `is_school_admin()`, serta kebijakan RLS sinkronisasi kelas.
5. `202612160004_unify_both_teacher_classes.sql`: trigger `trg_sync_teacher_role_from_classes` untuk menyinkronkan `teachers.role_type`.
6. `202612170001_separate_both_teacher_classes.sql`: memisahkan kembali penugasan `HOMEROOM` (Wali Kelas) dan `SUBJECT` (Kelas Bidang) menjadi baris `teacher_classes` terpisah serta memperbarui trigger peran.

### Diagram Relasi Entitas (ERD)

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
    school_classes ||--o{ students : "memiliki daftar siswa bersama"
    teachers ||--o{ teacher_classes : "mengampu"
    teachers ||--o{ attendance_sessions : "membuka sesi pribadi"
    teachers ||--o{ attendance_logs : "mencatat log pribadi"
    teachers ||--o| teacher_private_settings : "menyimpan token WA"
    teacher_classes ||--o{ attendance_sessions : "konteks sesi"
    attendance_sessions ||--o{ attendance_logs : "berisi"
    students ||--o{ attendance_logs : "memiliki"
```

### Aturan Sinkronisasi & Isolasi Data
1. **Sinkronisasi Siswa Berbasis Kelas (`school_class_id`)**:
   - Siswa terikat pada `school_classes.id` (bukan dimiliki eksklusif oleh satu guru). Normalisasi nama kelas (mis. `"Kelas 1A"` dan `"1A"`) disamakan lewat `normalize_class_key()`.
   - Trigger `trg_sync_teacher_class_school_class` otomatis mengisi `teacher_classes.school_class_id` saat guru ditugaskan. Dengan demikian, Wali Kelas 1A dan Guru Bidang (PJOK/Agama/TIK) yang mengajar kelas 1A langsung melihat daftar siswa serta barcode statis `STD:<NIS>` yang persis sama.
   - Hak ubah/tambah/hapus data siswa (`INSERT`/`UPDATE`/`DELETE` di `students`) dibatasi lewat RLS hanya untuk **Admin** (`is_school_admin()`) atau **Wali Kelas (`HOMEROOM`)** di `school_class_id` tersebut.
2. **Isolasi Absensi Antar Guru**:
   - Tabel `attendance_sessions` dan `attendance_logs` memiliki RLS `SELECT/WRITE` per `teacher_id = auth.uid()`. Guru satu tidak pernah membaca atau mengubah data kehadiran guru lain.
   - Admin Sekolah memperoleh akses baca seluruh `teachers`, `teacher_classes`, `students`, `attendance_sessions`, dan `attendance_logs` melalui fungsi `SECURITY DEFINER` `public.is_school_admin()`.
3. **Pemisahan Data Peran Ganda (`BOTH`) & Guru Bidang (`SUBJECT`)**:
   - Jika 1 guru menjadi Wali Kelas sekaligus Guru Bidang (termasuk pada kelas fisik yang sama), sistem tetap memisahkan entri `teacher_classes` menjadi baris `HOMEROOM` (`Wali: <Kelas>`) dan baris `SUBJECT` (`Bidang <Mapel>: <Kelas>`). Trigger `trg_sync_teacher_role_from_classes` menjaga `teachers.role_type` (`HOMEROOM`, `SUBJECT`, atau `BOTH`) otomatis sinkron.
   - Baik guru peran ganda (`BOTH`) maupun guru bidang saja (`SUBJECT`) selalu mencatat sesi scan, input manual, histori, dan ekspor Excel/PDF secara terpisah per masing-masing kelas/bidang (`resolveTeacherClassScope` di [src/lib/server-attendance.ts](../src/lib/server-attendance.ts) selalu beroperasi pada satu `teacher_classes.id` spesifik).

---

## 5. Katalog Endpoint API & Struktur Source Code

### Endpoint Auth & Profil
- `POST /api/auth/login` — Resolusi username via RPC `resolve_login_email`, validasi password ke Supabase Auth, dan pengecekan kanal `ADMIN` vs `TEACHER`.
- `POST /api/auth/logout` — Menutup sesi Supabase cookie.
- `POST /api/auth/change-password` — Verifikasi sandi lama dan perbarui kata sandi akun aktif (`admin` maupun `guru`).
- `GET /api/me` — Mengembalikan profil terautentikasi + daftar kelas guru.

### Endpoint Portal Website Admin (Khusus Browser Admin)
- `GET /api/admin/overview?date=YYYY-MM-DD&range=7|14|30` — Mengembalikan statistik sekolah, ringkasan 18 guru, daftar seluruh kelas beserta siswa (`schoolClassesOverview`), dan seri data grafik trafik harian (`trafficSeries`) melalui [src/lib/admin-reports.ts](../src/lib/admin-reports.ts).
- `GET /api/admin/teacher-attendance?teacherId=...&classId=...&date=YYYY-MM-DD` — Mengembalikan detail kehadiran siswa dari hasil scan & input manual guru terpilih untuk kelas/bidang yang dipilih.
- `GET /api/admin/master` & `POST /api/admin/master` — Menampilkan master kelas/guru/siswa serta aksi `import_students`, `assign_class`, `remove_assignment`.
- `GET /api/admin/export/excel?scope=SCHOOL|TEACHER&...` — Mengunduh file `.xlsx` 3 sheet menggunakan `ExcelJS` ([src/lib/excel-export.ts](../src/lib/excel-export.ts)).
- `GET /api/admin/export/pdf?scope=SCHOOL|TEACHER&...` — Mengunduh file `.pdf` laporan sekolah atau per guru menggunakan `jsPDF` + `autoTable` ([src/lib/pdf-export.ts](../src/lib/pdf-export.ts)).

### Endpoint Aplikasi Android Guru (Khusus Klien Aplikasi Android)
- `GET /api/classes` — Mengembalikan daftar kelas ampuannya (`teacher_classes`).
- `GET/POST /api/students`, `POST /api/students/import`, `PATCH/DELETE /api/students/[id]` — Pengelolaan siswa kelas & barcode statis `STD:<NIS>`.
- `GET /api/attendance/today`, `GET /api/attendance/history` — Rekapan sesi aktif dan histori bulanan milik guru.
- `POST /api/attendance/scan` — Mencatat scan barcode kamera/NIS (`BARCODE_SCAN`). Sesi `HOMEROOM` otomatis menilai `H` (`<= 07:15` WIB / `late_cutoff_time`) atau `T` (`>` batas jam), sedangkan `SUBJECT` mencatat `H` ([src/lib/attendance-rules.ts](../src/lib/attendance-rules.ts)).
- `POST /api/attendance/manual` — Mencatat status manual (`H`, `T`, `S`, `I`, `A`) beserta keterangan teks.
- `GET/PATCH /api/settings` — Mengatur `late_cutoff_time`, `wa_mode` (`OFF`/`WA_LINK`/`GATEWAY`), dan `teacher_private_settings`.
- `GET /api/export/excel` — Ekspor Excel 3 sheet untuk kelas guru bersangkutan.
- `POST /api/ai/summary` — Ringkasan naratif kehadiran bulanan via **MaikaVerse AI Gateway** (OpenAI-compatible). Body: `{ classId, month, year }`; memakai `fetchTeacherMonthlyExportData` lalu mengirim snapshot teragregasi ke `/chat/completions` ([src/lib/server-ai.ts](../src/lib/server-ai.ts)).

### Peta Modul Penting (`src/`)
- `src/components/AppShell.tsx` — Tata letak mobile-first untuk seluruh halaman Aplikasi Guru.
- `src/components/AttendanceTrafficChart.tsx` — Diagram SVG batang bertumpuk harian + garis tren `% Hadir` + bar perbandingan per kelas untuk Dashboard Admin.
- `src/components/LegadoThemeProvider.tsx` & `src/lib/md3-theme.ts` — Provider & generator token warna MD3 (`Sora`, `GR`, `Teal`, `Lemon`, `WH`, `Custom`) dengan mode permukaan `light`, `dark`, dan `amoled`.
- `src/lib/whatsapp.ts` & `src/lib/server-wa.ts` — Normalisasi nomor WA (`62...`), penyusunan template pesan orang tua (`WA_LINK`), dan pengiriman webhook `GATEWAY`.
- `src/lib/server-ai.ts` — Klien **MaikaVerse AI Gateway** (OpenAI-compatible): baca konfigurasi `MAIKAVERSE_*` dari env server, panggil `/chat/completions`, dan susun snapshot absensi bulanan untuk prompt ringkasan AI.

---

## 6. Setup Database, Deployment Produksi & Pengujian

### Variabel Lingkungan (`.env.local`)
Salin dari [.env.example](../.env.example):
- `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`: koneksi ke Supabase PostgreSQL.
- `NEXT_PUBLIC_APP_NAME`: `Jejak Hadir`.
- `CAPACITOR_SERVER_URL`: URL server produksi saat membuild APK Capacitor (opsional).
- `MAIKAVERSE_BASE_URL`, `MAIKAVERSE_API_KEY`, `MAIKAVERSE_MODEL`: integrasi **MaikaVerse AI Gateway** untuk fitur ringkasan AI (opsional; server-side only, jangan memakai prefix `NEXT_PUBLIC_` agar API key tidak bocor ke browser).

### Urutan Migrasi Database Supabase
Terapkan seluruh file SQL di [supabase/migrations/](../supabase/migrations) secara berurutan:
1. `202612150001_absensi_sd_schema.sql`
2. `202612160001_username_login_security.sql`
3. `202612160002_clear_dummy_students.sql`
4. `202612160003_school_sync_and_admin.sql`
5. `202612160004_unify_both_teacher_classes.sql`
6. `202612170001_separate_both_teacher_classes.sql`

### Deployment Web Server (Docker / VPS)
[next.config.ts](../next.config.ts) memakai `output: "standalone"` dan dipaketkan lewat [Dockerfile](../Dockerfile):

```powershell
docker build `
  --build-arg NEXT_PUBLIC_SUPABASE_URL="https://your-project-ref.supabase.co" `
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-key" `
  --build-arg NEXT_PUBLIC_APP_NAME="Jejak Hadir" `
  -t jejak-hadir:latest .

docker run -d -p 3000:3000 --name jejak-hadir jejak-hadir:latest
```

Variabel AI bersifat runtime (server-side), cukup diteruskan saat `docker run` tanpa perlu rebuild image:

```powershell
docker run -d -p 3000:3000 `
  -e MAIKAVERSE_BASE_URL="https://maikaverse.cv/v1" `
  -e MAIKAVERSE_API_KEY="sk-mka-..." `
  -e MAIKAVERSE_MODEL="brna/deepseek-v4.1-flash" `
  --name jejak-hadir jejak-hadir:latest
```

### Build APK Android Guru (Capacitor 9, Android 8.0+ / `minSdk 26`)
Dikonfigurasi di [android/app/src/main/AndroidManifest.xml](../android/app/src/main/AndroidManifest.xml) dengan izin `INTERNET` dan `CAMERA`:

```powershell
$env:CAPACITOR_SERVER_URL="https://domain-sekolah-anda"
npx cap sync android
.\android\gradlew.bat -p android assembleDebug
```

Hasil APK berada pada `android/app/build/outputs/apk/debug/app-debug.apk`. Tanpa `CAPACITOR_SERVER_URL`, APK membuka layar konfigurasi URL pada [cap-shell/index.html](../cap-shell/index.html).

### Pengujian & Verifikasi Developer
```powershell
$env:VITE_CONFIG_NATIVE_IGNORE_WARNING="true"
npm test
npm run lint
npm run build
```
