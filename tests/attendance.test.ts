import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import {
  calculateClassSummary,
  determineScanStatusFromMinutes,
  formatCanonicalClassName,
  formatTeacherClassLabel,
  normalizeClassKey,
  parseLoginIdentifier,
  parseStudentBarcode,
  parseStudentsCsv,
} from "@/lib/attendance-rules";
import { buildTrailingDateKeys } from "@/lib/admin-reports";
import {
  buildAttendanceWorkbookBuffer,
  buildSchoolWorkbookBuffer,
} from "@/lib/excel-export";
import { buildLegadoMd3Tokens } from "@/lib/md3-theme";
import {
  buildSchoolSummaryPdfBuffer,
  buildTeacherAttendancePdfBuffer,
} from "@/lib/pdf-export";
import {
  classifyClientChannel,
  isAdminOnlyPath,
  isAndroidAppUserAgent,
  isTeacherOnlyPath,
} from "@/lib/platform-guard";
import {
  buildAdminStudentInsertPayload,
  buildAdminStudentUpdatePatch,
  formatStudentConstraintError,
  getStudentMutationTag,
  toHistoricalStudents,
} from "@/lib/student-admin";
import {
  validateTeacherRegistrationInput,
  verifyRegistrationCode,
} from "@/lib/registration";
import type { AttendanceLog, StudentRecord } from "@/lib/types";
import {
  buildParentWhatsAppMessage,
  buildWhatsAppDeepLink,
  normalizeIndonesianPhone,
} from "@/lib/whatsapp";

describe("attendance-rules", () => {
  it("parses static STD:<NIS> and bare NIS barcodes", () => {
    expect(parseStudentBarcode("STD:20260101\n")).toEqual({
      valid: true,
      normalizedBarcode: "STD:20260101",
      nisCandidate: "20260101",
    });

    expect(parseStudentBarcode("20260102")).toEqual({
      valid: true,
      normalizedBarcode: "STD:20260102",
      nisCandidate: "20260102",
    });

    expect(parseStudentBarcode("   ").valid).toBe(false);
    expect(parseStudentBarcode("STD:a").valid).toBe(false);
  });

  it("parses login username and email identifiers cleanly", () => {
    expect(parseLoginIdentifier("  Siti.Rahma  ")).toEqual({
      valid: true,
      kind: "username",
      normalized: "siti.rahma",
    });
    expect(parseLoginIdentifier("Ahmad.Fauzi@sdn1.sch.id")).toEqual({
      valid: true,
      kind: "email",
      normalized: "ahmad.fauzi@sdn1.sch.id",
    });
    expect(parseLoginIdentifier("  Pak  Budi 4A ")).toEqual({
      valid: true,
      kind: "username",
      normalized: "pak budi 4a",
    });
    expect(parseLoginIdentifier("bad@user")).toEqual({
      valid: false,
      kind: "invalid",
      normalized: "",
    });
    expect(parseLoginIdentifier("a")).toEqual({
      valid: false,
      kind: "invalid",
      normalized: "",
    });
    expect(parseLoginIdentifier("")).toEqual({
      valid: false,
      kind: "invalid",
      normalized: "",
    });
  });

  it("normalizes class names consistently for Wali Kelas and Guru Bidang sync", () => {
    expect(normalizeClassKey("Kelas 1A")).toBe("1a");
    expect(normalizeClassKey("  1 a ")).toBe("1a");
    expect(formatCanonicalClassName("1a")).toBe("Kelas 1A");

    const csv = "nis,full_name,class_name,grade_level\n20260101,Murid A,Kelas 1A,1";
    const parsed = parseStudentsCsv(csv, 1);
    expect(parsed.rows[0].class_name).toBe("Kelas 1A");

    expect(
      formatTeacherClassLabel({
        class_name: "Kelas 4B",
        subject_name: null,
        context_type: "HOMEROOM",
      })
    ).toBe("Wali: Kelas 4B");
    expect(
      formatTeacherClassLabel({
        class_name: "Kelas 4B",
        subject_name: "Matematika",
        context_type: "SUBJECT",
      })
    ).toBe("Bidang Matematika: Kelas 4B");
  });

  it("always records Hadir for barcode scans regardless of time or role", () => {
    expect(determineScanStatusFromMinutes(7 * 60 + 15, "07:15", "HOMEROOM")).toBe("H");
    expect(determineScanStatusFromMinutes(7 * 60 + 16, "07:15", "HOMEROOM")).toBe("H");
    expect(determineScanStatusFromMinutes(10 * 60 + 30, "07:15", "SUBJECT")).toBe("H");
  });

  it("calculates summary totals and folds legacy T logs into hadirCount", () => {
    const students: Pick<StudentRecord, "id" | "is_active">[] = [
      { id: "s1", is_active: true },
      { id: "s2", is_active: true },
      { id: "s3", is_active: true },
      { id: "s4", is_active: true },
      { id: "s5", is_active: false },
    ];
    const logs: Pick<AttendanceLog, "student_id" | "status">[] = [
      { student_id: "s1", status: "H" },
      { student_id: "s2", status: "T" },
      { student_id: "s3", status: "S" },
    ];

    const summary = calculateClassSummary(students, logs);
    expect(summary.totalStudents).toBe(4);
    expect(summary.recordedCount).toBe(3);
    expect(summary.unrecordedCount).toBe(1);
    expect(summary.hadirCount).toBe(2);
    expect(summary.terlambatCount).toBe(0);
    expect(summary.sakitCount).toBe(1);
    expect(summary.presentPercentage).toBe(50);
  });

  it("parses comma and semicolon student CSV imports cleanly", () => {
    const csv = [
      "nis;nama;kelas;orangtua;wa;format",
      '20261001;"Aisyah Putri, S";3;Ibu Siti;0812-3456-7890;QR_CODE',
      "20261002;Bima Pratama;3;Bapak Budi;6281398765432;CODE_128",
      ";Tanpa NIS;3;;;",
    ].join("\n");

    const parsed = parseStudentsCsv(csv, 1);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0].full_name).toBe("Aisyah Putri, S");
    expect(parsed.rows[1].barcode_format).toBe("CODE_128");
    expect(parsed.errors).toHaveLength(1);
  });
});

