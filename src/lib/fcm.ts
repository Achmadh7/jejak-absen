import { createSign } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/server";

export type FcmChannel = "ATTENDANCE" | "SCHOOL";

export interface FcmNotificationInput {
  key: string;
  title: string;
  body: string;
  channel: FcmChannel;
}

export interface FcmConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

export interface FcmSendResult {
  sent: number;
  failed: number;
  pruned: number;
  skipped: boolean;
}

const FCM_SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
const OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const ANDROID_CHANNEL_MAP: Record<FcmChannel, string> = {
  ATTENDANCE: "jejak_attendance",
  SCHOOL: "jejak_school",
};

// shortcut: OAuth token cache lives per serverless instance; fine until cold starts become measurable.
let cachedAccessToken: { token: string; expiresAtMs: number; clientEmail: string } | null = null;

export function formatAttendanceSourceLabel(
  contextType: "HOMEROOM" | "SUBJECT",
  subjectName?: string | null
): string {
  if (contextType !== "SUBJECT") return "Wali Kelas";
  const subject = subjectName?.trim();
  return subject ? `Guru Bidang (${subject})` : "Guru Bidang";
}

export function normalizePrivateKey(raw: string): string {
  return raw.trim().replace(/^"(.*)"$/, "$1").replace(/\\n/g, "\n");
}

export function getFcmConfig(
  env: Record<string, string | undefined> = process.env
): FcmConfig | null {
  const projectId = env.FIREBASE_PROJECT_ID?.trim() ?? "";
  const clientEmail = env.FIREBASE_CLIENT_EMAIL?.trim() ?? "";
  const privateKeyRaw = env.FIREBASE_PRIVATE_KEY ?? "";
  const privateKey = normalizePrivateKey(privateKeyRaw);

  if (!projectId || !clientEmail || !privateKey.includes("PRIVATE KEY")) {
    return null;
  }

  return { projectId, clientEmail, privateKey };
}

export function isFcmConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return getFcmConfig(env) !== null;
}

export function buildFcmPayload(
  token: string,
  input: FcmNotificationInput
) {
  const channelId = ANDROID_CHANNEL_MAP[input.channel];
  const title = input.title.trim().slice(0, 120);
  const body = input.body.trim().slice(0, 240);
  const key = input.key.trim().slice(0, 160);

  return {
    message: {
      token,
      // Include both notification and data so killed apps render in the OS tray while foreground apps show the in-app popup.
      notification: { title, body },
      data: {
        key,
        title,
        body,
        channel: input.channel,
      },
      android: {
        priority: "HIGH",
        notification: {
          channel_id: channelId,
          icon: "ic_stat_notification",
          notification_priority: "PRIORITY_HIGH",
          default_sound: true,
          default_vibrate_timings: true,
        },
      },
    },
  };
}

export function shouldPruneToken(status: number, errorText: string): boolean {
  if (status === 404) return true;
  if (status === 400 && errorText.includes("INVALID_ARGUMENT")) return false;
  return (
    errorText.includes("UNREGISTERED") ||
    errorText.includes("NOT_FOUND") ||
    errorText.includes("registration token is not a valid FCM")
  );
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function signServiceAccountJwt(config: FcmConfig, nowSec: number): string {
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: config.clientEmail,
      scope: FCM_SCOPE,
      aud: OAUTH_TOKEN_URL,
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );
  const signingInput = `${header}.${claim}`;
  const signer = createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(config.privateKey));
  return `${signingInput}.${signature}`;
}

async function getAccessToken(config: FcmConfig): Promise<string | null> {
  const nowMs = Date.now();
  if (
    cachedAccessToken &&
    cachedAccessToken.clientEmail === config.clientEmail &&
    cachedAccessToken.expiresAtMs - 60_000 > nowMs
  ) {
    return cachedAccessToken.token;
  }

  const assertion = signServiceAccountJwt(config, Math.floor(nowMs / 1000));
  const res = await fetch(OAUTH_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  if (!res.ok) {
    return null;
  }

  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!data.access_token) return null;

  const expiresInSec = typeof data.expires_in === "number" ? data.expires_in : 3600;
  cachedAccessToken = {
    token: data.access_token,
    expiresAtMs: nowMs + expiresInSec * 1000,
    clientEmail: config.clientEmail,
  };
  return data.access_token;
}

export function resetFcmCacheForTest(): void {
  cachedAccessToken = null;
}

