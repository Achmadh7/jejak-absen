import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { STATUS_LABELS } from "@/lib/attendance-rules";
import type {
  AttendanceLog,
  StudentRecord,
  TeacherClass,
  TeacherProfile,
} from "@/lib/types";

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function formatTimeWib(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

export interface BuildTeacherPdfInput {
  teacher: Pick<
    TeacherProfile,
    "name" | "email" | "school_name" | "role_type" | "email_prefix"
  >;
  teacherClass: Pick<
    TeacherClass,
    "class_name" | "grade_level" | "subject_name" | "context_type"
  >;
  month: number;
  year: number;
  students: StudentRecord[];
  logs: Array<
    AttendanceLog & {
      session_date: string;
    }
  >;
}

export function buildTeacherAttendancePdfBuffer(
  input: BuildTeacherPdfInput
): Buffer {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const monthName = MONTH_NAMES_ID[input.month - 1] ?? `Bulan-${input.month}`;
  const classTitle = input.teacherClass.subject_name
    ? `${input.teacherClass.class_name} (${input.teacherClass.subject_name})`
    : input.teacherClass.class_name;

  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(`JEJAK HADIR - ${input.teacher.school_name.toUpperCase()}`, 14, 16);

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Laporan Detail Kehadiran Siswa | Periode: ${monthName} ${input.year}`,
    14,
    22
  );
  doc.text(
    `Guru: ${input.teacher.name} (@${input.teacher.email_prefix}) | Peran: ${input.teacher.role_type}`,
    14,
    27
  );
  doc.text(`Kelas / Sesi: ${classTitle}`, 14, 32);

  const sortedStudents = [...input.students].sort((a, b) =>
    a.full_name.localeCompare(b.full_name, "id")
  );

  const countsByStudent = new Map<
    string,
    { H: number; T: number; S: number; I: number; A: number }
  >();
  for (const log of input.logs) {
    const cur = countsByStudent.get(log.student_id) ?? {
      H: 0,
      T: 0,
      S: 0,
      I: 0,
      A: 0,
    };
    cur[log.status]++;
    countsByStudent.set(log.student_id, cur);
  }

  const recapRows = sortedStudents.map((stu, idx) => {
    const c = countsByStudent.get(stu.id) ?? {
      H: 0,
      T: 0,
      S: 0,
      I: 0,
      A: 0,
    };
    const total = c.H + c.T + c.S + c.I + c.A;
    const pct = total > 0 ? `${Math.round(((c.H + c.T) / total) * 100)}%` : "0%";
    return [
      String(idx + 1),
      stu.nis,
      stu.full_name,
      `Kls ${stu.grade_level}`,
      String(c.H),
      String(c.T),
      String(c.S),
      String(c.I),
      String(c.A),
      pct,
    ];
  });

  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("1. Rekap Kehadiran per Siswa", 14, 41);

  autoTable(doc, {
    startY: 44,
    head: [["No", "NIS", "Nama Siswa", "Tingkat", "H", "T", "S", "I", "A", "% Hadir"]],
    body:
      recapRows.length > 0
        ? recapRows
        : [["-", "-", "Belum ada siswa terdaftar", "-", "0", "0", "0", "0", "0", "0%"]],
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [13, 110, 110], textColor: 255 },
  });

  const lastY =
    (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 60;

  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("2. Log Detail Scan Barcode & Input Manual", 14, lastY + 10);

  const studentById = new Map(input.students.map((s) => [s.id, s]));
  const sortedLogs = [...input.logs].sort((a, b) =>
    b.recorded_at.localeCompare(a.recorded_at)
  );

  const logRows = sortedLogs.map((log) => {
    const stu = studentById.get(log.student_id);
    return [
      log.session_date,
      `${formatTimeWib(log.recorded_at)} WIB`,
      stu?.nis ?? "-",
      stu?.full_name ?? "Siswa",
      STATUS_LABELS[log.status],
      log.input_method === "BARCODE_SCAN" ? "Scan Barcode" : "Input Manual",
      log.note || "-",
    ];
  });

  autoTable(doc, {
    startY: lastY + 13,
    head: [["Tanggal", "Waktu", "NIS", "Nama Siswa", "Status", "Metode", "Keterangan"]],
    body:
      logRows.length > 0
        ? logRows
        : [["-", "-", "-", "Belum ada catatan kehadiran pada periode ini", "-", "-", "-"]],
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [13, 110, 110], textColor: 255 },
  });

  return Buffer.from(doc.output("arraybuffer"));
}

export interface BuildSchoolPdfInput {
  schoolName: string;
  adminName: string;
  dateStr: string;
  teacherRows: Array<{
    name: string;
    username: string;
    roleLabel: string;
    classesLabel: string;
    totalStudents: number;
    hadir: number;
    terlambat: number;
    sakit: number;
    izin: number;
    alpa: number;
    unrecorded: number;
  }>;
  classRows: Array<{
    className: string;
    gradeLevel: number;
    teachersLabel: string;
    studentCount: number;
  }>;
  detailLogs: Array<{
    date: string;
    timeWib: string;
    teacherName: string;
    className: string;
    nis: string;
    studentName: string;
    statusLabel: string;
    methodLabel: string;
    note: string;
  }>;
}

export function buildSchoolSummaryPdfBuffer(
  input: BuildSchoolPdfInput
): Buffer {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(
    `JEJAK HADIR - LAPORAN ADMIN SEKOLAH (${input.schoolName.toUpperCase()})`,
    14,
    15
  );

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Tanggal Pantau: ${input.dateStr} | Dicetak oleh Admin: ${input.adminName}`,
    14,
    21
  );

  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("1. Rekap Aktivitas Semua Guru (Wali Kelas & Guru Bidang)", 14, 29);

  autoTable(doc, {
    startY: 32,
    head: [
      [
        "Nama Guru",
        "Username",
        "Peran",
        "Kelas / Bidang",
        "Siswa",
        "H",
        "T",
        "S",
        "I",
        "A",
        "Belum",
      ],
    ],
    body: input.teacherRows.map((t) => [
      t.name,
      `@${t.username}`,
      t.roleLabel,
      t.classesLabel || "-",
      String(t.totalStudents),
      String(t.hadir),
      String(t.terlambat),
      String(t.sakit),
      String(t.izin),
      String(t.alpa),
      String(t.unrecorded),
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [13, 110, 110], textColor: 255 },
  });

  const afterTeachersY =
    (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 55;

  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("2. Daftar Semua Kelas & Pengampu", 14, afterTeachersY + 9);

  autoTable(doc, {
    startY: afterTeachersY + 12,
    head: [["Kelas", "Tingkat", "Jumlah Siswa", "Wali Kelas & Guru Bidang"]],
    body: input.classRows.map((c) => [
      c.className,
      `Kelas ${c.gradeLevel}`,
      String(c.studentCount),
      c.teachersLabel || "-",
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [13, 110, 110], textColor: 255 },
  });

  const afterClassesY =
    (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 90;

  doc.addPage();
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text(
    `3. Log Detail Kehadiran Hasil Scan Barcode & Manual (${input.dateStr})`,
    14,
    16
  );

  autoTable(doc, {
    startY: 20,
    head: [
      [
        "Tanggal",
        "Jam",
        "Guru Pencatat",
        "Kelas",
        "NIS",
        "Nama Siswa",
        "Status",
        "Metode",
        "Keterangan",
      ],
    ],
    body:
      input.detailLogs.length > 0
        ? input.detailLogs.map((l) => [
            l.date,
            l.timeWib,
            l.teacherName,
            l.className,
            l.nis,
            l.studentName,
            l.statusLabel,
            l.methodLabel,
            l.note || "-",
          ])
        : [["-", "-", "-", "-", "-", "Belum ada scan pada tanggal ini", "-", "-", "-"]],
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [13, 110, 110], textColor: 255 },
  });

  void afterClassesY;
  return Buffer.from(doc.output("arraybuffer"));
}
