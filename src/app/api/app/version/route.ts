import { NextResponse } from "next/server";
import { getLatestAppRelease } from "@/lib/app-release";

export const revalidate = 300;

export async function GET() {
  const release = await getLatestAppRelease();
  return NextResponse.json(
    {
      version: release.version,
      versionCode: release.versionCode,
      minSupportedVersionCode: release.minSupportedVersionCode,
      releaseDate: release.releaseDate,
      sizeLabel: release.sizeLabel,
      fileName: release.fileName,
      downloadUrl: release.downloadUrl,
      pageUrl: release.pageUrl,
      changelog: release.changelog,
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    }
  );
}
