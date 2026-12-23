import { NextResponse } from "next/server";
import {
  buildAdminOverviewCacheKey,
  getOrLoadAdminOverview,
  normalizeOverviewRangeDays,
} from "@/lib/admin-overview-cache";
import { buildSchoolReportSnapshot } from "@/lib/admin-reports";
import { getDateStringInTimeZone } from "@/lib/attendance-rules";
import { isValidIsoDate } from "@/lib/parent-registration";
import { requireAdminUser } from "@/lib/supabase/auth-guard";

export async function GET(request: Request) {
  const auth = await requireAdminUser(request);
  if (!auth.ok) return auth.response;

  const { supabase, admin } = auth.ctx;
  const { searchParams } = new URL(request.url);
  const rawDate = searchParams.get("date")?.trim();
  const dateStr =
    rawDate && isValidIsoDate(rawDate)
      ? rawDate
      : getDateStringInTimeZone(new Date());
  const rangeDays = normalizeOverviewRangeDays(
    Number(searchParams.get("range") ?? 14)
  );
  const bypass = searchParams.get("fresh") === "1";

  const cacheKey = buildAdminOverviewCacheKey(admin.user_id, dateStr, rangeDays);

  try {
    const { data: payload, cacheStatus } = await getOrLoadAdminOverview(
      cacheKey,
      async () => {
        const snapshot = await buildSchoolReportSnapshot(
          supabase,
          admin,
          dateStr,
          rangeDays
        );
        return {
          admin: snapshot.admin,
          date: snapshot.date,
          schoolTotals: snapshot.schoolTotals,
          teachers: snapshot.teachers,
          schoolClassesOverview: snapshot.schoolClassesOverview,
          trafficSeries: snapshot.trafficSeries,
        };
      },
      { bypass }
    );

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "private, no-store",
        "X-Overview-Cache": cacheStatus,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal memuat data dashboard admin.",
      },
      { status: 500 }
    );
  }
}
