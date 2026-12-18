"use client";

import {
  BarChart3,
  BookOpen,
  Calendar,
  Database,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  KeyRound,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useEffect, useMemo, useState } from "react";
import { AdminMobileBottomNav } from "@/components/AdminMobileBottomNav";
import { AttendanceTrafficChart } from "@/components/AttendanceTrafficChart";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import {
  formatTeacherClassLabel,
  getDateStringInTimeZone,
  STATUS_LABELS,
} from "@/lib/attendance-rules";
import type {
  AdminProfile,
  AttendanceLog,
  AttendanceStatus,
  ClassAttendanceSummary,
  SchoolClassOverviewItem,
  StudentRecord,
  TeacherClass,
  TeacherProfile,
  TeacherRole,
  TrafficPoint,
} from "@/lib/types";

type AdminSectionTab = "overview" | "teachers" | "classes";

interface AdminTeacherOverviewItem {
  teacher: TeacherProfile;
  classes: Array<{
    teacherClass: TeacherClass;
    summary: ClassAttendanceSummary;
  }>;
  totals: {
    totalStudents: number;
    recordedCount: number;
    hadirCount: number;
    terlambatCount: number;
    sakitCount: number;
    izinCount: number;
    alpaCount: number;
    unrecordedCount: number;
  };
}

interface OverviewPayload {
  admin: AdminProfile;
  date: string;
  schoolTotals: {
    totalTeachers: number;
    totalClasses: number;
    totalAssignments: number;
    totalUniqueStudents: number;
    totalLogsToday: number;
    totalScansToday: number;
    totalManualToday: number;
  };
  teachers: AdminTeacherOverviewItem[];
  schoolClassesOverview: SchoolClassOverviewItem[];
  trafficSeries: TrafficPoint[];
}

interface TeacherAttendanceDetail {
  date: string;
  teacher: TeacherProfile;
  teacherClass: TeacherClass;
  summary: ClassAttendanceSummary;
  entries: Array<{
    student: StudentRecord;
    log: AttendanceLog | null;
  }>;
}

const ROLE_LABEL: Record<TeacherRole, string> = {
  HOMEROOM: "Wali Kelas",
  SUBJECT: "Guru Bidang",
  BOTH: "Wali Kelas & Bidang",
};

const STATUS_BADGE: Record<AttendanceStatus, string> = {
  H: "bg-emerald-100 text-emerald-900 border-emerald-300",
  T: "bg-emerald-100 text-emerald-900 border-emerald-300",
  S: "bg-sky-100 text-sky-900 border-sky-300",
  I: "bg-teal-100 text-teal-900 border-teal-300",
  A: "bg-rose-100 text-rose-900 border-rose-300",
};

function AdminDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get("tab");
  const initialTab: AdminSectionTab =
    initialTabParam === "teachers" || initialTabParam === "classes"
      ? initialTabParam
      : "overview";

  const [activeTab, setActiveTab] = useState<AdminSectionTab>(initialTab);
  const [dateStr, setDateStr] = useState(() =>
    getDateStringInTimeZone(new Date())
  );
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(14);
  const [refreshTick, setRefreshTick] = useState(0);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [overview, setOverview] = useState<OverviewPayload | null>(null);

  const [roleFilter, setRoleFilter] = useState<"ALL" | "HOMEROOM" | "SUBJECT">(
    "ALL"
  );
  const [teacherQuery, setTeacherQuery] = useState("");
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");

  const [selectedSchoolClassId, setSelectedSchoolClassId] = useState("");
  const [classRosterQuery, setClassRosterQuery] = useState("");

  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<TeacherAttendanceDetail | null>(null);
  const [pwOpen, setPwOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(
      `/api/admin/overview?date=${encodeURIComponent(dateStr)}&range=${rangeDays}`,
      { cache: "no-store" }
    )
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        if (res.status === 403) {
          router.replace("/dashboard");
          return;
        }
        const json = (await res.json()) as OverviewPayload & { error?: string };
        if (!active) return;
        if (!res.ok) {
          setErrorMsg(json.error ?? "Gagal memuat dashboard admin.");
          return;
        }

        setErrorMsg(null);
        setOverview(json);

        if (json.teachers.length > 0) {
          setSelectedTeacherId((prev) => {
            const exists = json.teachers.find((t) => t.teacher.id === prev);
            const target = exists ?? json.teachers[0];
            setSelectedClassId((prevCls) => {
              const clsExists = target.classes.find(
                (c) => c.teacherClass.id === prevCls
              );
              if (clsExists) return clsExists.teacherClass.id;
              return target.classes[0]?.teacherClass.id ?? "";
            });
            return target.teacher.id;
          });
        }

        if (json.schoolClassesOverview.length > 0) {
          setSelectedSchoolClassId((prev) => {
            const exists = json.schoolClassesOverview.find(
              (c) => c.schoolClass.id === prev
            );
            return exists
              ? exists.schoolClass.id
              : json.schoolClassesOverview[0].schoolClass.id;
          });
        }
      })
      .catch(() => {
        if (active) {
          setErrorMsg("Koneksi terputus saat memuat dashboard admin.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dateStr, rangeDays, refreshTick, router]);

  useEffect(() => {
    if (!selectedTeacherId || !selectedClassId) return;
    let active = true;
    fetch(
      `/api/admin/teacher-attendance?teacherId=${encodeURIComponent(selectedTeacherId)}&classId=${encodeURIComponent(selectedClassId)}&date=${encodeURIComponent(dateStr)}`,
      { cache: "no-store" }
    )
      .then(async (res) => {
        const json = (await res.json()) as TeacherAttendanceDetail & {
          error?: string;
        };
        if (!active) return;
        if (res.ok) {
          setDetail(json);
        }
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedTeacherId, selectedClassId, dateStr, refreshTick]);

  const filteredTeachers = useMemo(() => {
    if (!overview) return [];
    const q = teacherQuery.trim().toLowerCase();
    return overview.teachers.filter((item) => {
      if (roleFilter === "HOMEROOM") {
        const hasHomeroom =
          item.teacher.role_type === "HOMEROOM" ||
          item.classes.some((c) => c.teacherClass.context_type === "HOMEROOM");
        if (!hasHomeroom) return false;
      } else if (roleFilter === "SUBJECT") {
        const hasSubject =
          item.teacher.role_type === "SUBJECT" ||
          item.classes.some((c) => c.teacherClass.context_type === "SUBJECT");
        if (!hasSubject) return false;
      }
      if (!q) return true;
      const inName = item.teacher.name.toLowerCase().includes(q);
      const inPrefix = item.teacher.email_prefix.toLowerCase().includes(q);
      const inClasses = item.classes.some((c) =>
        formatTeacherClassLabel(c.teacherClass).toLowerCase().includes(q)
      );
      return inName || inPrefix || inClasses;
    });
  }, [overview, roleFilter, teacherQuery]);

  const selectedTeacherItem = useMemo(() => {
    if (!overview || !selectedTeacherId) return null;
    return (
      overview.teachers.find((t) => t.teacher.id === selectedTeacherId) ?? null
    );
  }, [overview, selectedTeacherId]);

  const filteredSchoolClasses = useMemo(() => {
    if (!overview) return [];
    const q = classRosterQuery.trim().toLowerCase();
    if (!q) return overview.schoolClassesOverview;
    return overview.schoolClassesOverview.filter((item) => {
      if (item.schoolClass.class_name.toLowerCase().includes(q)) return true;
      if (
        item.assignedTeachers.some((t) =>
          t.teacherName.toLowerCase().includes(q)
        )
      ) {
        return true;
      }
      return item.students.some(
        (s) =>
          s.full_name.toLowerCase().includes(q) ||
          s.nis.toLowerCase().includes(q)
      );
    });
  }, [overview, classRosterQuery]);

  const activeSchoolClass = useMemo(() => {
    if (!overview) return null;
    return (
      overview.schoolClassesOverview.find(
        (c) => c.schoolClass.id === selectedSchoolClassId
      ) ??
      filteredSchoolClasses[0] ??
      overview.schoolClassesOverview[0] ??
      null
    );
  }, [overview, selectedSchoolClassId, filteredSchoolClasses]);

  const filteredClassStudents = useMemo(() => {
    if (!activeSchoolClass) return [];
    const q = classRosterQuery.trim().toLowerCase();
    if (!q) return activeSchoolClass.students;
    if (activeSchoolClass.schoolClass.class_name.toLowerCase().includes(q)) {
      return activeSchoolClass.students;
    }
    return activeSchoolClass.students.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.barcode_value.toLowerCase().includes(q)
    );
  }, [activeSchoolClass, classRosterQuery]);

  const schoolAttendanceRate = useMemo(() => {
    if (!overview || overview.schoolTotals.totalUniqueStudents === 0) return 0;
    const activeDay = overview.trafficSeries.find((p) => p.date === dateStr);
    if (activeDay) return activeDay.presentRate;
    return 0;
  }, [overview, dateStr]);

  const activeYearNum = Number(dateStr.slice(0, 4));
  const activeMonthNum = Number(dateStr.slice(5, 7));

  function handleSelectTeacher(
    item: AdminTeacherOverviewItem,
    jumpToTeachersTab = false
  ) {
    setSelectedTeacherId(item.teacher.id);
    const defaultClassId = item.classes[0]?.teacherClass.id ?? "";
    setSelectedClassId(defaultClassId);
    setDetailLoading(true);
    if (jumpToTeachersTab) {
      setActiveTab("teachers");
    }
  }

  function handleSelectClassFromChart(schoolClassId: string) {
    setSelectedSchoolClassId(schoolClassId);
    setActiveTab("classes");
  }

  function handleRangeChange(days: 7 | 14 | 30) {
    setRangeDays(days);
    setLoading(true);
  }

  function handleDateChange(nextDate: string) {
    if (!nextDate) return;
    setDateStr(nextDate);
    setLoading(true);
    if (selectedTeacherId && selectedClassId) {
      setDetailLoading(true);
    }
  }

  function handleRefresh() {
    setLoading(true);
    if (selectedTeacherId && selectedClassId) {
      setDetailLoading(true);
    }
    setRefreshTick((t) => t + 1);
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  const schoolExcelUrl = `/api/admin/export/excel?scope=SCHOOL&date=${encodeURIComponent(dateStr)}`;
  const schoolPdfUrl = `/api/admin/export/pdf?scope=SCHOOL&date=${encodeURIComponent(dateStr)}`;

  const teacherExcelUrl =
    selectedTeacherId && selectedClassId
      ? `/api/admin/export/excel?scope=TEACHER&teacherId=${encodeURIComponent(selectedTeacherId)}&classId=${encodeURIComponent(selectedClassId)}&month=${activeMonthNum}&year=${activeYearNum}`
      : null;

  const teacherPdfUrl =
    selectedTeacherId && selectedClassId
      ? `/api/admin/export/pdf?scope=TEACHER&teacherId=${encodeURIComponent(selectedTeacherId)}&classId=${encodeURIComponent(selectedClassId)}&month=${activeMonthNum}&year=${activeYearNum}`
      : null;

  return (
    <div className="jh-admin min-h-screen overflow-x-hidden bg-[var(--md-surface)] pb-[calc(76px+env(safe-area-inset-bottom))] text-[var(--md-on-surface)] md:pb-0">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col md:flex-row">
        {/* Tablet & Laptop Left Sidebar / Mobile Top Brand Bar */}
        <aside className="border-b border-[#1C3A3F] bg-[#0C2328] text-[#DCE7E5] md:sticky md:top-0 md:flex md:h-screen md:w-[228px] md:shrink-0 md:flex-col md:justify-between md:border-b-0 md:border-r lg:w-[246px]">
          <div className="p-3.5 sm:p-4 md:p-5">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5 px-1">
                <div className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[9px] border border-white/15 bg-[#0D6E6E]/60 text-[#BFE6E1]">
                  <ShieldCheck className="h-[18px] w-[18px]" />
                </div>
                <div className="min-w-0">
                  <p className="jh-serif truncate text-[16px] leading-none text-white">
                    Jejak Hadir
                  </p>
                  <p className="mt-1 text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#7E9C99]">
                    Portal Admin
                  </p>
                </div>
              </div>

              {/* Quick actions visible in top bar on phone only (Master is in bottom nav) */}
              <div className="flex items-center gap-1.5 md:hidden">
                <button
                  type="button"
                  onClick={() => setPwOpen(true)}
                  aria-label="Ubah kata sandi Admin"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-[#DCE7E5] hover:bg-white/10"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>Sandi</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Keluar dari akun Admin"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-[#F2B8C0] hover:bg-white/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Keluar</span>
                </button>
              </div>
            </div>

            <div className="mt-3 rounded-[10px] border border-white/10 bg-white/[0.03] px-3 py-2 md:mt-4 md:py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 md:block">
                <div>
                  <span className="block text-[9px] font-bold uppercase tracking-[0.15em] text-[#7E9C99]">
                    Sekolah aktif
                  </span>
                  <strong className="mt-0.5 block truncate text-[12.5px] font-semibold text-white">
                    {overview?.admin.school_name ?? "SD Negeri Nusantara"}
                  </strong>
                </div>
                <small className="block truncate text-[11px] text-[#9BB2AF]">
                  {overview?.admin.full_name ?? "Admin Sekolah"} · Admin
                </small>
              </div>
            </div>

            {/* Primary Navigation (Tablet & Laptop sidebar; mobile uses bottom navbar) */}
            <p className="mt-5 hidden px-1 text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#6B8A87] md:block">
              Menu Utama
            </p>
            <nav
              className="mt-1.5 hidden gap-0.5 md:grid md:grid-cols-1"
              aria-label="Menu Dashboard Admin"
            >
              <button
                type="button"
                onClick={() => setActiveTab("overview")}
                className={`relative flex items-center justify-start gap-2.5 rounded-lg px-2.5 py-2.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-[#7FD1C8] ${
                  activeTab === "overview"
                    ? "bg-[#143A3E] text-white"
                    : "text-[#B4C8C6] hover:bg-white/5 hover:text-white"
                }`}
              >
                {activeTab === "overview" && (
                  <span className="absolute bottom-2 left-0 top-2 w-[2px] rounded-full bg-[#7FD1C8]" />
                )}
                <BarChart3 className="h-4 w-4 shrink-0" />
                <span className="truncate">Ringkasan</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("teachers")}
                className={`relative flex items-center justify-start gap-2.5 rounded-lg px-2.5 py-2.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-[#7FD1C8] ${
                  activeTab === "teachers"
                    ? "bg-[#143A3E] text-white"
                    : "text-[#B4C8C6] hover:bg-white/5 hover:text-white"
                }`}
              >
                {activeTab === "teachers" && (
                  <span className="absolute bottom-2 left-0 top-2 w-[2px] rounded-full bg-[#7FD1C8]" />
                )}
                <Users className="h-4 w-4 shrink-0" />
                <span className="truncate">Monitoring Guru</span>
                <span className="ml-auto rounded-full bg-white/10 px-1.5 text-[10px] font-semibold text-[#CFE0DE]">
                  {overview?.teachers.length ?? 0}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("classes")}
                className={`relative flex items-center justify-start gap-2.5 rounded-lg px-2.5 py-2.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-[#7FD1C8] ${
                  activeTab === "classes"
                    ? "bg-[#143A3E] text-white"
                    : "text-[#B4C8C6] hover:bg-white/5 hover:text-white"
                }`}
              >
                {activeTab === "classes" && (
                  <span className="absolute bottom-2 left-0 top-2 w-[2px] rounded-full bg-[#7FD1C8]" />
                )}
                <GraduationCap className="h-4 w-4 shrink-0" />
                <span className="truncate">Kelas &amp; Siswa</span>
                <span className="ml-auto rounded-full bg-white/10 px-1.5 text-[10px] font-semibold text-[#CFE0DE]">
                  {overview?.schoolClassesOverview.length ?? 0}
                </span>
              </button>
            </nav>

            {/* Quick School Exports (Tablet & Laptop sidebar) */}
            <div className="mt-5 hidden rounded-[10px] border border-white/10 bg-white/[0.03] p-3 md:block">
              <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-[#7E9C99]">
                Ekspor Laporan Sekolah
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#9BB2AF]">
                Rekap semua guru, seluruh kelas, dan log scan tanggal {dateStr}.
              </p>
              <div className="mt-2.5 space-y-2">
                <a
                  href={schoolExcelUrl}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0D6E6E] px-3 py-2 text-[11.5px] font-semibold text-white transition hover:bg-[#0A5353]"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Ekspor Excel Sekolah
                </a>
                <a
                  href={schoolPdfUrl}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[11.5px] font-semibold text-[#DCE7E5] transition hover:bg-white/10"
                >
                  <FileText className="h-3.5 w-3.5 text-[#8FE0D6]" />
                  Ekspor PDF Sekolah
                </a>
              </div>
            </div>
          </div>

          {/* Tablet & Laptop Bottom Sidebar Controls (Master Siswa, Password, Logout) */}
          <div className="hidden border-t border-white/10 p-4 md:block lg:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin/master"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[11px] font-semibold text-[#DCE7E5] hover:bg-white/10"
              >
                <Database className="h-3.5 w-3.5 text-[#8FE0D6]" />
                Master Siswa
              </Link>
              <button
                type="button"
                onClick={() => setPwOpen(true)}
                title="Ubah kata sandi Admin"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[11px] font-semibold text-[#DCE7E5] hover:bg-white/10"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Sandi
              </button>
              <button
                type="button"
                onClick={handleLogout}
                title="Keluar dari akun Admin"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[11px] font-semibold text-[#F2B8C0] hover:bg-white/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                Keluar
              </button>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="min-w-0 flex-1">
          {/* Top Utility Bar */}
          <header className="flex flex-col gap-2.5 border-b border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3.5 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between md:px-6 lg:px-8">
            <div className="hidden items-center gap-2 text-[11.5px] text-[var(--md-on-surface-variant)] md:flex">
              <span>Portal Admin</span>
              <span className="opacity-40">/</span>
              <strong className="font-semibold text-[var(--md-on-surface)]">
                {activeTab === "overview" && "Ringkasan"}
                {activeTab === "teachers" && "Monitoring Guru"}
                {activeTab === "classes" && "Kelas & Siswa"}
              </strong>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              <label className="inline-flex min-h-[38px] flex-1 items-center gap-2 rounded-[10px] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-1.5 text-xs font-semibold sm:flex-none">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-[var(--md-primary)]" />
                <span className="sr-only">Pilih tanggal rekap</span>
                <input
                  type="date"
                  value={dateStr}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="w-full bg-transparent text-xs font-semibold outline-none sm:w-auto"
                />
              </label>

              <button
                type="button"
                onClick={handleRefresh}
                disabled={loading}
                className="jh-btn jh-btn-ghost min-h-[38px] px-3 text-xs"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
                Muat Ulang
              </button>

              {/* Mobile Quick Exports (Tablet & Laptop have exports in sidebar) */}
              <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center md:hidden">
                <a
                  href={schoolExcelUrl}
                  className="jh-btn jh-btn-primary min-h-[38px] px-3 text-[11.5px]"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
                  Excel Sekolah
                </a>
                <a
                  href={schoolPdfUrl}
                  className="jh-btn jh-btn-ghost min-h-[38px] px-3 text-[11.5px]"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--md-primary)]" />
                  PDF Sekolah
                </a>
              </div>
            </div>
          </header>

          <div className="px-3.5 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="jh-eyebrow">
                  {activeTab === "overview" && `Semester Ganjil · ${dateStr}`}
                  {activeTab === "teachers" && "Monitoring Guru"}
                  {activeTab === "classes" && "Kelas & Siswa"}
                </span>
                <h2 className="jh-serif mt-1.5 text-[26px] leading-tight sm:text-[30px]">
                  {activeTab === "overview" && "Kehadiran sekolah hari ini"}
                  {activeTab === "teachers" && "Data absen dari setiap guru"}
                  {activeTab === "classes" && "Semua kelas beserta nama siswa"}
                </h2>
                <p className="mt-1 max-w-[68ch] text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                  {activeTab === "overview" &&
                    "Pantau capaian presensi seluruh rombel, aktivitas guru, dan siswa yang belum tercatat."}
                  {activeTab === "teachers" &&
                    "Rekaman scan barcode & input manual dari aplikasi Android, terisolasi per guru."}
                  {activeTab === "classes" &&
                    "Direktori rombel, wali kelas, guru bidang, dan daftar siswa dengan barcode statis."}
                </p>
              </div>
            </div>

            {notice && (
              <div className="mt-4 rounded-xl border border-[#C2E0D6] bg-[#E3F1EC] px-4 py-3 text-sm text-[#0C5C50]">
                {notice}
              </div>
            )}

            {errorMsg && (
              <div className="mt-4 rounded-xl border border-[#EBC7CC] bg-[#F7E3E5] px-4 py-3 text-sm text-[#8E2A3A]">
                {errorMsg}
              </div>
            )}

            {/* SECTION 1: OVERVIEW & TRAFFIC CHART */}
            {activeTab === "overview" && (
              <div className="mt-5 space-y-5">
              {/* 5 KPI Cards */}
              <section className="grid grid-cols-2 gap-3 sm:grid-cols-6 sm:gap-3.5 md:grid-cols-2 lg:grid-cols-6 xl:grid-cols-5">
                <article className="md3-card min-w-0 p-3.5 sm:col-span-2 sm:p-4 md:col-span-1 lg:col-span-2 xl:col-span-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[var(--md-on-surface-variant)]">
                      Total Guru
                    </p>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-primary)]">
                      <Users className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <p className="jh-serif mt-2 text-[30px] leading-none tabular-nums">
                    {overview?.schoolTotals.totalTeachers ?? "-"}
                  </p>
                  <p className="mt-2.5 text-[11px] text-[var(--md-on-surface-variant)]">
                    Wali &amp; Guru Bidang aktif
                  </p>
                </article>

                <article className="md3-card min-w-0 p-3.5 sm:col-span-2 sm:p-4 md:col-span-1 lg:col-span-2 xl:col-span-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[var(--md-on-surface-variant)]">
                      Kelas Sekolah
                    </p>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-primary)]">
                      <GraduationCap className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <p className="jh-serif mt-2 text-[30px] leading-none tabular-nums">
                    {overview?.schoolTotals.totalClasses ?? "-"}
                  </p>
                  <p className="mt-2.5 text-[11px] text-[var(--md-on-surface-variant)]">
                    {overview?.schoolTotals.totalAssignments ?? 0} penugasan guru
                  </p>
                </article>

                <article className="md3-card min-w-0 p-3.5 sm:col-span-2 sm:p-4 md:col-span-1 lg:col-span-2 xl:col-span-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[var(--md-on-surface-variant)]">
                      Siswa Terdaftar
                    </p>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-primary)]">
                      <Database className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <p className="jh-serif mt-2 text-[30px] leading-none tabular-nums">
                    {overview?.schoolTotals.totalUniqueStudents ?? "-"}
                  </p>
                  <p className="mt-2.5 text-[11px] text-[var(--md-on-surface-variant)]">
                    Barcode statis aktif
                  </p>
                </article>

                <article className="md3-card min-w-0 p-3.5 sm:col-span-3 sm:p-4 md:col-span-1 lg:col-span-3 xl:col-span-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[var(--md-on-surface-variant)]">
                      Log Scan ({dateStr})
                    </p>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-primary)]">
                      <BarChart3 className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <p className="jh-serif mt-2 text-[30px] leading-none tabular-nums text-[var(--md-primary)]">
                    {overview?.schoolTotals.totalLogsToday ?? 0}
                  </p>
                  <p className="mt-2.5 text-[11px] text-[var(--md-on-surface-variant)]">
                    {overview?.schoolTotals.totalScansToday ?? 0} barcode ·{" "}
                    {overview?.schoolTotals.totalManualToday ?? 0} manual
                  </p>
                </article>

                <article className="md3-card col-span-2 min-w-0 p-3.5 sm:col-span-3 sm:p-4 md:col-span-2 lg:col-span-3 xl:col-span-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[var(--md-on-surface-variant)]">
                      Persentase Hadir
                    </p>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-primary)]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <p className="jh-serif mt-2 text-[30px] leading-none tabular-nums text-emerald-700">
                    {schoolAttendanceRate}%
                  </p>
                  <p className="mt-2.5 text-[11px] text-[var(--md-on-surface-variant)]">
                    Rasio Hadir pada {dateStr}
                  </p>
                </article>
              </section>

              {/* Attendance Traffic SVG Chart + Per-Class Bars */}
              <AttendanceTrafficChart
                trafficSeries={overview?.trafficSeries ?? []}
                schoolClassesOverview={overview?.schoolClassesOverview ?? []}
                rangeDays={rangeDays}
                onRangeChange={handleRangeChange}
                onSelectClass={handleSelectClassFromChart}
              />

              {/* Compact Teacher Activity Overview Table */}
              <section className="md3-card overflow-hidden p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                  <div>
                    <h3 className="text-[15px] font-semibold tracking-tight">
                      Ringkasan Aktivitas Scan Guru ({dateStr})
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
                      Klik nama guru untuk memeriksa daftar siswa yang sudah discan dari aplikasi Android guru tersebut.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("teachers")}
                    className="rounded-[9px] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-1.5 text-[11.5px] font-semibold hover:border-[var(--md-primary)]"
                  >
                    Lihat Direktori Guru
                  </button>
                </div>

                <div className="overflow-x-auto rounded-xl border border-[var(--md-outline-variant)]">
                  <table className="w-full min-w-[760px] text-left text-xs">
                    <thead className="bg-[var(--md-surface)] text-[10px] uppercase tracking-[0.1em] text-[var(--md-on-surface-variant)]">
                      <tr>
                        <th className="p-3">Nama Guru</th>
                        <th className="p-3">Peran</th>
                        <th className="p-3">Kelas Ampuan</th>
                        <th className="p-3">Progres Scan</th>
                        <th className="p-3">Rincian H / S / I / A</th>
                        <th className="p-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--md-outline-variant)]">
                      {(overview?.teachers ?? []).map((item) => {
                        const pct =
                          item.totals.totalStudents > 0
                            ? Math.round(
                                (item.totals.recordedCount /
                                  item.totals.totalStudents) *
                                  100
                              )
                            : 0;
                        return (
                          <tr
                            key={item.teacher.id}
                            className="transition hover:bg-[var(--md-surface)]"
                          >
                            <td className="p-3">
                              <button
                                type="button"
                                onClick={() => handleSelectTeacher(item, true)}
                                className="text-left font-bold text-[var(--md-primary)] hover:underline"
                              >
                                {item.teacher.name}
                              </button>
                              <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                                @{item.teacher.email_prefix}
                              </p>
                            </td>
                            <td className="p-3">
                              <span className="rounded-full bg-[var(--md-surface)] px-2.5 py-0.5 text-[11px] font-semibold">
                                {ROLE_LABEL[item.teacher.role_type]}
                              </span>
                            </td>
                            <td className="p-3 text-[var(--md-on-surface-variant)]">
                              {item.classes
                                .map((c) => c.teacherClass.class_name)
                                .join(", ") || "-"}
                            </td>
                            <td className="p-3 tabular-nums">
                              <div className="flex items-center gap-2">
                                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-[var(--md-surface)]">
                                  <div
                                    className="h-full rounded-full bg-[var(--md-primary)]"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="font-semibold">
                                  {item.totals.recordedCount}/
                                  {item.totals.totalStudents}
                                </span>
                              </div>
                            </td>
                            <td className="p-3 tabular-nums text-[var(--md-on-surface-variant)]">
                              H:{item.totals.hadirCount} · S:
                              {item.totals.sakitCount} · I:
                              {item.totals.izinCount} · A:
                              {item.totals.alpaCount}
                            </td>
                            <td className="p-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleSelectTeacher(item, true)}
                                className="rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-2.5 py-1 text-[11px] font-bold hover:border-[var(--md-primary)]"
                              >
                                Buka Absen
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* SECTION 2: ALL TEACHERS + TEACHER ATTENDANCE DETAIL */}
          {activeTab === "teachers" && (
            <section className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
              {/* Teacher Directory List */}
              <div className="md3-card flex min-w-0 flex-col p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-bold">
                    <Users className="h-4 w-4 text-[var(--md-primary)]" />
                    Semua Guru ({filteredTeachers.length})
                  </h3>
                </div>

                <div className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-2">
                  <Search className="h-4 w-4 text-[var(--md-on-surface-variant)]" />
                  <input
                    value={teacherQuery}
                    onChange={(e) => setTeacherQuery(e.target.value)}
                    placeholder="Cari nama guru atau kelas..."
                    className="w-full bg-transparent text-xs outline-none"
                  />
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {(["ALL", "HOMEROOM", "SUBJECT"] as const).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setRoleFilter(role)}
                      className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                        roleFilter === role
                          ? "bg-[var(--md-primary)] text-[var(--md-on-primary)]"
                          : "border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-on-surface-variant)]"
                      }`}
                    >
                      {role === "ALL" ? "Semua" : ROLE_LABEL[role]}
                    </button>
                  ))}
                </div>

                <div className="mt-3 max-h-[280px] space-y-2 overflow-y-auto pr-1 lg:max-h-[640px]">
                  {loading ? (
                    <p className="py-8 text-center text-xs text-[var(--md-on-surface-variant)]">
                      Memuat daftar guru...
                    </p>
                  ) : filteredTeachers.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[var(--md-on-surface-variant)]">
                      Tidak ada guru yang cocok dengan filter.
                    </p>
                  ) : (
                    filteredTeachers.map((item) => {
                      const isSelected =
                        selectedTeacherId === item.teacher.id;
                      const pct =
                        item.totals.totalStudents > 0
                          ? Math.round(
                              (item.totals.recordedCount /
                                item.totals.totalStudents) *
                                100
                            )
                          : 0;

                      return (
                        <button
                          key={item.teacher.id}
                          type="button"
                          onClick={() => handleSelectTeacher(item, false)}
                          className={`w-full rounded-2xl border p-3 text-left transition ${
                            isSelected
                              ? "border-[var(--md-primary)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]"
                              : "border-[var(--md-outline-variant)] bg-[var(--md-surface)] hover:border-[var(--md-primary)]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold">
                                {item.teacher.name}
                              </p>
                              <p className="text-[11px] opacity-80">
                                @{item.teacher.email_prefix} ·{" "}
                                {ROLE_LABEL[item.teacher.role_type]}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-full bg-[var(--md-surface-container)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--md-on-surface)]">
                              {item.totals.recordedCount}/
                              {item.totals.totalStudents}
                            </span>
                          </div>

                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--md-surface-container)]">
                            <div
                              className="h-full rounded-full bg-[var(--md-primary)]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>

                          <div className="mt-2 flex flex-wrap gap-1 text-[10px]">
                            <span className="rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 text-[var(--md-on-surface)]">
                              H:{item.totals.hadirCount}
                            </span>
                            <span className="rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 text-[var(--md-on-surface)]">
                              S:{item.totals.sakitCount}
                            </span>
                            <span className="rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 text-[var(--md-on-surface)]">
                              I:{item.totals.izinCount}
                            </span>
                            <span className="rounded bg-[var(--md-surface-container)] px-1.5 py-0.5 text-[var(--md-on-surface)]">
                              A:{item.totals.alpaCount}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Clicked Teacher App Scan Attendance Panel */}
              <div className="md3-card min-w-0 p-4 sm:p-5">
                {!selectedTeacherItem ? (
                  <p className="py-12 text-center text-sm text-[var(--md-on-surface-variant)]">
                    Pilih salah satu guru di daftar sebelah kiri untuk melihat rekaman scan barcode &amp; input manual dari aplikasinya.
                  </p>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--md-outline-variant)] pb-4">
                      <div>
                        <span className="inline-flex items-center rounded-full bg-[var(--md-secondary-container)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--md-on-secondary-container)]">
                          {ROLE_LABEL[selectedTeacherItem.teacher.role_type]}
                        </span>
                        <h3 className="mt-1.5 text-lg font-extrabold tracking-tight">
                          {selectedTeacherItem.teacher.name}
                        </h3>
                        <p className="text-xs text-[var(--md-on-surface-variant)]">
                          Username Aplikasi: @{selectedTeacherItem.teacher.email_prefix} ·{" "}
                          Tanggal Tampil: {dateStr}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {teacherExcelUrl && (
                          <a
                            href={teacherExcelUrl}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--md-primary)] px-3 py-2 text-xs font-bold text-[var(--md-on-primary)]"
                          >
                            <FileSpreadsheet className="h-3.5 w-3.5" />
                            Excel Guru (.xlsx)
                          </a>
                        )}
                        {teacherPdfUrl && (
                          <a
                            href={teacherPdfUrl}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-2 text-xs font-bold hover:border-[var(--md-primary)]"
                          >
                            <FileText className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                            PDF Guru (.pdf)
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Class Context Tabs (Terpisah untuk Wali Kelas & Kelas Bidang) */}
                    <div className="mt-4 flex flex-wrap gap-2">
                      {selectedTeacherItem.classes.map(
                        ({ teacherClass, summary }) => (
                          <button
                            key={teacherClass.id}
                            type="button"
                            onClick={() => {
                              setSelectedClassId(teacherClass.id);
                              setDetailLoading(true);
                            }}
                            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                              selectedClassId === teacherClass.id
                                ? "bg-[var(--md-primary)] text-[var(--md-on-primary)]"
                                : "border border-[var(--md-outline-variant)] bg-[var(--md-surface)]"
                            }`}
                          >
                            {formatTeacherClassLabel(teacherClass)} (
                            {summary.recordedCount}/{summary.totalStudents})
                          </button>
                        )
                      )}
                    </div>

                    {detailLoading || !detail ? (
                      <p className="py-10 text-center text-sm text-[var(--md-on-surface-variant)]">
                        Memuat log absensi siswa dari aplikasi guru...
                      </p>
                    ) : (
                      <>
                        {/* Summary Chips */}
                        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                          <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-2.5 text-center">
                            <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                              Hadir
                            </p>
                            <p className="text-lg font-extrabold tabular-nums text-emerald-700">
                              {detail.summary.hadirCount}
                            </p>
                          </div>
                          <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-2.5 text-center">
                            <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                              Sakit
                            </p>
                            <p className="text-lg font-extrabold tabular-nums text-sky-700">
                              {detail.summary.sakitCount}
                            </p>
                          </div>
                          <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-2.5 text-center">
                            <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                              Izin
                            </p>
                            <p className="text-lg font-extrabold tabular-nums text-teal-700">
                              {detail.summary.izinCount}
                            </p>
                          </div>
                          <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-2.5 text-center">
                            <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                              Alpa
                            </p>
                            <p className="text-lg font-extrabold tabular-nums text-rose-700">
                              {detail.summary.alpaCount}
                            </p>
                          </div>
                          <div className="col-span-2 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-2.5 text-center sm:col-span-1">
                            <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                              Belum Scan
                            </p>
                            <p className="text-lg font-extrabold tabular-nums">
                              {detail.summary.unrecordedCount}
                            </p>
                          </div>
                        </div>

                        {/* Student Log Table */}
                        <div className="mt-4 overflow-x-auto rounded-2xl border border-[var(--md-outline-variant)]">
                          <table className="w-full min-w-[660px] text-left text-xs">
                            <thead className="bg-[var(--md-surface)] text-[11px] uppercase text-[var(--md-on-surface-variant)]">
                              <tr>
                                <th className="p-3">NIS</th>
                                <th className="p-3">Nama Siswa</th>
                                <th className="p-3">Status</th>
                                <th className="p-3">Waktu</th>
                                <th className="p-3">Metode</th>
                                <th className="p-3">Catatan</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--md-outline-variant)] bg-[var(--md-surface)]">
                              {detail.entries.length === 0 ? (
                                <tr>
                                  <td
                                    colSpan={6}
                                    className="p-6 text-center text-[var(--md-on-surface-variant)]"
                                  >
                                    Belum ada siswa terdaftar pada kelas{" "}
                                    {detail.teacherClass.class_name}. Tambahkan di menu{" "}
                                    <Link
                                      href="/admin/master"
                                      className="font-bold text-[var(--md-primary)] underline"
                                    >
                                      Master Siswa
                                    </Link>
                                    .
                                  </td>
                                </tr>
                              ) : (
                                detail.entries.map(({ student, log }) => {
                                  const timeText = log
                                    ? new Intl.DateTimeFormat("id-ID", {
                                        timeZone: "Asia/Jakarta",
                                        hour: "2-digit",
                                        minute: "2-digit",
                                        hour12: false,
                                      }).format(new Date(log.recorded_at))
                                    : "-";

                                  return (
                                    <tr key={student.id}>
                                      <td className="p-3 font-mono-code text-[var(--md-on-surface-variant)]">
                                        {student.nis}
                                      </td>
                                      <td className="p-3 font-semibold">
                                        {student.full_name}
                                      </td>
                                      <td className="p-3">
                                        {log ? (
                                          <span
                                            className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-bold ${STATUS_BADGE[log.status]}`}
                                          >
                                            {STATUS_LABELS[log.status]}
                                          </span>
                                        ) : (
                                          <span className="inline-flex rounded-full border border-[var(--md-outline-variant)] px-2 py-0.5 text-[11px] text-[var(--md-on-surface-variant)]">
                                            Belum Discan
                                          </span>
                                        )}
                                      </td>
                                      <td className="p-3 tabular-nums">
                                        {log ? `${timeText} WIB` : "-"}
                                      </td>
                                      <td className="p-3">
                                        {log
                                          ? log.input_method ===
                                            "BARCODE_SCAN"
                                            ? "Scan Barcode"
                                            : "Input Manual"
                                          : "-"}
                                      </td>
                                      <td className="p-3 text-[var(--md-on-surface-variant)]">
                                        {log?.note || "-"}
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            </section>
          )}

          {/* SECTION 3: ALL CLASSES & STUDENT ROSTERS */}
          {activeTab === "classes" && (
            <section className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
              {/* School Classes Selector */}
              <div className="md3-card min-w-0 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-bold">
                    <BookOpen className="h-4 w-4 text-[var(--md-primary)]" />
                    Semua Kelas ({filteredSchoolClasses.length})
                  </h3>
                  <Link
                    href="/admin/master"
                    className="text-[11px] font-bold text-[var(--md-primary)] hover:underline"
                  >
                    + Kelola Siswa
                  </Link>
                </div>

                <div className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-2">
                  <Search className="h-4 w-4 text-[var(--md-on-surface-variant)]" />
                  <input
                    value={classRosterQuery}
                    onChange={(e) => setClassRosterQuery(e.target.value)}
                    placeholder="Cari kelas, guru, nama siswa, atau NIS..."
                    className="w-full bg-transparent text-xs outline-none"
                  />
                </div>

                <div className="mt-3 grid max-h-[260px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 lg:max-h-[640px] lg:grid-cols-2">
                  {filteredSchoolClasses.map((item) => {
                    const isSelected =
                      activeSchoolClass?.schoolClass.id ===
                      item.schoolClass.id;
                    return (
                      <button
                        key={item.schoolClass.id}
                        type="button"
                        onClick={() =>
                          setSelectedSchoolClassId(item.schoolClass.id)
                        }
                        className={`rounded-2xl border p-3 text-left transition ${
                          isSelected
                            ? "border-[var(--md-primary)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]"
                            : "border-[var(--md-outline-variant)] bg-[var(--md-surface)] hover:border-[var(--md-primary)]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-sm font-extrabold">
                            Kelas {item.schoolClass.class_name}
                          </span>
                          <span className="rounded-full bg-[var(--md-surface-container)] px-2 py-0.5 text-[10px] font-bold text-[var(--md-on-surface)]">
                            {item.students.length} siswa
                          </span>
                        </div>
                        <p className="mt-1 truncate text-[11px] opacity-80">
                          {item.assignedTeachers
                            .find((t) => t.contextType === "HOMEROOM")
                            ?.teacherName ?? "Belum ada wali"}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Class Detail + Student Table */}
              <div className="md3-card min-w-0 p-4 sm:p-5">
                {!activeSchoolClass ? (
                  <p className="py-12 text-center text-sm text-[var(--md-on-surface-variant)]">
                    Belum ada kelas yang dipilih.
                  </p>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--md-outline-variant)] pb-4">
                      <div>
                        <p className="text-xs font-semibold text-[var(--md-primary)]">
                          Tingkat SD Kelas {activeSchoolClass.schoolClass.grade_level}
                        </p>
                        <h3 className="text-lg font-extrabold tracking-tight">
                          Kelas {activeSchoolClass.schoolClass.class_name} (
                          {activeSchoolClass.students.length} Siswa Aktif)
                        </h3>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <a
                          href={schoolExcelUrl}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-1.5 text-xs font-bold hover:border-[var(--md-primary)]"
                        >
                          <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                          Ekspor Semua Kelas (.xlsx)
                        </a>
                        <Link
                          href="/admin/master"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--md-primary)] px-3 py-1.5 text-xs font-bold text-[var(--md-on-primary)]"
                        >
                          Kelola Master Siswa
                        </Link>
                      </div>
                    </div>

                    {/* Assigned Teachers (Wali & Guru Bidang) */}
                    <div className="mt-4">
                      <p className="text-xs font-bold text-[var(--md-on-surface-variant)]">
                        Guru Pengampu Kelas Ini:
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {activeSchoolClass.assignedTeachers.length === 0 ? (
                          <span className="text-xs text-[var(--md-on-surface-variant)]">
                            Belum ada guru terhubung ke kelas ini.
                          </span>
                        ) : (
                          activeSchoolClass.assignedTeachers.map((t, idx) => (
                            <span
                              key={`${t.teacherId}-${t.contextType}-${idx}`}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-1 text-xs"
                            >
                              <strong className="text-[var(--md-primary)]">
                                {t.contextType === "HOMEROOM"
                                  ? "Wali Kelas"
                                  : t.subjectName || "Guru Bidang"}
                                :
                              </strong>
                              <span>{t.teacherName}</span>
                            </span>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Today's Class Summary Strip */}
                    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                      <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-2 text-center">
                        <p className="text-[10px] text-[var(--md-on-surface-variant)]">
                          Hadir
                        </p>
                        <p className="text-base font-extrabold tabular-nums text-emerald-700">
                          {activeSchoolClass.todaySummary.hadirCount}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-2 text-center">
                        <p className="text-[10px] text-[var(--md-on-surface-variant)]">
                          Sakit
                        </p>
                        <p className="text-base font-extrabold tabular-nums text-sky-700">
                          {activeSchoolClass.todaySummary.sakitCount}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-2 text-center">
                        <p className="text-[10px] text-[var(--md-on-surface-variant)]">
                          Izin
                        </p>
                        <p className="text-base font-extrabold tabular-nums text-teal-700">
                          {activeSchoolClass.todaySummary.izinCount}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-2 text-center">
                        <p className="text-[10px] text-[var(--md-on-surface-variant)]">
                          Alpa
                        </p>
                        <p className="text-base font-extrabold tabular-nums text-rose-700">
                          {activeSchoolClass.todaySummary.alpaCount}
                        </p>
                      </div>
                      <div className="col-span-2 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-2 text-center sm:col-span-1">
                        <p className="text-[10px] text-[var(--md-on-surface-variant)]">
                          Belum Scan
                        </p>
                        <p className="text-base font-extrabold tabular-nums">
                          {activeSchoolClass.todaySummary.unrecordedCount}
                        </p>
                      </div>
                    </div>

                    {/* Student Roster Table */}
                    <div className="mt-4 overflow-x-auto rounded-2xl border border-[var(--md-outline-variant)]">
                      <table className="w-full min-w-[600px] text-left text-xs">
                        <thead className="bg-[var(--md-surface)] text-[11px] uppercase text-[var(--md-on-surface-variant)]">
                          <tr>
                            <th className="p-3 w-12">No</th>
                            <th className="p-3">NIS</th>
                            <th className="p-3">Nama Siswa</th>
                            <th className="p-3">Barcode Statis</th>
                            <th className="p-3">Kontak Orang Tua</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--md-outline-variant)] bg-[var(--md-surface)]">
                          {filteredClassStudents.length === 0 ? (
                            <tr>
                              <td
                                colSpan={5}
                                className="p-6 text-center text-[var(--md-on-surface-variant)]"
                              >
                                {activeSchoolClass.students.length === 0
                                  ? `Belum ada siswa di Kelas ${activeSchoolClass.schoolClass.class_name}. Tambahkan melalui Master Siswa.`
                                  : "Tidak ada siswa yang cocok dengan kata kunci pencarian."}
                              </td>
                            </tr>
                          ) : (
                            filteredClassStudents.map((student, idx) => (
                              <tr key={student.id}>
                                <td className="p-3 tabular-nums text-[var(--md-on-surface-variant)]">
                                  {idx + 1}
                                </td>
                                <td className="p-3 font-mono-code text-[var(--md-on-surface-variant)]">
                                  {student.nis}
                                </td>
                                <td className="p-3 font-semibold">
                                  {student.full_name}
                                </td>
                                <td className="p-3 font-mono-code text-[11px]">
                                  <span className="rounded bg-[var(--md-surface-container)] px-2 py-0.5">
                                    {student.barcode_value}
                                  </span>
                                </td>
                                <td className="p-3 text-[var(--md-on-surface-variant)]">
                                  {student.parent_name || "-"}{" "}
                                  {student.parent_wa_number
                                    ? `(${student.parent_wa_number})`
                                    : ""}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </section>
          )}
          </div>
        </main>
      </div>

      <ChangePasswordModal
        open={pwOpen}
        onClose={() => setPwOpen(false)}
        onSuccess={() => setNotice("Kata sandi Admin berhasil diperbarui.")}
      />

      <AdminMobileBottomNav
        activeItem={activeTab}
        onSelectTab={setActiveTab}
      />
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="jh-admin flex min-h-screen items-center justify-center bg-[var(--md-surface)] p-4 text-sm">
          Memuat Portal Admin...
        </div>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}