describe("whatsapp helpers", () => {
  it("normalizes Indonesian numbers and builds safe deep links", () => {
    expect(normalizeIndonesianPhone("0812-3456-7890")).toBe("6281234567890");
    expect(normalizeIndonesianPhone("+62 813 1111 2222")).toBe("6281311112222");
    expect(normalizeIndonesianPhone("123")).toBe("");

    const msg = buildParentWhatsAppMessage({
      schoolName: "SDN 01 Harapan Bangsa",
      studentName: "Aisyah Putri",
      classLabel: "Kelas 1A",
      status: "S",
      timeText: "07:20",
      dateText: "2026-12-16",
      teacherName: "Siti Rahma, S.Pd",
      note: "Demam tinggi",
    });

    expect(msg).toContain("Aisyah Putri");
    expect(msg).toContain("Sakit");
    expect(msg).toContain("Demam tinggi");
    expect(msg).not.toContain("—");

    const link = buildWhatsAppDeepLink("081234567890", msg);
    expect(link).toContain("https://wa.me/6281234567890?text=");
  });
});

describe("Legado MD3 theme generator", () => {
  it("builds Sora, GR, Teal, Lemon, WH, Custom presets and AMOLED surface", () => {
    const soraLight = buildLegadoMd3Tokens("sora", "light");
    expect(soraLight["--md-primary"]).toBe("#2A6DF4");
    expect(soraLight["--md-surface"]).toBe("#F5F6F8");
    expect(soraLight["--md-surface-container"]).toBe("#FFFFFF");

    const amoled = buildLegadoMd3Tokens("gr", "amoled");
    expect(amoled["--md-surface"]).toBe("#000000");
    expect(amoled["--md-surface-container"]).toBe("#0B0D0C");

    const custom = buildLegadoMd3Tokens("custom", "light", "#1B6E4A");
    expect(custom["--md-primary"]).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });
});

describe("platform channel guard (Website Admin vs Android Teacher App)", () => {
  it("distinguishes Capacitor Android app User-Agent from standard web browsers", () => {
    expect(
      isAndroidAppUserAgent(
        "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 JejakHadirApp/1.0"
      )
    ).toBe(true);
    expect(isAndroidAppUserAgent("JejakHadirApp/2.0 (Android Native)")).toBe(true);
    expect(
      isAndroidAppUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36"
      )
    ).toBe(false);
    expect(classifyClientChannel("JejakHadirApp/1.0")).toBe("ANDROID_APP");
    expect(classifyClientChannel("")).toBe("WEB");
  });

  it("identifies teacher-only and admin-only routes accurately", () => {
    expect(isTeacherOnlyPath("/dashboard")).toBe(true);
    expect(isTeacherOnlyPath("/api/attendance/scan")).toBe(true);
    expect(isTeacherOnlyPath("/admin")).toBe(false);

    expect(isAdminOnlyPath("/admin")).toBe(true);
    expect(isAdminOnlyPath("/admin/master")).toBe(true);
    expect(isAdminOnlyPath("/api/admin/overview")).toBe(true);
    expect(isAdminOnlyPath("/dashboard")).toBe(false);
  });
});

