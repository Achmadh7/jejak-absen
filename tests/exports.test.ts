import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { validateDateRange } from "@/lib/admin-reports";
import {
  buildAttendanceWorkbookBuffer,
  buildFullTeacherRecapWorkbookBuffer,
  buildSchoolWorkbookBuffer,
  type BuildFullTeacherRecapInput,
} from "@/lib/excel-export";
import {
  buildFullTeacherRecapPdfBuffer,
  buildSchoolSummaryPdfBuffer,
  buildTeacherAttendancePdfBuffer,
} from "@/lib/pdf-export";

const baseStudent = {
  id: "stu-1",
  teacher_id: "t-1",
  class_id: "tc-1",
  school_class_id: "sc-1",
  grade_level: 4,
  nis: "4001",
  full_name: "Ani Wijaya",
  barcode_value: "SD-4001",
  barcode_format: "QR_CODE" as const,
  parent_name: "Ibu Ani",
  parent_wa_number: "6281234567890",
  is_active: true,
  created_at: "2026-01-01T00:00:00.000Z",
};

const baseLog = {
  id: "log-1",
  teacher_id: "t-1",
  session_id: "ses-1",
  student_id: "stu-1",
  status: "H" as const,
  recorded_at: "2026-12-03T00:15:00.000Z",
  input_method: "BARCODE_SCAN" as const,
  note: null,
  session_date: "2026-12-03",
};

async function loadWorkbook(buf: Buffer) {
  const wb = new ExcelJS.Workbook();
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  await wb.xlsx.load(ab as ArrayBuffer);
  return wb;
}

describe("excel exports", () => {
  it("builds school workbook with brand red headers, titles, and TOTAL SUM row", async () => {
    const buf = await buildSchoolWorkbookBuffer({
      schoolName: "SDN 01 Contoh",
      adminName: "Admin Uji",
      dateStr: "2026-12-25",
      teacherRows: [
        {
          name: "Pak Budi",
          username: "budi",
          roleLabel: "Wali Kelas",
          classesLabel: "4A",
          totalStudents: 20,
          hadir: 18,
          sakit: 1,
          izin: 0,
          alpa: 1,
          unrecorded: 0,
        },
      ],
      classStudents: [],
      detailLogs: [],
    });

    const wb = await loadWorkbook(buf);
    const s1 = wb.getWorksheet("Ringkasan Semua Guru");
    expect(s1).toBeDefined();
    expect(String(s1?.getCell("A1").value)).toContain("SDN 01 Contoh");
    expect(String(s1?.getCell("A2").value)).toContain("2026-12-25");
    expect((s1?.getCell("A5").fill as ExcelJS.FillPattern).fgColor?.argb).toBe(
      "FFA51B14"
    );
    expect(s1?.getCell("A7").value).toBe("TOTAL");
    expect(s1?.getCell("E7").formula).toBe("SUM(E6:E6)");
    expect(String(wb.getWorksheet("Log Scan Sekolah")?.getCell("A6").value)).toContain(
      "Belum ada log scan"
    );
  });

  it("handles empty school workbook cleanly without invalid SUM range", async () => {
    const buf = await buildSchoolWorkbookBuffer({
      schoolName: "SDN Kosong",
      adminName: "Admin Uji",
      dateStr: "2026-12-25",
      teacherRows: [],
      classStudents: [],
      detailLogs: [],
    });

    const wb = await loadWorkbook(buf);
    expect(
      String(wb.getWorksheet("Ringkasan Semua Guru")?.getCell("A6").value)
    ).toContain("Belum ada guru terdaftar");
  });

  it("builds teacher workbook with red header and COUNTIF formula", async () => {
    const buf = await buildAttendanceWorkbookBuffer({
      teacher: {
        name: "Pak Budi",
        email: "budi@jejakabsen.local",
        school_name: "SDN 01 Contoh",
        role_type: "BOTH",
      },
      teacherClass: {
        class_name: "4A",
        grade_level: 4,
        subject_name: null,
        context_type: "HOMEROOM",
      },
      month: 12,
      year: 2026,
      students: [baseStudent],
      logs: [baseLog],
    });

    const wb = await loadWorkbook(buf);
    const s1 = wb.getWorksheet("Rekap Bulanan");
    const s2 = wb.getWorksheet("Log Harian & Keterangan");
    expect((s1?.getCell("A5").fill as ExcelJS.FillPattern).fgColor?.argb).toBe(
      "FFA51B14"
    );
    expect((s1?.getCell("A6").fill as ExcelJS.FillPattern).fgColor?.argb).toBe(
      "FFFDECEA"
    );
    expect(s1?.getCell("AI7").formula).toContain("COUNTIF");
    expect(s1?.getCell("A8").value).toBe("TOTAL KEHADIRAN");
    expect(s1?.getCell("AI8").formula).toBe("SUM(AI7:AI7)");
    expect(s1?.pageSetup.printTitlesRow).toBe("1:6");
    expect(s1?.autoFilter).toBe("A6:AM6");
    expect(s1?.getImages().length).toBeGreaterThanOrEqual(1);
    expect(String(s2?.getCell("A1").value)).toContain("SDN 01 Contoh");
    expect((s2?.getCell("F6").fill as ExcelJS.FillPattern).fgColor?.argb).toBe(
      "FFDCFCE7"
    );
  });
});

