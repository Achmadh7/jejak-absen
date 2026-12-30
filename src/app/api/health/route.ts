import { NextResponse } from "next/server";
import {
  createAnonSupabaseClient,
  createServiceRoleSupabaseClient,
} from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const noStoreHeaders = {
    "Cache-Control": "no-store, no-cache, must-revalidate",
  };

  try {
    const supabase =
      createServiceRoleSupabaseClient() ?? createAnonSupabaseClient();

    const { error } = await supabase
      .from("school_classes")
      .select("id")
      .limit(1);

    if (error) {
      return NextResponse.json(
        { ok: false, error: "Database unavailable" },
        { status: 503, headers: noStoreHeaders }
      );
    }

    return NextResponse.json(
      { ok: true, timestamp: new Date().toISOString() },
      { status: 200, headers: noStoreHeaders }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Database unavailable" },
      { status: 503, headers: noStoreHeaders }
    );
  }
}
