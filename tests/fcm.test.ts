import { describe, expect, it } from "vitest";
import {
  buildFcmPayload,
  formatAttendanceSourceLabel,
  isFcmConfigured,
  normalizePrivateKey,
  shouldPruneToken,
} from "@/lib/fcm";

describe("fcm helpers", () => {
  it("normalizes escaped newlines and wrapping quotes in private keys", () => {
    const raw = '"-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----\\n"';
    expect(normalizePrivateKey(raw)).toBe(
      "-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n"
    );
  });

  it("reports not configured when Firebase env vars are missing", () => {
    expect(isFcmConfigured({})).toBe(false);
    expect(
      isFcmConfigured({
        FIREBASE_PROJECT_ID: "absen-siswa-43d8f",
        FIREBASE_CLIENT_EMAIL: "bot@absen-siswa-43d8f.iam.gserviceaccount.com",
        FIREBASE_PRIVATE_KEY: "-----BEGIN PRIVATE KEY-----\\nfoo\\n-----END PRIVATE KEY-----",
      })
    ).toBe(true);
  });

  it("builds high-priority notification and data payload targeting matching channel", () => {
    const payload = buildFcmPayload("token-xyz", {
      key: "att:1:H",
      title: "Presensi Ani: Hadir",
      body: "Wali Kelas · 2026-12-26 pukul 07:05 WIB",
      channel: "ATTENDANCE",
    });

    expect(payload.message.token).toBe("token-xyz");
    expect(payload.message.notification.title).toBe("Presensi Ani: Hadir");
    expect(payload.message.data.channel).toBe("ATTENDANCE");
    expect(payload.message.android.priority).toBe("HIGH");
    expect(payload.message.android.notification.channel_id).toBe("jejak_attendance");
  });

  it("prunes only unregistered or missing FCM tokens", () => {
    expect(shouldPruneToken(404, "NOT_FOUND")).toBe(true);
    expect(shouldPruneToken(400, '{"error":{"details":[{"errorCode":"UNREGISTERED"}]}}')).toBe(true);
    expect(shouldPruneToken(400, "INVALID_ARGUMENT")).toBe(false);
    expect(shouldPruneToken(500, "INTERNAL")).toBe(false);
  });

  it("formats attendance push source label with subject name when present", () => {
    expect(formatAttendanceSourceLabel("HOMEROOM", null)).toBe("Wali Kelas");
    expect(formatAttendanceSourceLabel("SUBJECT", "PJOK")).toBe("Guru Bidang (PJOK)");
    expect(formatAttendanceSourceLabel("SUBJECT", "  ")).toBe("Guru Bidang");
  });
});
