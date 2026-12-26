import { describe, expect, it } from "vitest";
import { validateTeacherAnnouncementInput } from "@/lib/announcements";
import {
  isValidIsoDate,
  phonesMatch,
  validateLeaveRequestInput,
  validateParentRegistrationInput,
} from "@/lib/parent-registration";
import { isParentOnlyPath, isTeacherOnlyPath } from "@/lib/platform-guard";

describe("parent portal channel guard", () => {
  it("classifies /api/parent as parent-only and /api/leave-requests as teacher-only", () => {
    expect(isParentOnlyPath("/api/parent")).toBe(true);
    expect(isParentOnlyPath("/api/parent/dashboard")).toBe(true);
    expect(isParentOnlyPath("/api/parent/leave-requests")).toBe(true);
    expect(isParentOnlyPath("/api/admin/parents")).toBe(false);

    expect(isTeacherOnlyPath("/api/leave-requests")).toBe(true);
    expect(isTeacherOnlyPath("/api/leave-requests/123")).toBe(true);
    expect(isTeacherOnlyPath("/api/parent/dashboard")).toBe(false);
  });
});

describe("parent registration validation and phone matching", () => {
  it("matches normalized Indonesian phone numbers and strictly rejects empty values", () => {
    expect(phonesMatch("0812-3456-7890", "+62 812 3456 7890")).toBe(true);
    expect(phonesMatch("6281234567890", "081234567890")).toBe(true);
    expect(phonesMatch("81234567890", "081234567890")).toBe(true);

    // Must never allow blank DB phone to match blank/invalid input
    expect(phonesMatch("", "")).toBe(false);
    expect(phonesMatch(null, "081234567890")).toBe(false);
    expect(phonesMatch("081234567890", "")).toBe(false);
    expect(phonesMatch("081234567890", "081234567891")).toBe(false);
  });

  it("validates valid parent registration payload and rejects invalid inputs", () => {
    const ok = validateParentRegistrationInput({
      nis: " 20260101 ",
      parentWaNumber: "0812-3456-7890",
      fullName: "Budi Santoso",
      email: "Budi.Wali@example.com",
      username: "  Wali Budi  ",
      password: "secretpassword",
    });

    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.data.nis).toBe("20260101");
      expect(ok.data.parentWaNumber).toBe("6281234567890");
      expect(ok.data.email).toBe("budi.wali@example.com");
      expect(ok.data.username).toBe("wali budi");
    }

    expect(
      validateParentRegistrationInput({
        nis: "12",
        parentWaNumber: "081234567890",
        fullName: "Budi",
        email: "budi@example.com",
        username: "wali budi",
        password: "password123",
      }).ok
    ).toBe(false);

    expect(
      validateParentRegistrationInput({
        nis: "20260101",
        parentWaNumber: "123",
        fullName: "Budi",
        email: "budi@example.com",
        username: "wali budi",
        password: "password123",
      }).ok
    ).toBe(false);

    expect(
      validateParentRegistrationInput({
        nis: "20260101",
        parentWaNumber: "081234567890",
        fullName: "Budi",
        email: "budi@example.com",
        username: "wali@email.com",
        password: "password123",
      }).ok
    ).toBe(false);

    expect(
      validateParentRegistrationInput({
        nis: "20260101",
        parentWaNumber: "081234567890",
        fullName: "Budi",
        email: "budi@example.com",
        username: "walibudi",
        password: "123",
      }).ok
    ).toBe(false);
  });
});

describe("leave request validation", () => {
  it("checks calendar ISO dates strictly", () => {
    expect(isValidIsoDate("2026-12-24")).toBe(true);
    expect(isValidIsoDate("2026-02-30")).toBe(false);
    expect(isValidIsoDate("24-12-2026")).toBe(false);
  });

  it("allows only S or I statuses and enforces reason length", () => {
    const valid = validateLeaveRequestInput({
      requestDate: "2026-12-24",
      status: "s",
      reason: "  Anak demam sejak semalam  ",
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.status).toBe("S");
      expect(valid.data.reason).toBe("Anak demam sejak semalam");
    }

    expect(
      validateLeaveRequestInput({
        requestDate: "2026-12-24",
        status: "H",
        reason: "Hadir biasa",
      }).ok
    ).toBe(false);

    expect(
      validateLeaveRequestInput({
        requestDate: "2026-12-24",
        status: "I",
        reason: "no",
      }).ok
    ).toBe(false);
  });
});

describe("teacher announcement validation", () => {
  it("accepts TUGAS with optional valid dueDate and blocks LIBUR for teachers", () => {
    const ok = validateTeacherAnnouncementInput({
      classId: "cls-1",
      title: "PR Matematika",
      body: "Kerjakan halaman 24 nomor 1 sampai 5.",
      category: "tugas",
      dueDate: "2026-12-28",
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.data.category).toBe("TUGAS");
      expect(ok.data.dueDate).toBe("2026-12-28");
    }

    expect(
      validateTeacherAnnouncementInput({
        classId: "cls-1",
        title: "Libur Nasional",
        body: "Sekolah diliburkan besok pagi.",
        category: "LIBUR",
      }).ok
    ).toBe(false);

    expect(
      validateTeacherAnnouncementInput({
        classId: "cls-1",
        title: "Hi",
        body: "Isi cukup panjang.",
        category: "INFO",
      }).ok
    ).toBe(false);

    expect(
      validateTeacherAnnouncementInput({
        classId: "cls-1",
        title: "PR IPA",
        body: "Bawa daun untuk praktikum besok.",
        category: "TUGAS",
        dueDate: "2026-02-30",
      }).ok
    ).toBe(false);

    expect(isTeacherOnlyPath("/api/announcements")).toBe(true);
    expect(isTeacherOnlyPath("/api/announcements/abc")).toBe(true);
  });
});