export async function sendPushToUsers(
  userIds: string[],
  input: FcmNotificationInput,
  adminClient?: SupabaseClient | null
): Promise<FcmSendResult> {
  const uniqueUserIds = [...new Set(userIds.filter(Boolean))];
  if (uniqueUserIds.length === 0) {
    return { sent: 0, failed: 0, pruned: 0, skipped: true };
  }

  const config = getFcmConfig();
  if (!config) {
    return { sent: 0, failed: 0, pruned: 0, skipped: true };
  }

  const client = adminClient ?? createServiceRoleSupabaseClient();
  if (!client) {
    return { sent: 0, failed: 0, pruned: 0, skipped: true };
  }

  const { data: rows, error } = await client
    .from("device_tokens")
    .select("token")
    .in("user_id", uniqueUserIds);

  if (error || !rows || rows.length === 0) {
    return { sent: 0, failed: 0, pruned: 0, skipped: true };
  }

  const tokens = [...new Set(rows.map((r) => String(r.token ?? "")).filter(Boolean))];
  if (tokens.length === 0) {
    return { sent: 0, failed: 0, pruned: 0, skipped: true };
  }

  const accessToken = await getAccessToken(config);
  if (!accessToken) {
    return { sent: 0, failed: tokens.length, pruned: 0, skipped: false };
  }

  const endpoint = `https://fcm.googleapis.com/v1/projects/${config.projectId}/messages:send`;
  const staleTokens: string[] = [];
  let sent = 0;
  let failed = 0;

  await Promise.allSettled(
    tokens.map(async (token) => {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(buildFcmPayload(token, input)),
      });

      if (res.ok) {
        sent += 1;
        return;
      }

      failed += 1;
      const errText = await res.text().catch(() => "");
      if (shouldPruneToken(res.status, errText)) {
        staleTokens.push(token);
      }
    })
  );

  if (staleTokens.length > 0) {
    await client.from("device_tokens").delete().in("token", staleTokens);
  }

  return { sent, failed, pruned: staleTokens.length, skipped: false };
}

export async function notifyStudentParents(
  studentId: string,
  input: FcmNotificationInput,
  adminClient?: SupabaseClient | null
): Promise<FcmSendResult> {
  if (!isFcmConfigured()) {
    return { sent: 0, failed: 0, pruned: 0, skipped: true };
  }
  const client = adminClient ?? createServiceRoleSupabaseClient();
  if (!client) {
    return { sent: 0, failed: 0, pruned: 0, skipped: true };
  }
  const { data: parents } = await client
    .from("parent_users")
    .select("user_id")
    .eq("student_id", studentId);
  const userIds = (parents ?? []).map((p) => String(p.user_id ?? ""));
  return sendPushToUsers(userIds, input, client);
}

export async function notifyClassHomeroomTeachers(
  schoolClassId: string,
  input: FcmNotificationInput,
  adminClient?: SupabaseClient | null
): Promise<FcmSendResult> {
  if (!isFcmConfigured()) {
    return { sent: 0, failed: 0, pruned: 0, skipped: true };
  }
  const client = adminClient ?? createServiceRoleSupabaseClient();
  if (!client) {
    return { sent: 0, failed: 0, pruned: 0, skipped: true };
  }
  const { data: teachers } = await client
    .from("teacher_classes")
    .select("teacher_id")
    .eq("school_class_id", schoolClassId)
    .eq("context_type", "HOMEROOM");
  const userIds = (teachers ?? []).map((t) => String(t.teacher_id ?? ""));
  return sendPushToUsers(userIds, input, client);
}

export async function notifyAnnouncementParents(
  targetSchoolClassId: string | null,
  input: FcmNotificationInput,
  adminClient?: SupabaseClient | null
): Promise<FcmSendResult> {
  if (!isFcmConfigured()) {
    return { sent: 0, failed: 0, pruned: 0, skipped: true };
  }
  const client = adminClient ?? createServiceRoleSupabaseClient();
  if (!client) {
    return { sent: 0, failed: 0, pruned: 0, skipped: true };
  }

  let userIds: string[] = [];
  if (!targetSchoolClassId) {
    const { data: parents } = await client.from("parent_users").select("user_id");
    userIds = (parents ?? []).map((p) => String(p.user_id ?? ""));
  } else {
    const { data: students } = await client
      .from("students")
      .select("id")
      .eq("school_class_id", targetSchoolClassId)
      .eq("is_active", true);
    const studentIds = (students ?? []).map((s) => String(s.id ?? "")).filter(Boolean);
    if (studentIds.length === 0) {
      return { sent: 0, failed: 0, pruned: 0, skipped: true };
    }
    const { data: parents } = await client
      .from("parent_users")
      .select("user_id")
      .in("student_id", studentIds);
    userIds = (parents ?? []).map((p) => String(p.user_id ?? ""));
  }

  return sendPushToUsers(userIds, input, client);
}
