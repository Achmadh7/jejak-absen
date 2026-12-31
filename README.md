<div align="center">

# Jejak Absen

Static-barcode attendance tracking for Indonesian elementary schools, split between a Next.js admin portal and a native Kotlin + Jetpack Compose Android app for teachers and parents.

[![Next.js](https://img.shields.io/badge/Next.js-16.5.2-000000?style=flat-square&logo=nextdotjs)](package.json)
[![React](https://img.shields.io/badge/React-19.3.1-149ECA?style=flat-square&logo=react)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0.3-3178C6?style=flat-square&logo=typescript)](package.json)
[![Kotlin](https://img.shields.io/badge/Kotlin-2.4.10_%2B_Compose-7F52FF?style=flat-square&logo=kotlin)](android/build.gradle)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-3ECF8E?style=flat-square&logo=supabase)](supabase/migrations)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3.5-06B6D4?style=flat-square&logo=tailwindcss)](package.json)
[![License](https://img.shields.io/badge/License-Apache_2.0-2A6DF4?style=flat-square)](LICENSE)

[Architecture](docs/ARSITEKTUR.md) · [Architecture Guide](docs/PANDUAN_ARSITEKTUR.md) · [Usage Guide](docs/PANDUAN_PENGGUNAAN.md) · [Docs Index](docs/README.md) · [License](LICENSE)

</div>

## Overview

Jejak Absen tracks daily attendance for elementary school students (grades 1 to 6) with static `QR Code` and `Code 128` barcode cards. One Next.js backend and one Supabase PostgreSQL database serve three roles across two clients.

| Client | Who uses it | What they do |
| :--- | :--- | :--- |
| Web Admin Portal (`https://jejak-absen.vercel.app`) | School admins and principals | View daily KPIs, monitor teacher check-ins, manage classes and student lifecycle (transfer, deactivate, reactivate), manage teacher and parent accounts, publish school announcements, and export Excel or PDF reports. |
| Android app (`Jejak Absen`, Android 8.0+) | Teachers (homeroom, subject, or both) | Sign up and sign in, scan barcodes with camera (plus NIS fallback), record sick/excused/absent entries manually, review parent leave requests, print A4 barcode sheets, edit profile and phone number, receive push alerts for new leave requests, and export Excel or PDF reports. |
| Android app (`Jejak Absen`, Android 8.0+) | Parents (one account per child) | Activate an account with the student's NIS and registered phone number, check today's attendance per teacher session, submit sick or excused leave requests, receive push alerts for attendance, leave status, and announcements, and view teacher contact info. |

The web login page only accepts admin accounts. Teachers and parents sign in through the Android app.

## Main features

### Web Admin Portal
- School-wide KPI summary and a 7, 14, or 30-day attendance traffic chart.
- Teacher monitoring filtered by role (all, homeroom, or subject) showing barcode scans and manual entries submitted from the app.
- Class and student management: add, edit, transfer between classes, mark inactive (`is_active = false`), and reactivate. Past attendance logs stay intact after a transfer or deactivation.
- Account management split into Teacher Accounts and Parent Accounts. Admins can update usernames, reset passwords, or delete a parent account so the student's NIS can be activated again.
- School announcements panel inside the Overview tab for posting `info`, `activity`, `holiday`, or `urgent` notices to everyone or to selected classes.
- Automatic sync via `useAutoSync` refreshes `/admin` when the tab regains focus or every 25 seconds, and flags newly registered teachers. `GET /api/admin/overview` keeps a 15-second in-memory cache with in-flight request deduplication and invalidates on admin student or teacher credential edits.
- School-level and per-teacher Excel (`.xlsx`) and PDF (`.pdf`) report exports.
- Health check endpoint at `GET /api/health` plus Vercel Web Analytics and Speed Insights.
- Sidebar navigation on desktop and tablet, and a slide-out drawer on phones.

### Native Android app (Kotlin + Jetpack Compose)
- Login splits into teacher and parent entry points. The server rejects sign-in if the account role does not match the chosen tab.
- Teacher mode (`MainTeacherApp`) has four bottom tabs: Dashboard, Scan, Students, and Account. It covers CameraX + bundled ML Kit scanning, manual NIS entry, sick/excused/absent logging, separate homeroom and subject class sessions, A4 card printing (`PdfDocument` + `PrintManager`), saving PNG cards to the gallery (`MediaStore`), a COUI add-student dialog with live `STD:<NIS>` preview, and Excel/PDF exports.
- Homeroom teachers review parent leave requests directly from the Dashboard. Approving a request writes an `S` or `I` attendance log to that date's homeroom session automatically.
- Parent mode (`MainParentApp`) has three bottom tabs: Home (today's status per teacher session plus announcement preview), Leave (submit sick/excused requests and track review status), and Info (teacher contact info and school announcements).
- Real-time push notifications run on Firebase Cloud Messaging (FCM HTTP v1) without background polling. While the app is open, `JejakMessagingService` shows an in-app banner at the top for 4.5 seconds. When the app is closed or backgrounded, Google Play Services displays high-importance heads-up notifications (`IMPORTANCE_HIGH`) on channels `jejak_attendance` and `jejak_school`. Android 13+ prompts for `POST_NOTIFICATIONS`. Alerts cover child attendance (scans and manual entries), leave request decisions, school announcements, and incoming leave requests for teachers.
- Teacher Account screen (`SettingsScreen.kt`) holds the profile card with Edit, `School` and `WhatsApp Number` rows, a `Sync` section (`Refresh Data`) that reloads attendance logs, the student list, and the teacher profile across tabs, `Change Password`, and a separated `Sign Out` row.
- Shared form and dialog components (`JejakFormControls.kt`) use static top labels to avoid Material 3 floating-label cutouts over dialog borders, a 6-column equal-width grade selector in `AddClassDialog`, 50/50 dialog footer buttons matching the crimson palette, and WCAG AA contrast tokens (`Theme.kt`) across light and dark modes.
- The Dashboard toolbar holds only the Indonesian-formatted date picker and `Manual Entry` button (refresh moved to Account), while attendance feed cards separate notes into their own block above a footer row with the input method and `Change Status` button.
- Automated WhatsApp notifications, WA Gateway integration, and `wa.me` links have been removed because parents use the Android app directly. Phone numbers (`students.parent_wa_number`, `parent_users.phone_number`, and `teachers.phone_number`) remain in the database for parent account activation and contact info.

## Security

- Role isolation runs both on the server (`requireAdminUser`, `requireAuthenticatedTeacher`, `requireAuthenticatedParent`) and in PostgreSQL via Supabase RLS.
- Partial unique index `uq_teacher_classes_single_homeroom` enforces one homeroom teacher per class. Teachers cannot assign themselves a `HOMEROOM` class through `POST /api/classes` or direct PostgREST calls.
- Usernames are scoped per portal (`admin_users`, `teachers`, and `parent_users`) via migration `202612260001_portal_scoped_usernames.sql`; login emails remain globally unique in Supabase Auth.
- Sensitive columns on `public.teachers` (`email_prefix`, `email`, `role_type`, `is_default_password`) are blocked from direct `UPDATE` by `authenticated` clients.
- The `resolve_login_email` RPC is restricted to `service_role` inside `/api/auth/login`.
- Android logout (`POST /api/auth/logout`) revokes the Bearer token on Supabase Auth directly.
- In-memory rate limiting ([src/lib/rate-limit.ts](src/lib/rate-limit.ts)) protects `/api/auth/login` (10 req/min per IP), `/api/auth/register` and `/api/auth/register-parent` (5 req/10 min per IP), `/api/attendance/scan` (120 req/min per user), `/api/announcements` (15 req/min per user), and `/api/devices/token` (20 req/min per user). For multi-instance deployments, back these limits with Vercel Firewall WAF or Redis.

## Tech stack

- Web and API: Next.js 16.5.2 (App Router), React 19.3.1, TypeScript 6.0.3, Tailwind CSS 4.3.5.
- Database and auth: Supabase PostgreSQL with Row Level Security (17 migrations in `supabase/migrations/`).
- Android app: AGP 9.4.1, Kotlin 2.4.10, Jetpack Compose BOM `2026.12.00`, `compileSdk 37`, `minSdk 26`, `targetSdk 36`, Retrofit `2.11.0`, OkHttp `4.12.0`, Kotlinx Serialization, DataStore `1.1.4`, Firebase Messaging (BoM `35.3.0`), CameraX `1.4.2`, ML Kit Barcode Scanning `17.3.0`, ZXing `3.5.3`.
- Push notifications: FCM HTTP v1 using `node:crypto` RS256 JWT signing ([src/lib/fcm.ts](src/lib/fcm.ts)) without `firebase-admin`.
- Exports, analytics, and tests: ExcelJS, jsPDF, jsPDF AutoTable, Vercel Web Analytics, Vercel Speed Insights, Vitest, ESLint, JUnit, and MockWebServer.

## Running locally

```powershell
git clone https://github.com/Achmadh7/jejak-absen.git
cd jejak-absen
npm install
Copy-Item .env.example .env.local
```

Fill in `.env.local` with your Supabase and Firebase project values:
- `SUPABASE_SERVICE_ROLE_KEY`: required for username login, teacher signup, parent activation and APIs, Android logout, device token management, and admin credential resets.
- `TEACHER_REGISTRATION_CODE`: required for self-service teacher signup in the Android app.
- `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY`: used to send FCM push alerts from the server. When any of the three is missing, push delivery is skipped without throwing.

For Android builds with FCM enabled, place `google-services.json` inside `android/app/` (ignored by git).

Start the local web server:

```powershell
npm run dev
```

Open `http://localhost:3000/login` to sign in to the admin portal.

Build the debug APK locally (requires JDK and Android SDK):

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
cd android
.\gradlew.bat testDebugUnitTest assembleDebug
```

The APK output goes to `android/app/build/outputs/apk/debug/app-debug.apk`. The GitHub Actions workflow in `.github/workflows/android-build.yml` runs on manual dispatch (`workflow_dispatch`).

## Other docs

These guides are written in Indonesian:

- [docs/ARSITEKTUR.md](docs/ARSITEKTUR.md): architecture diagram, role and leave flows, database ERD, migration order, API endpoints, rate limits, and FCM push setup.
- [docs/PANDUAN_ARSITEKTUR.md](docs/PANDUAN_ARSITEKTUR.md): repo walkthrough, request lifecycle, security rules, recipes for adding features, release checklist, and troubleshooting.
- [docs/PANDUAN_PENGGUNAAN.md](docs/PANDUAN_PENGGUNAAN.md): daily usage guide for school admins and teachers.

## License

Released under the [Apache License 2.0](LICENSE).

```
Copyright © 2026 Achmadh7
```

Third-party dependencies keep their own licenses. On Android, `com.google.mlkit:barcode-scanning` is governed by the [ML Kit Terms of Service](https://developers.google.com/ml-kit/terms).
