export const APP_RELEASE = {
  name: "Jejak Absen",
  version: "1.0.0",
  versionCode: 5,
  releaseDate: "26 Desember 2026",
  minAndroid: "Android 8.0+",
  fileName: "JejakAbsen-v1.0.0.apk",
  sizeLabel: "24,6 MB",
  sha256: "332a832ad37f6eda2e8dd3b941a9897477ca633f80f29da1a860da1acada0e1c",
  pageUrl: "https://jejak-absen.vercel.app/download",
  downloadUrl:
    process.env.NEXT_PUBLIC_APK_DOWNLOAD_URL?.trim() ||
    "https://github.com/Achmadh7/jejak-absen/releases/download/v1.0.0/JejakAbsen-v1.0.0.apk",
  releasesUrl: "https://github.com/Achmadh7/jejak-absen/releases/tag/v1.0.0",
  changelog: [
    "Guru kini dapat mengirim Info & Tugas kelas (lengkap dengan tanggal tenggat opsional) langsung dari Dashboard.",
    "Push notification real-time lewat Firebase Cloud Messaging untuk presensi, izin, pengumuman, dan tugas.",
    "Tampilan halaman Akun guru diperbarui menjadi kartu identitas dan daftar pengaturan yang lebih rapi.",
    "Perbaikan crash saat membuka aplikasi di beberapa perangkat Android 15 (penghapusan WorkManager).",
  ],
} as const;