describe("Excel 3-sheet export", () => {
  it("creates 3 worksheets with COUNTIF formulas and manual absence notes", async () => {
    const students: StudentRecord[] = [
      {
        id: "stu-1",
        teacher_id: "t-1",
        class_id: "c-1",
        school_class_id: "sc-1",
        grade_level: 1,
        nis: "20260101",
        full_name: "Aisyah Putri",
        barcode_value: "STD:20260101",
        barcode_format: "QR_CODE",
        parent_name: "Ibu Aisyah",
        parent_wa_number: "6281234567890",
        is_active: true,
        created_at: "2026-12-01T00:00:00Z",
      },
    ];

    const logs = [
      {
        id: "log-1",
        teacher_id: "t-1",
        session_id: "ses-1",
        student_id: "stu-1",
        status: "S" as const,
        recorded_at: "2026-12-16T00:10:00Z",
        input_method: "MANUAL" as const,
        note: "Demam izin orang tua",
        wa_status: "PENDING" as const,
        session_date: "2026-12-16",
      },
    ];

    const buffer = await buildAttendanceWorkbookBuffer({
      teacher: {
        name: "Siti Rahma, S.Pd",
        email: "siti.rahma@sdn1.sch.id",
        school_name: "SDN 01 Harapan Bangsa",
        role_type: "HOMEROOM",
      },
      teacherClass: {
        class_name: "Kelas 1A",
        grade_level: 1,
        subject_name: null,
        context_type: "HOMEROOM",
      },
      month: 12,
      year: 2026,
      students,
      logs,
    });

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);

    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Rekap Bulanan",
      "Log Harian & Keterangan",
      "Data Siswa & Barcode",
    ]);

    const s1 = wb.getWorksheet("Rekap Bulanan")!;
    // Day 16 column is col 3 + 16 = 19 (S), row 7
    expect(s1.getRow(7).getCell(19).value).toBe("S");
    // COUNTIF formula column for H is 4 + 31 = 35
    const formulaCell = s1.getRow(7).getCell(35).value as { formula?: string };
    expect(formulaCell.formula).toContain("COUNTIF(");

    const s2 = wb.getWorksheet("Log Harian & Keterangan")!;
    expect(s2.getRow(6).getCell(8).value).toBe("Demam izin orang tua");

    const s3 = wb.getWorksheet("Data Siswa & Barcode")!;
    expect(s3.getRow(6).getCell(5).value).toBe("STD:20260101");
  });

  it("creates 3-sheet school-wide workbook for Admin Portal", async () => {
    const buffer = await buildSchoolWorkbookBuffer({
      schoolName: "SDN 01 Harapan Bangsa",
      adminName: "Admin Sekolah",
      dateStr: "2026-12-16",
      teacherRows: [
        {
          name: "Siti Rahma, S.Pd",
          username: "siti.rahma",
          roleLabel: "Wali Kelas",
          classesLabel: "Kelas 1A",
          totalStudents: 1,
          hadir: 1,
          sakit: 0,
          izin: 0,
          alpa: 0,
          unrecorded: 0,
        },
      ],
      classStudents: [
        {
          className: "1A",
          gradeLevel: 1,
          teachersLabel: "Siti Rahma, S.Pd (Wali Kelas)",
          nis: "20260101",
          studentName: "Aisyah Putri",
          barcodeValue: "STD:20260101",
          parentName: "Ibu Aisyah",
          parentWa: "6281234567890",
        },
      ],
      detailLogs: [
        {
          date: "2026-12-16",
          timeWib: "06:55 WIB",
          teacherName: "Siti Rahma, S.Pd",
          className: "Kelas 1A",
          nis: "20260101",
          studentName: "Aisyah Putri",
          statusLabel: "Hadir",
          methodLabel: "Scan Barcode",
          note: "-",
        },
      ],
    });

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);

    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Ringkasan Semua Guru",
      "Semua Kelas & Siswa",
      "Log Scan Sekolah",
    ]);
    expect(wb.getWorksheet("Semua Kelas & Siswa")!.getRow(6).getCell(5).value).toBe(
      "Aisyah Putri"
    );
  });
});

