import { describe, expect, it } from "vitest";
import { APP_RELEASE, parseGitHubRelease } from "@/lib/app-release";

describe("parseGitHubRelease", () => {
  it("extracts version, build, sha256, apk url, and changelog bullets", () => {
    const parsed = parseGitHubRelease({
      tag_name: "v1.0.2",
      html_url: "https://github.com/Achmadh7/jejak-absen/releases/tag/v1.0.2",
      published_at: "2026-12-27T01:00:00Z",
      body: [
        "Rilis otomatis Android Jejak Absen (v1.0.2).",
        "",
        "- File: `JejakAbsen-v1.0.2.apk`",
        "- Build: `7`",
        "- Ukuran: 25.0 MB",
        "- SHA-256: `aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa`",
        "- Perbaikan bug scan barcode di ruangan redup.",
        "- Tampilan dialog izin lebih ringkas.",
      ].join("\n"),
      assets: [
        {
          name: "JejakAbsen-v1.0.2.apk",
          size: 26214400,
          browser_download_url:
            "https://github.com/Achmadh7/jejak-absen/releases/download/v1.0.2/JejakAbsen-v1.0.2.apk",
        },
      ],
    });

    expect(parsed.version).toBe("1.0.2");
    expect(parsed.versionCode).toBe(7);
    expect(parsed.sizeLabel).toBe("25,0 MB");
    expect(parsed.sha256).toBe(
      "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
    );
    expect(parsed.changelog).toEqual([
      "Perbaikan bug scan barcode di ruangan redup.",
      "Tampilan dialog izin lebih ringkas.",
    ]);
  });

  it("falls back safely when payload has no APK asset or is invalid", () => {
    expect(parseGitHubRelease(null)).toEqual(APP_RELEASE);
    expect(parseGitHubRelease({ tag_name: "v9.9.9", assets: [] })).toEqual(
      APP_RELEASE
    );
  });
});
