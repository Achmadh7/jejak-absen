import { NextResponse } from "next/server";
import {
  createServerSupabaseClient,
  createServiceRoleSupabaseClient,
} from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");
    if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
      const token = authHeader.slice(7).trim();
      if (token) {
        const adminClient = createServiceRoleSupabaseClient();
        if (adminClient) {
          // Revoke the Bearer session server-side so captured refresh/access tokens stop working
          const { error } = await adminClient.auth.admin.signOut(
            token,
            "local"
          );
          if (error) {
            return NextResponse.json(
              { ok: true, revoked: false },
              { status: 200 }
            );
          }
          return NextResponse.json({ ok: true, revoked: true });
        }
      }
    }

    const supabase = await createServerSupabaseClient();
    await supabase.auth.signOut();
    return NextResponse.json({ ok: true, revoked: true });
  } catch {
    return NextResponse.json(
      { error: "Gagal keluar dari sesi." },
      { status: 500 }
    );
  }
}