describe("pdf exports", () => {
  it("generates school PDF with empty states, footer, and principal signatures only", () => {
    const buf = buildSchoolSummaryPdfBuffer({
      schoolName: "SDN 01 Contoh",
      adminName: "Admin Uji",
      dateStr: "2026-12-25",
      teacherRows: [],
      classRows: [],
      detailLogs: [],
    });

    const text = buf.toString("latin1");
    expect(text.startsWith("%PDF-")).toBe(true);
    expect(text).toContain("Kepala Sekolah");
    expect(text).toContain("Wakil Kepala Sekolah");
    expect(text).toContain("Belum ada guru terdaftar");
    expect(text).toContain("Belum ada kelas terdaftar");
    expect(text).toContain("Halaman 1 dari");
  });

  it("generates teacher PDF with Indonesian role label, matrix, and principal signatures", () => {
    const buf = buildTeacherAttendancePdfBuffer({
      teacher: {
        name: "Pak Budi",
        email: "budi@jejakabsen.local",
        school_name: "SDN 01 Contoh",
        role_type: "BOTH",
        email_prefix: "budi",
      },
      teacherClass: {
        class_name: "4A",
        grade_level: 4,
        subject_name: null,
        context_type: "HOMEROOM",
      },
      month: 12,
      year: 2026,
      students: [baseStudent],
      logs: [baseLog],
    });

    const text = buf.toString("latin1");
    expect(text.startsWith("%PDF-")).toBe(true);
    expect(text).toContain("Wali Kelas & Bidang");
    expect(text).toContain("Matriks Kehadiran Harian");
    expect(text).toContain("Kepala Sekolah");
    expect(text).toContain("Wakil Kepala Sekolah");
    expect(text).toContain("Halaman 1 dari");
  });
});

const baseFullRecapInput: BuildFullTeacherRecapInput = {
  mode: "ALL_TEACHERS",
  schoolName: "SDN 01 Contoh",
  adminName: "Admin Uji",
  startDate: "2026-12-01",
  endDate: "2026-12-30",
  dayCount: 30,
  teacherSummaries: [
    {
      name: "Pak Budi",
      username: "budi",
      roleLabel: "Wali Kelas & Bidang",
      classCount: 2,
      classesLabel: "Wali: Kelas 4A | Bidang PJOK: Kelas 5A",
      activeDays: 12,
      totalLogs: 40,
      hadir: 36,
      sakit: 2,
      izin: 1,
      alpa: 1,
      scanCount: 35,
      manualCount: 5,
      presentRate: 90,
    },
  ],
  classRows: [
    {
      teacherName: "Pak Budi",
      roleLabel: "Wali Kelas & Bidang",
      contextLabel: "Wali Kelas",
      classLabel: "Wali: Kelas 4A",
      activeStudentCount: 20,
      activeDays: 12,
      totalLogs: 25,
      hadir: 23,
      sakit: 1,
      izin: 1,
      alpa: 0,
      scanCount: 22,
      manualCount: 3,
      presentRate: 92,
    },
  ],
  studentRows: [
    {
      teacherName: "Pak Budi",
      contextLabel: "Wali Kelas",
      classLabel: "Wali: Kelas 4A",
      nis: "4001",
      studentName: "Ani Wijaya",
      hadir: 10,
      sakit: 1,
      izin: 0,
      alpa: 0,
      totalLogs: 11,
      presentRate: 91,
    },
  ],
  detailLogs: [
    {
      date: "2026-12-30",
      timeWib: "07:10 WIB",
      teacherName: "Pak Budi",
      roleLabel: "Wali Kelas & Bidang",
      classLabel: "Wali: Kelas 4A",
      nis: "4001",
      studentName: "Ani Wijaya",
      statusLabel: "Hadir",
      methodLabel: "Scan Barcode",
      note: "-",
    },
  ],
};

