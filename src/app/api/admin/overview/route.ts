import { NextResponse } from "next/server";
import { buildSchoolReportSnapshot } from "@/lib/admin-reports";
import { getDateStringInTimeZone } from "@/lib/attendance-rules";
import { requireAdminUser } from "@/lib/supabase/auth-guard";

export async function GET(request: Request) {
  const auth = await requireAdminUser(request);
  if (!auth.ok) return auth.response;

  const { supabase, admin } = auth.ctx;
  const { searchParams } = new URL(request.url);
  const dateStr =
    searchParams.get("date")?.trim() || getDateStringInTimeZone(new Date());
  const rangeDays = Number(searchParams.get("range") ?? 14);

  try {
    const snapshot = await buildSchoolReportSnapshot(
      supabase,
      admin,
      dateStr,
      rangeDays
    );

    return NextResponse.json({
      admin: snapshot.admin,
      date: snapshot.date,
      schoolTotals: snapshot.schoolTotals,
      teachers: snapshot.teachers,
      schoolClassesOverview: snapshot.schoolClassesOverview,
      trafficSeries: snapshot.trafficSeries,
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
