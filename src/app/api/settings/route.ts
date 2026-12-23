import { NextResponse } from "next/server";
import { assertSafeResolvedGatewayUrl } from "@/lib/server-attendance";
import { requireAuthenticatedTeacher } from "@/lib/supabase/auth-guard";
import type { WaMode } from "@/lib/types";
import { normalizeIndonesianPhone } from "@/lib/whatsapp";

export async function PATCH(request: Request) {
  const auth = await requireAuthenticatedTeacher(request);
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth.ctx;

  try {
    const body = (await request.json()) as {
      name?: string;
      school_name?: string;
      phone_number?: string;
      late_cutoff_time?: string;
      wa_mode?: WaMode;
      wa_gateway_url?: string;
      wa_gateway_token?: string;
    };

    const teacherPatch: Record<string, string> = {};
    if (typeof body.name === "string" && body.name.trim()) {
      teacherPatch.name = body.name.trim();
    }
    if (typeof body.school_name === "string" && body.school_name.trim()) {
      teacherPatch.school_name = body.school_name.trim();
    }
    if (typeof body.phone_number === "string") {
      const rawPhone = body.phone_number.trim();
      if (!rawPhone) {
        teacherPatch.phone_number = "";
      } else {
        const normalized = normalizeIndonesianPhone(rawPhone);
        if (!normalized) {
          return NextResponse.json(
            {
              error:
                "Nomor WhatsApp guru tidak valid (contoh: 081234567890).",
            },
            { status: 400 }
          );
        }
        teacherPatch.phone_number = normalized;
      }
    }
    if (typeof body.late_cutoff_time === "string") {
      if (!/^([01]?\d|2[0-3]):([0-5]\d)$/.test(body.late_cutoff_time.trim())) {
        return NextResponse.json(
          { error: "Format jam batas terlambat harus HH:MM (contoh 07:15)." },
          { status: 400 }
        );
      }
      teacherPatch.late_cutoff_time = body.late_cutoff_time.trim();
    }
    if (
      body.wa_mode &&
      ["OFF", "WA_LINK", "GATEWAY"].includes(body.wa_mode)
    ) {
      teacherPatch.wa_mode = body.wa_mode;
    }

    if (Object.keys(teacherPatch).length > 0) {
      const { error } = await supabase
        .from("teachers")
        .update(teacherPatch)
        .eq("id", user.id);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
    }

    if (
      typeof body.wa_gateway_url === "string" ||
      typeof body.wa_gateway_token === "string"
    ) {
      const urlVal = body.wa_gateway_url?.trim() ?? "";
      if (urlVal && !(await assertSafeResolvedGatewayUrl(urlVal))) {
        return NextResponse.json(
          {
            error:
              "URL WA Gateway harus menggunakan HTTPS publik yang valid.",
          },
          { status: 400 }
        );
      }

      const privatePatch: {
        teacher_id: string;
        updated_at: string;
        wa_gateway_url?: string;
        wa_gateway_token?: string;
      } = {
        teacher_id: user.id,
        updated_at: new Date().toISOString(),
      };
      if (typeof body.wa_gateway_url === "string") {
        privatePatch.wa_gateway_url = urlVal;
      }
      if (
        typeof body.wa_gateway_token === "string" &&
        body.wa_gateway_token.trim() !== ""
      ) {
        privatePatch.wa_gateway_token = body.wa_gateway_token.trim();
      }

      const { error: privErr } = await supabase
        .from("teacher_private_settings")
        .upsert(privatePatch, { onConflict: "teacher_id" });

      if (privErr) {
        return NextResponse.json({ error: privErr.message }, { status: 400 });
      }
    }

    const { data: updatedTeacher } = await supabase
      .from("teachers")
      .select("*")
      .eq("id", user.id)
      .single();

    return NextResponse.json({ teacher: updatedTeacher });
  } catch {
    return NextResponse.json(
      { error: "Gagal menyimpan pengaturan guru." },
      { status: 500 }
    );
  }
}
