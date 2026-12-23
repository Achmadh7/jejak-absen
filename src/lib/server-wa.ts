import type { SupabaseClient } from "@supabase/supabase-js";
import { getDateStringInTimeZone } from "@/lib/attendance-rules";
import { assertSafeResolvedGatewayUrl } from "@/lib/server-attendance";
import type {
  AttendanceStatus,
  StudentRecord,
  TeacherClass,
  TeacherProfile,
  WaNotifyStatus,
} from "@/lib/types";
import {
  buildParentWhatsAppMessage,
  buildWhatsAppDeepLink,
  normalizeIndonesianPhone,
} from "@/lib/whatsapp";

export async function prepareParentNotification(
  supabase: SupabaseClient,
  params: {
    teacher: TeacherProfile;
    teacherClass: TeacherClass;
    student: StudentRecord;
    status: AttendanceStatus;
    recordedAt: string;
    note?: string | null;
  }
): Promise<{
  waLink: string | null;
  waMessage: string;
  waStatus: WaNotifyStatus;
}> {
  const recorded = new Date(params.recordedAt);
  const timeText = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(recorded);
  const dateText = getDateStringInTimeZone(recorded);

  const classLabel = params.teacherClass.subject_name
    ? `${params.teacherClass.class_name} (${params.teacherClass.subject_name})`
    : params.teacherClass.class_name;

  const waMessage = buildParentWhatsAppMessage({
    schoolName: params.teacher.school_name,
    studentName: params.student.full_name,
    classLabel,
    status: params.status,
    timeText,
    dateText,
    teacherName: params.teacher.name,
    note: params.note,
  });

  const waLink = buildWhatsAppDeepLink(
    params.student.parent_wa_number,
    waMessage
  );

  if (params.teacher.wa_mode === "OFF" || !waLink) {
    return { waLink, waMessage, waStatus: "SKIPPED" };
  }

  if (params.teacher.wa_mode === "WA_LINK") {
    return { waLink, waMessage, waStatus: "PENDING" };
  }

  // GATEWAY mode
  const phone = normalizeIndonesianPhone(params.student.parent_wa_number);
  if (!phone) {
    return { waLink: null, waMessage, waStatus: "SKIPPED" };
  }

  const { data: priv } = await supabase
    .from("teacher_private_settings")
    .select("wa_gateway_url, wa_gateway_token")
    .eq("teacher_id", params.teacher.id)
    .maybeSingle();

  const gatewayUrl = priv?.wa_gateway_url?.trim() ?? "";
  const gatewayToken = priv?.wa_gateway_token?.trim() ?? "";

  if (!gatewayUrl || !(await assertSafeResolvedGatewayUrl(gatewayUrl))) {
    return { waLink, waMessage, waStatus: "FAILED" };
  }

  try {
    const res = await fetch(gatewayUrl, {
      method: "POST",
      redirect: "manual",
      headers: {
        "Content-Type": "application/json",
        ...(gatewayToken ? { Authorization: gatewayToken } : {}),
      },
      body: JSON.stringify({
        target: phone,
        message: waMessage,
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (res.status >= 300 && res.status < 400) {
      return { waLink, waMessage, waStatus: "FAILED" };
    }

    return {
      waLink,
      waMessage,
      waStatus: res.ok ? "SENT" : "FAILED",
    };
  } catch {
    return { waLink, waMessage, waStatus: "FAILED" };
  }
}