describe("full teacher recap date range & exports", () => {
  it("validates ISO date ranges cleanly including 366-day max", () => {
    expect(validateDateRange("2026-12-01", "2026-12-30")).toEqual({
      ok: true,
      startDate: "2026-12-01",
      endDate: "2026-12-30",
      dayCount: 30,
    });
    expect(validateDateRange("2026-01-01", "2026-12-31").ok).toBe(true);
    expect(validateDateRange("2025-12-31", "2026-12-31").ok).toBe(true);
    expect(validateDateRange("2025-12-30", "2026-12-31").ok).toBe(false);
    expect(validateDateRange("2026-12-30", "2026-12-01").ok).toBe(false);
    expect(validateDateRange("2026-02-30", "2026-03-01").ok).toBe(false);
  });

  it("builds full teacher recap Excel workbook with all 4 sheets and formulas", async () => {
    const buf = await buildFullTeacherRecapWorkbookBuffer(baseFullRecapInput);
    const wb = await loadWorkbook(buf);

    const s1 = wb.getWorksheet("Ringkasan Guru");
    const s2 = wb.getWorksheet("Rekap per Kelas & Guru");
    const s3 = wb.getWorksheet("Rekap per Siswa");
    const s4 = wb.getWorksheet("Log Detail Absensi");

    expect(s1).toBeDefined();
    expect(s2).toBeDefined();
    expect(s3).toBeDefined();
    expect(s4).toBeDefined();

    expect(String(s1?.getCell("A1").value)).toContain("Full Rekap Semua Guru");
    expect((s1?.getCell("A5").fill as ExcelJS.FillPattern).fgColor?.argb).toBe(
      "FFA51B14"
    );
    expect(s1?.getCell("A7").value).toBe("TOTAL");
    expect(s1?.getCell("G7").formula).toBe("SUM(G6:G6)");
    expect(s2?.getCell("A7").value).toBe("TOTAL");
    expect(s3?.getCell("J6").formula).toBe("SUM(F6:I6)");
    expect(s3?.getCell("K6").formula).toBe("IF(J6=0,0,F6/J6)");
    expect(s3?.getCell("A7").value).toBe("TOTAL");
    expect(s3?.getCell("F7").formula).toBe("SUM(F6:F6)");
    expect(s4?.getCell("G6").value).toBe("Ani Wijaya");
    expect((s4?.getCell("H6").fill as ExcelJS.FillPattern).fgColor?.argb).toBe(
      "FFDCFCE7"
    );
    expect(s1?.headerFooter?.oddFooter).toContain("Halaman &P dari &N");
  });

  it("builds full teacher recap Excel workbook safely when empty", async () => {
    const buf = await buildFullTeacherRecapWorkbookBuffer({
      ...baseFullRecapInput,
      mode: "TEACHER_FULL",
      focusTeacherName: "Bu Sari",
      focusTeacherUsername: "sari",
      focusTeacherRole: "Wali Kelas",
      teacherSummaries: [],
      classRows: [],
      studentRows: [],
      detailLogs: [],
    });
    const wb = await loadWorkbook(buf);
    expect(String(wb.getWorksheet("Ringkasan Guru")?.getCell("A1").value)).toContain(
      "Full Rekap Guru: Bu Sari"
    );
    expect(String(wb.getWorksheet("Ringkasan Guru")?.getCell("A7").value)).toContain(
      "Belum ada guru terdaftar"
    );
  });

  it("builds full teacher recap PDFs for ALL_TEACHERS, TEACHER_FULL, and >1000 logs cap", () => {
    const allBuf = buildFullTeacherRecapPdfBuffer(baseFullRecapInput);
    const allText = allBuf.toString("latin1");
    expect(allText.startsWith("%PDF-")).toBe(true);
    expect(allText).toContain("FULL REKAP SEMUA GURU");
    expect(allText).toContain("Rekap per Kelas & Bidang");
    expect(allText).toContain("Kepala Sekolah");
    expect(allText).toContain("Halaman 1 dari");

    const singleLogs = Array.from({ length: 1005 }, (_, i) => ({
      ...baseFullRecapInput.detailLogs[0],
      studentName: `Siswa ${i + 1}`,
    }));
    const singleBuf = buildFullTeacherRecapPdfBuffer({
      ...baseFullRecapInput,
      mode: "TEACHER_FULL",
      focusTeacherName: "Pak Budi",
      focusTeacherUsername: "budi",
      focusTeacherRole: "Wali Kelas & Bidang",
      detailLogs: singleLogs,
    });
    const singleText = singleBuf.toString("latin1");
    expect(singleText.startsWith("%PDF-")).toBe(true);
    expect(singleText).toContain("FULL REKAP GURU \\(PAK BUDI\\)");
    expect(singleText).toContain("+5 log lainnya tersedia lengkap di file Excel");
  });
});
