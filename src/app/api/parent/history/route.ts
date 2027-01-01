import { NextResponse } from "next/server";
import {
  getParentAndStudentContext,
  getParentMonthlyHistory,
} from "@/lib/server-parent";
import { requireAuthenticatedParent } from "@/lib/supabase/auth-guard";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const auth = await requireAuthenticatedParent(request);
  if (!auth.ok) return auth.response;

  const adminClient = createServiceRoleSupabaseClient();
  if (!adminClient) {
    return NextResponse.json(
      {
        error:
          "Konfigurasi server (SUPABASE_SERVICE_ROLE_KEY) belum diatur oleh admin.",
      },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const now = new Date();
  const month = Number(searchParams.get("month") ?? now.getMonth() + 1);
  const year = Number(searchParams.get("year") ?? now.getFullYear());

  if (
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12 ||
    !Number.isInteger(year) ||
    year < 2020 ||
    year > 2100
  ) {
    return NextResponse.json(
      { error: "Parameter bulan (1-12) dan tahun wajib valid." },
      { status: 400 }
    );
  }

  try {
    const ctx = await getParentAndStudentContext(
      adminClient,
      auth.ctx.parent.user_id,
      { existingParent: auth.ctx.parent }
    );
    if (!ctx.student) {
      return NextResponse.json(
        { error: "Data anak yang terhubung tidak ditemukan." },
        { status: 404 }
      );
    }

    const history = await getParentMonthlyHistory(
      adminClient,
      ctx.student.id,
      month,
      year
    );

    return NextResponse.json({
      month,
      year,
      student: ctx.student,
      summary: history.summary,
      items: history.items,
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat riwayat kehadiran bulanan anak." },
      { status: 500 }
    );
  }
}
