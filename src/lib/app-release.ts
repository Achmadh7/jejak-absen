export interface AppReleaseInfo {
  name: string;
  version: string;
  versionCode: number;
  minSupportedVersionCode: number;
  releaseDate: string;
  minAndroid: string;
  fileName: string;
  sizeLabel: string;
  sha256: string;
  pageUrl: string;
  downloadUrl: string;
  releasesUrl: string;
  changelog: readonly string[];
}

export const GITHUB_REPO = "Achmadh7/jejak-absen";

export const APP_RELEASE: AppReleaseInfo = {
  name: "Jejak Absen",
  version: "1.0.0",
  versionCode: 5,
  minSupportedVersionCode: 1,
  releaseDate: "26 Desember 2026",
  minAndroid: "Android 8.0+",
  fileName: "JejakAbsen-v1.0.0.apk",
  sizeLabel: "24,6 MB",
  sha256: "332a832ad37f6eda2e8dd3b941a9897477ca633f80f29da1a860da1acada0e1c",
  pageUrl: "https://jejak-absen.vercel.app/download",
  downloadUrl:
    process.env.NEXT_PUBLIC_APK_DOWNLOAD_URL?.trim() ||
    `https://github.com/${GITHUB_REPO}/releases/download/v1.0.0/JejakAbsen-v1.0.0.apk`,
  releasesUrl: `https://github.com/${GITHUB_REPO}/releases/tag/v1.0.0`,
  changelog: [
    "Halaman masuk diperbarui dengan tampilan lebih sederhana, logo sekolah lebih besar, dan petunjuk reset kata sandi.",
    "Tombol Segarkan Data dipindahkan ke tab Akun guru agar tombol Tanggal dan Catat Manual di Beranda lebih lega.",
    "Ketuk langsung baris siswa di Beranda guru untuk mengubah presensi tanpa menekan tombol kecil.",
    "Banner hasil scan lebih jelas terbaca di ruangan terang maupun mode gelap, dan hapus info kelas sekarang meminta konfirmasi dulu.",
    "Catatan sesi di Beranda wali murid disatukan dalam satu kartu, tombol telepon dan salin nomor guru lebih besar, dan form izin punya penghitung karakter.",
    "Tinggi kalender pilih tanggal tetap stabil saat ganti bulan, serta warna teks dan ukuran tombol di seluruh aplikasi dirapikan agar lebih nyaman dipakai.",
  ],
};

interface GitHubReleaseAsset {
  name?: string;
  size?: number;
  browser_download_url?: string;
}

interface GitHubReleasePayload {
  tag_name?: string;
  html_url?: string;
  body?: string | null;
  published_at?: string;
  assets?: GitHubReleaseAsset[];
}

const DATE_FMT_ID = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "long",
  year: "numeric",
});

function formatMbLabel(bytes: number): string {
  const mb = (bytes / (1024 * 1024)).toFixed(1).replace(".", ",");
  return `${mb} MB`;
}

export function parseGitHubRelease(
  payload: unknown,
  fallback: AppReleaseInfo = APP_RELEASE
): AppReleaseInfo {
  if (!payload || typeof payload !== "object") return fallback;
  const data = payload as GitHubReleasePayload;
  const rawTag = typeof data.tag_name === "string" ? data.tag_name.trim() : "";
  const assets = Array.isArray(data.assets) ? data.assets : [];
  const apkAsset = assets.find(
    (a) =>
      typeof a.name === "string" &&
      a.name.toLowerCase().endsWith(".apk") &&
      typeof a.browser_download_url === "string" &&
      a.browser_download_url.startsWith("https://")
  );

  if (!rawTag || !apkAsset) return fallback;

  const body = typeof data.body === "string" ? data.body : "";
  const shaMatch = body.match(/SHA-256:\s*`?([0-9a-fA-F]{64})`?/i);
  const buildMatch = body.match(/Build:\s*`?(\d+)`?/i);
  const parsedVersionCode = buildMatch ? Number.parseInt(buildMatch[1], 10) : fallback.versionCode;
  const versionCode = Number.isFinite(parsedVersionCode) && parsedVersionCode > 0
    ? parsedVersionCode
    : fallback.versionCode;

  const notesLines = body
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^[-*]\s+/.test(line))
    .map((line) => line.replace(/^[-*]\s+/, "").trim())
    .filter(
      (line) =>
        line.length > 0 &&
        !/^(File|Ukuran|SHA-256|Build):/i.test(line)
    );

  const publishedDate =
    typeof data.published_at === "string" && !Number.isNaN(Date.parse(data.published_at))
      ? DATE_FMT_ID.format(new Date(data.published_at))
      : fallback.releaseDate;

  return {
    name: fallback.name,
    version: rawTag.replace(/^v/i, ""),
    versionCode,
    minSupportedVersionCode: fallback.minSupportedVersionCode,
    releaseDate: publishedDate,
    minAndroid: fallback.minAndroid,
    fileName: apkAsset.name!,
    sizeLabel:
      typeof apkAsset.size === "number" && apkAsset.size > 0
        ? formatMbLabel(apkAsset.size)
        : fallback.sizeLabel,
    sha256: shaMatch ? shaMatch[1].toLowerCase() : "",
    pageUrl: fallback.pageUrl,
    downloadUrl: apkAsset.browser_download_url!,
    releasesUrl:
      typeof data.html_url === "string" && data.html_url.startsWith("https://")
        ? data.html_url
        : fallback.releasesUrl,
    changelog: notesLines.length > 0 ? notesLines : fallback.changelog,
  };
}

export async function getLatestAppRelease(): Promise<AppReleaseInfo> {
  try {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "JejakAbsenWeb/1.0",
    };
    const token = process.env.GITHUB_TOKEN?.trim();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`,
      {
        headers,
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) return APP_RELEASE;
    const json = await res.json();
    return parseGitHubRelease(json, APP_RELEASE);
  } catch {
    return APP_RELEASE;
  }
}