describe("PDF export and traffic date helpers", () => {
  it("builds trailing 7/14/30 date keys chronologically", () => {
    const keys7 = buildTrailingDateKeys("2026-12-16", 7);
    expect(keys7).toHaveLength(7);
    expect(keys7[0]).toBe("2026-12-10");
    expect(keys7[6]).toBe("2026-12-16");

    expect(buildTrailingDateKeys("2026-12-16", 30)).toHaveLength(30);
    expect(buildTrailingDateKeys("2026-12-16", 99)).toHaveLength(14);
  });

  it("generates valid PDF buffers for teacher detail and school summary", () => {
    const students: StudentRecord[] = [
      {
        id: "stu-1",
        teacher_id: null,
        class_id: null,
        school_class_id: "sc-1",
        grade_level: 1,
        nis: "20260101",
        full_name: "Aisyah Putri",
        barcode_value: "STD:20260101",
        barcode_format: "QR_CODE",
        parent_name: "Ibu Aisyah",
        parent_wa_number: "6281234567890",
        is_active: true,
        created_at: "2026-12-01T00:00:00Z",
      },
    ];

    const teacherPdf = buildTeacherAttendancePdfBuffer({
      teacher: {
        name: "Siti Rahma, S.Pd",
        email: "siti.rahma@sdn1.sch.id",
        email_prefix: "siti.rahma",
        school_name: "SDN 01 Harapan Bangsa",
        role_type: "HOMEROOM",
      },
      teacherClass: {
        class_name: "1A",
        grade_level: 1,
        subject_name: null,
        context_type: "HOMEROOM",
      },
      month: 12,
      year: 2026,
      students,
      logs: [
        {
          id: "log-1",
          teacher_id: "t-1",
          session_id: "ses-1",
          student_id: "stu-1",
          status: "H",
          recorded_at: "2026-12-16T00:05:00Z",
          input_method: "BARCODE_SCAN",
          note: null,
          wa_status: "SKIPPED",
          session_date: "2026-12-16",
        },
      ],
    });
    expect(teacherPdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");

    const schoolPdf = buildSchoolSummaryPdfBuffer({
      schoolName: "SDN 01 Harapan Bangsa",
      adminName: "Admin Sekolah",
      dateStr: "2026-12-16",
      teacherRows: [
        {
          name: "Siti Rahma, S.Pd",
          username: "siti.rahma",
          roleLabel: "Wali Kelas",
          classesLabel: "1A",
          totalStudents: 1,
          hadir: 1,
          sakit: 0,
          izin: 0,
          alpa: 0,
          unrecorded: 0,
        },
      ],
      classRows: [
        {
          className: "1A",
          gradeLevel: 1,
          teachersLabel: "Siti Rahma, S.Pd",
          studentCount: 1,
        },
      ],
      detailLogs: [
        {
          date: "2026-12-16",
          timeWib: "07:05 WIB",
          teacherName: "Siti Rahma, S.Pd",
          className: "1A",
          nis: "20260101",
          studentName: "Aisyah Putri",
          statusLabel: "Hadir",
          methodLabel: "Scan Barcode",
          note: "-",
        },
      ],
    });
    expect(schoolPdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });
});

describe("Admin student lifecycle helpers (edit, transfer, exit, historical tags)", () => {
  it("builds normalized insert and transfer/deactivation update payloads", () => {
    const insertResult = buildAdminStudentInsertPayload(
      {
        nis: "20260401",
        full_name: "  Budi Santoso  ",
        parent_wa_number: "0812-0000-1111",
        barcode_format: "CODE_128",
      },
      { id: "sc-4a", grade_level: 4 }
    );

    expect(insertResult.ok).toBe(true);
    if (insertResult.ok) {
      expect(insertResult.payload.school_class_id).toBe("sc-4a");
      expect(insertResult.payload.grade_level).toBe(4);
      expect(insertResult.payload.barcode_value).toBe("STD:20260401");
      expect(insertResult.payload.parent_wa_number).toBe("6281200001111");
      expect(insertResult.payload.is_active).toBe(true);
    }

    const transferPatch = buildAdminStudentUpdatePatch(
      { target_school_class_id: "sc-4b" },
      { id: "sc-4b", grade_level: 4 }
    );
    expect(transferPatch.ok).toBe(true);
    if (transferPatch.ok) {
      expect(transferPatch.patch).toEqual({
        school_class_id: "sc-4b",
        grade_level: 4,
        class_id: null,
      });
    }

    const exitPatch = buildAdminStudentUpdatePatch({ is_active: false });
    expect(exitPatch.ok).toBe(true);
    if (exitPatch.ok) {
      expect(exitPatch.patch).toEqual({ is_active: false });
    }

    expect(
      formatStudentConstraintError("duplicate uq_students_barcode_value", "1001")
    ).toContain("STD:1001");
  });

  it("tags exited and transferred students for historical attendance logs", () => {
    const baseStudent: StudentRecord = {
      id: "s-1",
      teacher_id: null,
      class_id: null,
      school_class_id: "sc-4a",
      grade_level: 4,
      nis: "1001",
      full_name: "Budi",
      barcode_value: "STD:1001",
      barcode_format: "QR_CODE",
      parent_name: null,
      parent_wa_number: null,
      is_active: true,
      created_at: "2026-12-01T00:00:00Z",
    };

    expect(getStudentMutationTag(baseStudent, ["sc-4a"])).toBeNull();
    expect(
      getStudentMutationTag({ ...baseStudent, is_active: false }, ["sc-4a"])
    ).toBe("Keluar");
    expect(
      getStudentMutationTag(
        { ...baseStudent, school_class_id: "sc-4b" },
        ["sc-4a"]
      )
    ).toBe("Pindah Kelas");

    const historical = toHistoricalStudents(
      [
        { ...baseStudent, id: "s-2", full_name: "Zaki", school_class_id: "sc-4b" },
        { ...baseStudent, id: "s-3", full_name: "Ani", is_active: false },
      ],
      ["sc-4a"]
    );
    expect(historical.map((h) => [h.full_name, h.mutation_tag])).toEqual([
      ["Ani", "Keluar"],
      ["Zaki", "Pindah Kelas"],
    ]);
  });
});

describe("Teacher self-registration validation and security checks", () => {
  it("validates school registration code fail-closed", () => {
    const missingConfig = verifyRegistrationCode("ABC123", undefined);
    expect(missingConfig.ok).toBe(false);
    if (!missingConfig.ok) expect(missingConfig.status).toBe(503);

    const wrongCode = verifyRegistrationCode("SALAH", "KODE-SDN1");
    expect(wrongCode.ok).toBe(false);
    if (!wrongCode.ok) expect(wrongCode.status).toBe(403);

    expect(verifyRegistrationCode(" KODE-SDN1 ", "KODE-SDN1").ok).toBe(true);
  });

  it("validates homeroom, subject, and both manual class assignments with >=12 char free-form username", () => {
    const shortUsername = validateTeacherRegistrationInput({
      name: "Budi Santoso",
      email: "budi@sekolah.sch.id",
      username: "guru.budi", // < 12 chars
      password: "Password123",
      roleCategory: "HOMEROOM",
      homeroomClass: { className: "4a" },
    });
    expect(shortUsername.ok).toBe(false);

    const atUsername = validateTeacherRegistrationInput({
      name: "Budi Santoso",
      email: "budi@sekolah.sch.id",
      username: "pak budi @ 4a",
      password: "Password123",
      roleCategory: "HOMEROOM",
      homeroomClass: { className: "4a" },
    });
    expect(atUsername.ok).toBe(false);

    const homeroom = validateTeacherRegistrationInput({
      name: "Budi Santoso",
      email: "Budi@Sekolah.sch.id",
      username: "Pak  Budi SDN1",
      password: "Password123",
      roleCategory: "HOMEROOM",
      homeroomClass: { className: "4a" },
    });
    expect(homeroom.ok).toBe(true);
    if (homeroom.ok) {
      expect(homeroom.data.email).toBe("budi@sekolah.sch.id");
      expect(homeroom.data.username).toBe("pak budi sdn1");
      expect(homeroom.data.homeroomClassName).toBe("Kelas 4A");
      expect(homeroom.data.homeroomGrade).toBe(4);
      expect(homeroom.data.assignments).toHaveLength(1);
    }

    const both = validateTeacherRegistrationInput({
      name: "Ani",
      email: "ani@sekolah.sch.id",
      username: "Ibu Ani Guru",
      password: "Password123",
      roleCategory: "BOTH",
      homeroomClass: { className: "5B", gradeLevel: 5 },
      subjectClasses: [
        { className: "4a", subjectName: "PJOK" },
        { className: "4A", subjectName: "pjok" }, // duplicate should dedupe
        { className: "5b", subjectName: "PJOK" },
      ],
    });
    expect(both.ok).toBe(true);
    if (both.ok) {
      expect(both.data.assignments).toHaveLength(3);
    }

    const missingSubject = validateTeacherRegistrationInput({
      name: "Dina",
      email: "dina@sekolah.sch.id",
      username: "Ibu Dina Guru",
      password: "Password123",
      roleCategory: "SUBJECT",
      subjectClasses: [{ className: "3A", subjectName: "" }],
    });
    expect(missingSubject.ok).toBe(false);
  });
});
