"use client";

import {
  ArrowRightLeft,
  BarChart3,
  BookOpen,
  Calendar,
  Database,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  KeyRound,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  UserMinus,
  Users,
  UsersRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccountDropdownMenu } from "@/components/AccountDropdownMenu";
import { AdminMobileBottomNav } from "@/components/AdminMobileBottomNav";
import {
  AdminOverviewSkeleton,
  AdminTableSkeleton,
  AdminTeacherDetailSkeleton,
  AdminTeacherListSkeleton,
} from "@/components/AdminSkeletons";
import {
  AdminStudentModal,
  type AdminStudentModalMode,
} from "@/components/AdminStudentModal";
import { AdminAnnouncementsPanel } from "@/components/AdminAnnouncementsPanel";
import { AdminParentAccountModal } from "@/components/AdminParentAccountModal";
import { AdminParentDetailModal } from "@/components/AdminParentDetailModal";
import { AdminTeacherAccountModal } from "@/components/AdminTeacherAccountModal";
import { AttendanceTrafficChart } from "@/components/AttendanceTrafficChart";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import { useAutoSync } from "@/hooks/useAutoSyncTick";
import {
  formatTeacherClassLabel,
  getDateStringInTimeZone,
  STATUS_LABELS,
} from "@/lib/attendance-rules";
import { normalizeIndonesianPhone } from "@/lib/whatsapp";
import type {
  AdminParentListItem,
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

type AdminSectionTab =
  | "overview"
  | "teachers"
  | "classes"
  | "parents"
  | "export"
  | "accounts";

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

export default function AdminDashboardPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminSectionTab>("overview");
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
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [studentModalMode, setStudentModalMode] =
    useState<AdminStudentModalMode>("create");
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(
    null
  );
  const [showInactiveStudents, setShowInactiveStudents] = useState(false);
  const [reactivatingId, setReactivatingId] = useState<string | null>(null);
  const [accountQuery, setAccountQuery] = useState("");
  const [accountSubTab, setAccountSubTab] = useState<"teachers" | "parents">(
    "teachers"
  );
  const [parentAccounts, setParentAccounts] = useState<AdminParentListItem[]>(
    []
  );
  const [parentLoading, setParentLoading] = useState(false);
  const [parentError, setParentError] = useState<string | null>(null);
  const [editingAccountTeacher, setEditingAccountTeacher] =
    useState<TeacherProfile | null>(null);
  const [editingAccountParent, setEditingAccountParent] =
    useState<AdminParentListItem | null>(null);
  const [detailParent, setDetailParent] = useState<AdminParentListItem | null>(
    null
  );
  const [parentDirectoryMode, setParentDirectoryMode] = useState<
    "linked" | "unlinked"
  >("linked");
  const [parentDirectoryQuery, setParentDirectoryQuery] = useState("");
  const [parentClassFilter, setParentClassFilter] = useState("ALL");
  const seenTeacherIdsRef = useRef<Set<string> | null>(null);

  const loadParentAccounts = useCallback(async () => {
    setParentLoading(true);
    try {
      const res = await fetch("/api/admin/parents", { cache: "no-store" });
      const json = (await res.json()) as {
        parents?: AdminParentListItem[];
        error?: string;
      };
      if (!res.ok) {
        setParentError(json.error ?? "Gagal memuat akun Wali Murid.");
        return;
      }
      setParentError(null);
      setParentAccounts(json.parents ?? []);
    } catch {
      setParentError("Koneksi terputus saat memuat akun Wali Murid.");
    } finally {
      setParentLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    fetch("/api/admin/parents", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        if (!active) return;
        const json = (await res.json()) as {
          parents?: AdminParentListItem[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setParentError(json.error ?? "Gagal memuat akun Wali Murid.");
          return;
        }
        setParentError(null);
        setParentAccounts(json.parents ?? []);
      })
      .catch(() => {
        if (active && !controller.signal.aborted) {
          setParentError("Koneksi terputus saat memuat akun Wali Murid.");
        }
      })
      .finally(() => {
        if (active) setParentLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [refreshTick]);

  const parentByStudentId = useMemo(() => {
    const map = new Map<string, AdminParentListItem>();
    for (const p of parentAccounts) {
      map.set(p.student_id, p);
    }
    return map;
  }, [parentAccounts]);

  const unlinkedStudents = useMemo(() => {
    const items: Array<{
      student: StudentRecord;
      classId: string;
      className: string;
    }> = [];
    for (const cls of overview?.schoolClassesOverview ?? []) {
      for (const stu of cls.students) {
        if (!parentByStudentId.has(stu.id)) {
          items.push({
            student: stu,
            classId: cls.schoolClass.id,
            className: cls.schoolClass.class_name,
          });
        }
      }
    }
    return items;
  }, [overview, parentByStudentId]);

  const totalActiveStudentsCount = useMemo(() => {
    let total = 0;
    for (const cls of overview?.schoolClassesOverview ?? []) {
      total += cls.students.length;
    }
    return total;
  }, [overview]);

  const linkedActiveStudentsCount = Math.max(
    0,
    totalActiveStudentsCount - unlinkedStudents.length
  );
  const parentCoveragePct =
    totalActiveStudentsCount > 0
      ? Math.round((linkedActiveStudentsCount / totalActiveStudentsCount) * 100)
      : 0;
  const parentResetPasswordCount = useMemo(
    () => parentAccounts.filter((p) => p.is_default_password).length,
    [parentAccounts]
  );

  const silentRefresh = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  useAutoSync({
    enabled: Boolean(overview),
    intervalMs: 25000,
    minGapMs: 2500,
    onSync: silentRefresh,
  });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    fetch(
      `/api/admin/overview?date=${encodeURIComponent(dateStr)}&range=${rangeDays}`,
      { cache: "no-store", signal: controller.signal }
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

        const incomingIds = new Set(json.teachers.map((t) => t.teacher.id));
        if (seenTeacherIdsRef.current !== null) {
          const prevIds = seenTeacherIdsRef.current;
          const newlyAdded = json.teachers
            .map((t) => t.teacher)
            .filter((t) => !prevIds.has(t.id));
          if (newlyAdded.length > 0) {
            const names = newlyAdded.map((t) => t.name).join(", ");
            setNotice(
              `Akun guru baru terdaftar: ${names}. Buka tab Akun Guru untuk melihat detailnya.`
            );
          }
        }
        seenTeacherIdsRef.current = incomingIds;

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
        if (active && !controller.signal.aborted) {
          setErrorMsg("Koneksi terputus saat memuat dashboard admin.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [dateStr, rangeDays, refreshTick, router]);

  useEffect(() => {
    if (activeTab !== "teachers" || !selectedTeacherId || !selectedClassId) {
      return;
    }
    const controller = new AbortController();
    let active = true;
    fetch(
      `/api/admin/teacher-attendance?teacherId=${encodeURIComponent(selectedTeacherId)}&classId=${encodeURIComponent(selectedClassId)}&date=${encodeURIComponent(dateStr)}`,
      { cache: "no-store", signal: controller.signal }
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
      .catch(() => {
        // Aborted or transient network issue during tab switch/auto-sync
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [activeTab, selectedTeacherId, selectedClassId, dateStr, refreshTick]);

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

  const inactiveClassStudents = useMemo(
    () => activeSchoolClass?.inactiveStudents ?? [],
    [activeSchoolClass]
  );

  function openStudentModal(
    mode: AdminStudentModalMode,
    student: StudentRecord | null = null
  ) {
    setStudentModalMode(mode);
    setEditingStudent(student);
    setStudentModalOpen(true);
  }

  async function handleReactivateStudent(student: StudentRecord) {
    setReactivatingId(student.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/admin/students/${student.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: true }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal mengaktifkan kembali siswa.");
        return;
      }
      setNotice(
        `${student.full_name} berhasil diaktifkan kembali di Kelas ${activeSchoolClass?.schoolClass.class_name ?? ""}.`
      );
      setRefreshTick((t) => t + 1);
    } catch {
      setErrorMsg("Koneksi ke server terputus.");
    } finally {
      setReactivatingId(null);
    }
  }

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
    <div className="jh-admin min-h-screen overflow-x-clip bg-[var(--md-surface)] pb-[calc(92px+env(safe-area-inset-bottom))] text-[var(--md-on-surface)] md:pb-10">
      {/* Floating Navbar (Mobile brand+account pill / Tablet & Laptop full floating pill dock) */}
      <div className="sticky top-0 z-40 mx-auto w-full max-w-[1380px] px-3 pt-2.5 sm:px-6 md:pt-3 lg:px-8">
        <header className="flex h-[58px] items-center justify-between gap-2 rounded-full border border-[#E4E0D6]/90 bg-white/88 px-3 shadow-[0_10px_30px_-12px_rgba(11,32,39,0.14),0_2px_6px_-2px_rgba(11,32,39,0.06)] backdrop-blur-xl md:px-4">
          {/* Brand */}
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#2A6DF4] text-white shadow-sm">
              <ShieldCheck className="h-[18px] w-[18px]" />
            </div>
            <div className="min-w-0">
              <p className="jh-serif truncate text-[15px] leading-none text-[var(--md-on-surface)]">
                Jejak Absen
              </p>
              <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--md-on-surface-variant)] md:hidden xl:block">
                Portal Admin
              </p>
            </div>
          </div>

          {/* Primary Navigation Pill Rail (Tablet & Laptop; mobile uses floating bottom dock) */}
          <nav
            className="hidden items-center gap-0.5 rounded-full bg-[#F1EEE6]/85 p-1 md:flex"
            aria-label="Menu Dashboard Admin"
          >
            {(
              [
                {
                  key: "overview" as const,
                  labelShort: "Ringkasan",
                  labelFull: "Ringkasan",
                  icon: BarChart3,
                  count: null as number | null,
                },
                {
                  key: "teachers" as const,
                  labelShort: "Guru",
                  labelFull: "Monitoring Guru",
                  icon: Users,
                  count: overview?.teachers.length ?? 0,
                },
                {
                  key: "classes" as const,
                  labelShort: "Kelas",
                  labelFull: "Kelas & Siswa",
                  icon: GraduationCap,
                  count: overview?.schoolClassesOverview.length ?? 0,
                },
                {
                  key: "parents" as const,
                  labelShort: "Wali",
                  labelFull: "Wali Murid",
                  icon: UsersRound,
                  count: parentAccounts.length,
                },
                {
                  key: "export" as const,
                  labelShort: "Ekspor",
                  labelFull: "Ekspor",
                  icon: Download,
                  count: null as number | null,
                },
                {
                  key: "accounts" as const,
                  labelShort: "Akun",
                  labelFull: "Akun",
                  icon: KeyRound,
                  count:
                    (overview?.teachers.length ?? 0) + parentAccounts.length,
                },
              ] as const
            ).map((item) => {
              const active = activeTab === item.key;
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#0D6E6E] xl:px-3.5 ${
                    active
                      ? "bg-[#2A6DF4] text-white shadow-sm"
                      : "text-[var(--md-on-surface-variant)] hover:bg-white/80 hover:text-[var(--md-on-surface)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="xl:hidden">{item.labelShort}</span>
                  <span className="hidden xl:inline">{item.labelFull}</span>
                  {item.count !== null && (
                    <span
                      className={`hidden rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none xl:inline-flex ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-white text-[var(--md-on-surface-variant)]"
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Account Dropdown (All Viewports) */}
          <div className="shrink-0">
            <AccountDropdownMenu
              usernameLabel={
                overview?.admin.username
                  ? `@${overview.admin.username}`
                  : "Admin"
              }
              fullName={overview?.admin.full_name ?? "Admin Sekolah"}
              roleLabel="Admin"
              schoolName={overview?.admin.school_name ?? "SD Negeri Nusantara"}
              variant="light"
              onOpenChangePassword={() => setPwOpen(true)}
              onLogout={handleLogout}
            />
          </div>
        </header>
      </div>

      {/* Main Workspace */}
      <main className="mx-auto w-full max-w-[1380px]">
        <div className="px-3.5 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="jh-eyebrow">
                {activeTab === "overview" && `Semester Ganjil · ${dateStr}`}
                {activeTab === "teachers" && "Monitoring Guru"}
                {activeTab === "classes" && "Kelas & Siswa"}
                {activeTab === "parents" && "Data Wali Murid"}
                {activeTab === "export" && `Ekspor Laporan · ${dateStr}`}
                {activeTab === "accounts" && "Akun Pengguna"}
              </span>
              <h2 className="jh-serif mt-1.5 text-[26px] leading-tight sm:text-[30px]">
                {activeTab === "overview" && "Kehadiran sekolah hari ini"}
                {activeTab === "teachers" && "Data absen dari setiap guru"}
                {activeTab === "classes" && "Semua kelas beserta nama siswa"}
                {activeTab === "parents" &&
                  "Daftar wali murid beserta data anak"}
                {activeTab === "export" && "Unduh laporan Excel & PDF"}
                {activeTab === "accounts" && "Kelola akun guru & wali murid"}
              </h2>
              <p className="mt-1 max-w-[68ch] text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                {activeTab === "overview" &&
                  "Pantau capaian presensi seluruh rombel, aktivitas guru, dan siswa yang belum tercatat."}
                {activeTab === "teachers" &&
                  "Rekaman scan barcode & input manual dari aplikasi Android, terisolasi per guru."}
                {activeTab === "classes" &&
                  "Direktori rombel, wali kelas, guru bidang, dan daftar siswa dengan barcode statis."}
                {activeTab === "parents" &&
                  "Cek data akun wali murid, relasi nama anak, kontak WA, barcode, serta siswa yang belum aktivasi akun."}
                {activeTab === "export" &&
                  "Pilih grup laporan sekolah atau laporan bulanan per guru untuk diunduh dalam format Excel maupun PDF."}
                {activeTab === "accounts" &&
                  "Ubah username, reset kata sandi, atau hapus tautan NIS untuk akun guru dan wali murid."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3.5 py-1 text-xs font-semibold shadow-sm">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-[var(--md-primary)]" />
                <span className="sr-only">Pilih tanggal rekap</span>
                <input
                  type="date"
                  value={dateStr}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="bg-transparent text-xs font-semibold outline-none"
                />
              </label>

              <button
                type="button"
                onClick={handleRefresh}
                disabled={loading}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] shadow-sm transition hover:border-[var(--md-primary)] disabled:opacity-55"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
                <span>Muat Ulang</span>
              </button>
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
            {activeTab === "overview" && loading && !overview ? (
              <AdminOverviewSkeleton />
            ) : activeTab === "overview" && (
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

              <AdminAnnouncementsPanel
                schoolClasses={(overview?.schoolClassesOverview ?? []).map(
                  (c) => c.schoolClass
                )}
                onNotice={(msg) => setNotice(msg)}
              />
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
                  {loading && !overview ? (
                    <AdminTeacherListSkeleton />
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
                    <div className="border-b border-[var(--md-outline-variant)] pb-4">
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
                      <AdminTeacherDetailSkeleton />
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
                                    {detail.teacherClass.class_name}.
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
                {loading && !overview ? (
                  <AdminTableSkeleton rows={6} cols={5} />
                ) : !activeSchoolClass ? (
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

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openStudentModal("create", null)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[var(--md-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-on-primary)] transition hover:opacity-90"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Tambah Siswa
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setShowInactiveStudents((prev) => !prev)
                          }
                          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                            showInactiveStudents
                              ? "border-[var(--md-primary)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]"
                              : "border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-on-surface)] hover:border-[var(--md-primary)]"
                          }`}
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                          Siswa Keluar ({inactiveClassStudents.length})
                        </button>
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
                      <table className="w-full min-w-[720px] text-left text-xs">
                        <thead className="bg-[var(--md-surface)] text-[11px] uppercase text-[var(--md-on-surface-variant)]">
                          <tr>
                            <th className="p-3 w-12">No</th>
                            <th className="p-3">NIS</th>
                            <th className="p-3">Nama Siswa</th>
                            <th className="p-3">Barcode Statis</th>
                            <th className="p-3">Kontak Orang Tua</th>
                            <th className="p-3 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--md-outline-variant)] bg-[var(--md-surface)]">
                          {filteredClassStudents.length === 0 ? (
                            <tr>
                              <td
                                colSpan={6}
                                className="p-6 text-center text-[var(--md-on-surface-variant)]"
                              >
                                {activeSchoolClass.students.length === 0
                                  ? `Belum ada siswa aktif terdaftar di Kelas ${activeSchoolClass.schoolClass.class_name}.`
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
                                  <div>
                                    {student.parent_name || "-"}{" "}
                                    {student.parent_wa_number
                                      ? `(${student.parent_wa_number})`
                                      : ""}
                                  </div>
                                  {(() => {
                                    const linkedParent = parentByStudentId.get(
                                      student.id
                                    );
                                    if (!linkedParent) {
                                      return (
                                        <span className="mt-1 inline-flex rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-2 py-0.5 text-[10px] font-medium text-[var(--md-on-surface-variant)]">
                                          Belum ada akun wali
                                        </span>
                                      );
                                    }
                                    return (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setDetailParent(linkedParent)
                                        }
                                        className="mt-1 inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-[#2A6DF4] transition hover:bg-sky-100"
                                      >
                                        <UsersRound className="h-2.5 w-2.5" />
                                        Akun: {linkedParent.username}
                                      </button>
                                    );
                                  })()}
                                </td>
                                <td className="p-3 text-right">
                                  <div className="inline-flex items-center gap-1 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] p-0.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openStudentModal("edit", student)
                                      }
                                      title="Edit data siswa"
                                      className="inline-flex min-h-[28px] items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-[var(--md-on-surface)] transition hover:bg-[var(--md-surface)]"
                                    >
                                      <Pencil className="h-3 w-3 text-[var(--md-primary)]" />
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openStudentModal("transfer", student)
                                      }
                                      title="Pindah kelas siswa"
                                      className="inline-flex min-h-[28px] items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-[var(--md-on-surface)] transition hover:bg-[var(--md-surface)]"
                                    >
                                      <ArrowRightLeft className="h-3 w-3 text-sky-700" />
                                      Pindah
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openStudentModal("deactivate", student)
                                      }
                                      title="Tandai keluar sekolah"
                                      className="inline-flex min-h-[28px] items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-50"
                                    >
                                      <UserMinus className="h-3 w-3" />
                                      Keluar
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    {showInactiveStudents && (
                      <div className="mt-4 rounded-2xl border border-dashed border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h4 className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--md-on-surface-variant)]">
                              Siswa Keluar / Nonaktif · Kelas{" "}
                              {activeSchoolClass.schoolClass.class_name}
                            </h4>
                            <p className="mt-0.5 text-[11px] text-[var(--md-on-surface-variant)]">
                              Siswa di bawah tidak muncul di scanner &amp; daftar aktif guru, tetapi riwayat absensinya tetap tersimpan.
                            </p>
                          </div>
                        </div>

                        {inactiveClassStudents.length === 0 ? (
                          <p className="mt-3 text-xs text-[var(--md-on-surface-variant)]">
                            Tidak ada siswa keluar/nonaktif pada kelas ini.
                          </p>
                        ) : (
                          <div className="mt-3 divide-y divide-[var(--md-outline-variant)] overflow-hidden rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)]">
                            {inactiveClassStudents.map((stu) => (
                              <div
                                key={stu.id}
                                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold">
                                    {stu.full_name}{" "}
                                    <span className="ml-1 rounded-full border border-[#EBC7CC] bg-[#F7E3E5] px-2 py-0.5 text-[10px] font-bold text-[#8E2A3A]">
                                      Keluar
                                    </span>
                                  </p>
                                  <p className="mt-0.5 font-mono-code text-[11px] text-[var(--md-on-surface-variant)]">
                                    NIS {stu.nis} · {stu.barcode_value}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  disabled={reactivatingId === stu.id}
                                  onClick={() => handleReactivateStudent(stu)}
                                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-1 text-[11px] font-semibold text-[var(--md-primary)] transition hover:border-[var(--md-primary)] disabled:opacity-50"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  {reactivatingId === stu.id
                                    ? "Mengaktifkan..."
                                    : "Aktifkan Lagi"}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </section>
          )}

          {/* SECTION 4: GROUPED EXPORT MENU */}
          {activeTab === "export" && (
            <section className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
              {/* Group 1: School-wide Export */}
              <div className="md3-card flex min-w-0 flex-col justify-between space-y-4 p-4 sm:p-5">
                <div className="space-y-2">
                  <span className="inline-flex items-center rounded-full bg-[var(--md-primary-container)] px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--md-on-primary-container)]">
                    Grup 1 · Laporan Sekolah
                  </span>
                  <h3 className="text-lg font-extrabold tracking-tight">
                    Rekap Semua Guru &amp; Seluruh Kelas
                  </h3>
                  <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                    Berisi ringkasan semua guru, daftar semua kelas &amp; siswa, serta log scan harian pada tanggal{" "}
                    <strong className="text-[var(--md-on-surface)]">{dateStr}</strong>.
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-3.5 text-xs text-[var(--md-on-surface-variant)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>Total Guru: <strong className="text-[var(--md-on-surface)]">{overview?.schoolTotals.totalTeachers ?? 0}</strong></span>
                    <span>Total Kelas: <strong className="text-[var(--md-on-surface)]">{overview?.schoolTotals.totalClasses ?? 0}</strong></span>
                    <span>Total Siswa: <strong className="text-[var(--md-on-surface)]">{overview?.schoolTotals.totalUniqueStudents ?? 0}</strong></span>
                  </div>
                </div>

                <div
                  role="group"
                  aria-label="Ekspor laporan sekolah"
                  className="inline-flex w-full flex-wrap items-center gap-1 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-1 sm:w-auto sm:self-start"
                >
                  <a
                    href={schoolExcelUrl}
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--md-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--md-on-primary)] transition hover:opacity-90 sm:flex-none"
                  >
                    <FileSpreadsheet className="h-4 w-4 shrink-0" />
                    Excel Sekolah (.xlsx)
                  </a>
                  <a
                    href={schoolPdfUrl}
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] transition hover:bg-[var(--md-surface-container)] sm:flex-none"
                  >
                    <FileText className="h-4 w-4 shrink-0 text-[var(--md-primary)]" />
                    PDF Sekolah (.pdf)
                  </a>
                </div>
              </div>

              {/* Group 2: Per-Teacher Export */}
              <div className="md3-card flex min-w-0 flex-col justify-between space-y-4 p-4 sm:p-5">
                <div className="space-y-2">
                  <span className="inline-flex items-center rounded-full bg-[var(--md-secondary-container)] px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--md-on-secondary-container)]">
                    Grup 2 · Laporan Per Guru
                  </span>
                  <h3 className="text-lg font-extrabold tracking-tight">
                    Rekap Bulanan Guru &amp; Kelas Ampuan
                  </h3>
                  <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                    Pilih guru dan kelas/bidang untuk mengunduh rekap bulanan (periode{" "}
                    <strong className="text-[var(--md-on-surface)]">
                      {String(activeMonthNum).padStart(2, "0")}/{activeYearNum}
                    </strong>{" "}
                    mengikuti tanggal aktif di atas).
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="export-teacher-select"
                      className="mb-1 block text-[11px] font-semibold text-[var(--md-on-surface-variant)]"
                    >
                      Pilih Guru
                    </label>
                    <select
                      id="export-teacher-select"
                      value={selectedTeacherId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        const found = overview?.teachers.find(
                          (t) => t.teacher.id === nextId
                        );
                        setSelectedTeacherId(nextId);
                        setSelectedClassId(
                          found?.classes[0]?.teacherClass.id ?? ""
                        );
                      }}
                      className="min-h-[40px] w-full rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 text-xs font-semibold text-[var(--md-on-surface)] outline-none"
                    >
                      {(overview?.teachers ?? []).map((item) => (
                        <option key={item.teacher.id} value={item.teacher.id}>
                          {item.teacher.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="export-class-select"
                      className="mb-1 block text-[11px] font-semibold text-[var(--md-on-surface-variant)]"
                    >
                      Pilih Kelas / Bidang
                    </label>
                    <select
                      id="export-class-select"
                      value={selectedClassId}
                      onChange={(e) => setSelectedClassId(e.target.value)}
                      className="min-h-[40px] w-full rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 text-xs font-semibold text-[var(--md-on-surface)] outline-none"
                    >
                      {(selectedTeacherItem?.classes ?? []).length === 0 ? (
                        <option value="">Belum ada kelas</option>
                      ) : (
                        (selectedTeacherItem?.classes ?? []).map(
                          ({ teacherClass }) => (
                            <option
                              key={teacherClass.id}
                              value={teacherClass.id}
                            >
                              {formatTeacherClassLabel(teacherClass)}
                            </option>
                          )
                        )
                      )}
                    </select>
                  </div>
                </div>

                {teacherExcelUrl && teacherPdfUrl ? (
                  <div
                    role="group"
                    aria-label="Ekspor laporan guru terpilih"
                    className="inline-flex w-full flex-wrap items-center gap-1 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-1 sm:w-auto sm:self-start"
                  >
                    <a
                      href={teacherExcelUrl}
                      className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--md-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--md-on-primary)] transition hover:opacity-90 sm:flex-none"
                    >
                      <FileSpreadsheet className="h-4 w-4 shrink-0" />
                      Excel Guru (.xlsx)
                    </a>
                    <a
                      href={teacherPdfUrl}
                      className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-[var(--md-on-surface)] transition hover:bg-[var(--md-surface-container)] sm:flex-none"
                    >
                      <FileText className="h-4 w-4 shrink-0 text-[var(--md-primary)]" />
                      PDF Guru (.pdf)
                    </a>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--md-on-surface-variant)]">
                    Pilih guru yang memiliki kelas untuk mengunduh laporan per guru.
                  </p>
                )}
              </div>
            </section>
          )}
          {/* SECTION 4B: PARENT & CHILD DIRECTORY (READ-ONLY + DETAIL MODAL) */}
          {activeTab === "parents" && (
            <section className="mt-5 space-y-4">
              {/* KPI Strip */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="md3-card p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--md-on-surface-variant)]">
                    Total Akun Wali
                  </p>
                  <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#2A6DF4]">
                    {parentAccounts.length}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--md-on-surface-variant)]">
                    Terdaftar di aplikasi Android
                  </p>
                </div>
                <div className="md3-card p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--md-on-surface-variant)]">
                    Belum Aktivasi
                  </p>
                  <p className="mt-1 text-2xl font-extrabold tabular-nums text-amber-700">
                    {unlinkedStudents.length}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--md-on-surface-variant)]">
                    Siswa aktif tanpa akun wali
                  </p>
                </div>
                <div className="md3-card p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--md-on-surface-variant)]">
                    Cakupan Aktivasi
                  </p>
                  <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-700">
                    {parentCoveragePct}%
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--md-on-surface-variant)]">
                    {linkedActiveStudentsCount} dari {totalActiveStudentsCount} siswa aktif
                  </p>
                </div>
                <div className="md3-card p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--md-on-surface-variant)]">
                    Sandi Reset Admin
                  </p>
                  <p className="mt-1 text-2xl font-extrabold tabular-nums text-rose-700">
                    {parentResetPasswordCount}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--md-on-surface-variant)]">
                    Atur sandi di tab Akun
                  </p>
                </div>
              </div>

              <div className="md3-card p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--md-outline-variant)] pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setParentDirectoryMode("linked")}
                      className={`min-h-[36px] rounded-full px-4 text-xs font-bold transition ${
                        parentDirectoryMode === "linked"
                          ? "bg-[var(--md-primary)] text-[var(--md-on-primary)]"
                          : "border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-on-surface-variant)]"
                      }`}
                    >
                      Sudah Aktivasi ({parentAccounts.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setParentDirectoryMode("unlinked")}
                      className={`min-h-[36px] rounded-full px-4 text-xs font-bold transition ${
                        parentDirectoryMode === "unlinked"
                          ? "bg-[var(--md-primary)] text-[var(--md-on-primary)]"
                          : "border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-on-surface-variant)]"
                      }`}
                    >
                      Belum Aktivasi ({unlinkedStudents.length})
                    </button>
                  </div>

                  <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                    <select
                      aria-label="Filter kelas wali murid"
                      value={parentClassFilter}
                      onChange={(e) => setParentClassFilter(e.target.value)}
                      className="min-h-[36px] rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 text-xs font-semibold outline-none"
                    >
                      <option value="ALL">Semua Kelas</option>
                      {(overview?.schoolClassesOverview ?? []).map((cls) => (
                        <option
                          key={cls.schoolClass.id}
                          value={cls.schoolClass.class_name}
                        >
                          Kelas {cls.schoolClass.class_name}
                        </option>
                      ))}
                    </select>
                    <div className="flex flex-1 items-center gap-2 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 py-2 sm:w-72">
                      <Search className="h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)]" />
                      <input
                        value={parentDirectoryQuery}
                        onChange={(e) =>
                          setParentDirectoryQuery(e.target.value)
                        }
                        placeholder="Cari wali, WA, anak, NIS, barcode..."
                        className="w-full bg-transparent text-xs outline-none"
                      />
                    </div>
                  </div>
                </div>

                {parentError && (
                  <div className="rounded-xl border border-[#EBC7CC] bg-[#F7E3E5] px-3 py-2 text-xs font-semibold text-[#8E2A3A]">
                    {parentError}
                  </div>
                )}

                {parentLoading && parentAccounts.length === 0 ? (
                  <AdminTableSkeleton rows={5} cols={6} />
                ) : parentDirectoryMode === "linked" ? (
                  <div className="overflow-x-auto rounded-2xl border border-[var(--md-outline-variant)]">
                    <table className="w-full min-w-[820px] text-left text-xs">
                      <thead className="bg-[var(--md-surface)] text-[11px] uppercase text-[var(--md-on-surface-variant)]">
                        <tr>
                          <th className="p-3 w-12">No</th>
                          <th className="p-3">Wali Murid &amp; Kontak WA</th>
                          <th className="p-3">Akun Login</th>
                          <th className="p-3">Anak &amp; Kelas</th>
                          <th className="p-3">Barcode Statis</th>
                          <th className="p-3 text-right">Detail</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--md-outline-variant)] bg-[var(--md-surface)]">
                        {(() => {
                          const q = parentDirectoryQuery.trim().toLowerCase();
                          const rows = parentAccounts.filter((p) => {
                            if (
                              parentClassFilter !== "ALL" &&
                              p.class_name !== parentClassFilter
                            ) {
                              return false;
                            }
                            if (!q) return true;
                            return (
                              p.full_name.toLowerCase().includes(q) ||
                              p.phone_number.toLowerCase().includes(q) ||
                              p.username.toLowerCase().includes(q) ||
                              p.email.toLowerCase().includes(q) ||
                              p.student_name.toLowerCase().includes(q) ||
                              p.student_nis.toLowerCase().includes(q) ||
                              p.class_name.toLowerCase().includes(q) ||
                              p.student_barcode_value
                                .toLowerCase()
                                .includes(q) ||
                              (p.student_parent_name ?? "")
                                .toLowerCase()
                                .includes(q) ||
                              (p.student_parent_wa_number ?? "")
                                .toLowerCase()
                                .includes(q)
                            );
                          });
                          if (rows.length === 0) {
                            return (
                              <tr>
                                <td
                                  colSpan={6}
                                  className="p-6 text-center text-[var(--md-on-surface-variant)]"
                                >
                                  Belum ada data wali murid yang cocok.
                                </td>
                              </tr>
                            );
                          }
                          return rows.map((p, idx) => {
                            const normalizedWa = normalizeIndonesianPhone(
                              p.phone_number
                            );
                            const normalizedMasterWa = normalizeIndonesianPhone(
                              p.student_parent_wa_number
                            );
                            const waDifferent =
                              Boolean(normalizedWa) &&
                              Boolean(normalizedMasterWa) &&
                              normalizedWa !== normalizedMasterWa;
                            return (
                              <tr key={p.user_id}>
                                <td className="p-3 tabular-nums text-[var(--md-on-surface-variant)]">
                                  {idx + 1}
                                </td>
                                <td className="p-3">
                                  <div className="font-semibold">
                                    {p.full_name}
                                  </div>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-[var(--md-on-surface-variant)]">
                                    {normalizedWa ? (
                                      <a
                                        href={`https://wa.me/${normalizedWa}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 font-semibold text-[#2A6DF4] hover:underline"
                                      >
                                        <Phone className="h-2.5 w-2.5" />
                                        {p.phone_number}
                                        <ExternalLink className="h-2.5 w-2.5" />
                                      </a>
                                    ) : (
                                      <span>WA: -</span>
                                    )}
                                    {waDifferent && (
                                      <span className="rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-800">
                                        Beda dgn master
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="p-3">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-2.5 py-0.5 font-mono-code text-[11px] font-semibold">
                                      {p.username}
                                    </span>
                                    {p.is_default_password && (
                                      <span className="rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-800">
                                        Reset
                                      </span>
                                    )}
                                  </div>
                                  <div className="mt-0.5 text-[10.5px] text-[var(--md-on-surface-variant)]">
                                    {p.email}
                                  </div>
                                </td>
                                <td className="p-3">
                                  <div className="font-semibold text-[var(--md-primary)]">
                                    {p.student_name}
                                  </div>
                                  <div className="mt-0.5 text-[10.5px] text-[var(--md-on-surface-variant)]">
                                    NIS {p.student_nis} · Kelas {p.class_name}
                                    {!p.student_is_active ? " (Nonaktif)" : ""}
                                  </div>
                                </td>
                                <td className="p-3 font-mono-code text-[11px]">
                                  <span className="rounded bg-[var(--md-surface-container)] px-2 py-0.5">
                                    {p.student_barcode_value}
                                  </span>
                                </td>
                                <td className="p-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => setDetailParent(p)}
                                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3 text-[11px] font-semibold text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
                                  >
                                    <Eye className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                                    Lihat Detail
                                  </button>
                                </td>
                              </tr>
                            );
                          });
                        })()}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-[var(--md-outline-variant)]">
                    <table className="w-full min-w-[760px] text-left text-xs">
                      <thead className="bg-[var(--md-surface)] text-[11px] uppercase text-[var(--md-on-surface-variant)]">
                        <tr>
                          <th className="p-3 w-12">No</th>
                          <th className="p-3">Nama Siswa &amp; NIS</th>
                          <th className="p-3">Kelas</th>
                          <th className="p-3">Nama Orang Tua (Master)</th>
                          <th className="p-3">No. WA Terdaftar</th>
                          <th className="p-3">Barcode Statis</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--md-outline-variant)] bg-[var(--md-surface)]">
                        {(() => {
                          const q = parentDirectoryQuery.trim().toLowerCase();
                          const rows = unlinkedStudents.filter((item) => {
                            if (
                              parentClassFilter !== "ALL" &&
                              item.className !== parentClassFilter
                            ) {
                              return false;
                            }
                            if (!q) return true;
                            return (
                              item.student.full_name
                                .toLowerCase()
                                .includes(q) ||
                              item.student.nis.toLowerCase().includes(q) ||
                              item.className.toLowerCase().includes(q) ||
                              item.student.barcode_value
                                .toLowerCase()
                                .includes(q) ||
                              (item.student.parent_name ?? "")
                                .toLowerCase()
                                .includes(q) ||
                              (item.student.parent_wa_number ?? "")
                                .toLowerCase()
                                .includes(q)
                            );
                          });
                          if (rows.length === 0) {
                            return (
                              <tr>
                                <td
                                  colSpan={6}
                                  className="p-6 text-center text-[var(--md-on-surface-variant)]"
                                >
                                  Semua siswa yang cocok sudah memiliki akun
                                  Wali Murid.
                                </td>
                              </tr>
                            );
                          }
                          return rows.map((item, idx) => {
                            const normalizedWa = normalizeIndonesianPhone(
                              item.student.parent_wa_number
                            );
                            return (
                              <tr key={item.student.id}>
                                <td className="p-3 tabular-nums text-[var(--md-on-surface-variant)]">
                                  {idx + 1}
                                </td>
                                <td className="p-3">
                                  <div className="font-semibold">
                                    {item.student.full_name}
                                  </div>
                                  <div className="mt-0.5 font-mono-code text-[10.5px] text-[var(--md-on-surface-variant)]">
                                    NIS {item.student.nis}
                                  </div>
                                </td>
                                <td className="p-3 font-semibold">
                                  {item.className}
                                </td>
                                <td className="p-3">
                                  {item.student.parent_name || "-"}
                                </td>
                                <td className="p-3">
                                  {normalizedWa ? (
                                    <a
                                      href={`https://wa.me/${normalizedWa}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 font-semibold text-[#2A6DF4] hover:underline"
                                    >
                                      <Phone className="h-3 w-3" />
                                      {item.student.parent_wa_number}
                                      <ExternalLink className="h-2.5 w-2.5" />
                                    </a>
                                  ) : (
                                    <span className="inline-flex rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                      Belum ada WA
                                    </span>
                                  )}
                                </td>
                                <td className="p-3 font-mono-code text-[11px]">
                                  <span className="rounded bg-[var(--md-surface-container)] px-2 py-0.5">
                                    {item.student.barcode_value}
                                  </span>
                                </td>
                              </tr>
                            );
                          });
                        })()}
                      </tbody>
                    </table>
                  </div>
                )}

                <p className="text-[11px] text-[var(--md-on-surface-variant)]">
                  Perlu mengubah username, mereset kata sandi, atau melepas
                  tautan NIS akun wali? Gunakan tab{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setAccountSubTab("parents");
                      setActiveTab("accounts");
                    }}
                    className="font-bold text-[#2A6DF4] hover:underline"
                  >
                    Akun → Akun Wali Murid
                  </button>
                  .
                </p>
              </div>
            </section>
          )}

          {/* SECTION 5: TEACHER & PARENT ACCOUNTS MANAGEMENT */}
          {activeTab === "accounts" && (
            <section className="mt-5 md3-card p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-2 border-b border-[var(--md-outline-variant)] pb-3">
                <button
                  type="button"
                  onClick={() => {
                    setAccountSubTab("teachers");
                    setAccountQuery("");
                  }}
                  className={`min-h-[36px] rounded-full px-4 text-xs font-bold transition ${
                    accountSubTab === "teachers"
                      ? "bg-[var(--md-primary)] text-[var(--md-on-primary)]"
                      : "border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-on-surface-variant)]"
                  }`}
                >
                  Akun Guru ({overview?.teachers.length ?? 0})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountSubTab("parents");
                    setAccountQuery("");
                  }}
                  className={`min-h-[36px] rounded-full px-4 text-xs font-bold transition ${
                    accountSubTab === "parents"
                      ? "bg-[var(--md-primary)] text-[var(--md-on-primary)]"
                      : "border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-on-surface-variant)]"
                  }`}
                >
                  Akun Wali Murid ({parentAccounts.length})
                </button>
              </div>

              {accountSubTab === "parents" ? (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <h3 className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
                        <KeyRound className="h-5 w-5 text-[var(--md-primary)]" />
                        Daftar Akun Wali Murid ({parentAccounts.length})
                      </h3>
                      <p className="mt-1 max-w-[68ch] text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                        Akun yang diaktivasi Wali Murid melalui aplikasi Android (1 akun = 1 anak). Gunakan <strong>Kelola Akun</strong> untuk mengubah username, mereset kata sandi, atau menghapus tautan NIS jika perlu aktivasi ulang.
                      </p>
                    </div>
                    <div className="flex w-full items-center gap-2 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 py-2 sm:w-72">
                      <Search className="h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)]" />
                      <input
                        value={accountQuery}
                        onChange={(e) => setAccountQuery(e.target.value)}
                        placeholder="Cari wali, anak, NIS, kelas..."
                        className="w-full bg-transparent text-xs outline-none"
                      />
                    </div>
                  </div>

                  {parentError && (
                    <div className="rounded-xl border border-[#EBC7CC] bg-[#F7E3E5] px-3 py-2 text-xs font-semibold text-[#8E2A3A]">
                      {parentError}
                    </div>
                  )}

                  {parentLoading ? (
                    <AdminTableSkeleton rows={4} cols={6} />
                  ) : (
                    <div className="overflow-x-auto rounded-2xl border border-[var(--md-outline-variant)]">
                      <table className="w-full min-w-[760px] text-left text-xs">
                        <thead className="bg-[var(--md-surface)] text-[11px] uppercase text-[var(--md-on-surface-variant)]">
                          <tr>
                            <th className="p-3 w-12">No</th>
                            <th className="p-3">Nama Wali</th>
                            <th className="p-3">Username / Email</th>
                            <th className="p-3">Anak &amp; Kelas</th>
                            <th className="p-3">Status Sandi</th>
                            <th className="p-3 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--md-outline-variant)] bg-[var(--md-surface)]">
                          {(() => {
                            const q = accountQuery.trim().toLowerCase();
                            const rows = parentAccounts.filter((p) => {
                              if (!q) return true;
                              return (
                                p.full_name.toLowerCase().includes(q) ||
                                p.username.toLowerCase().includes(q) ||
                                p.email.toLowerCase().includes(q) ||
                                p.student_name.toLowerCase().includes(q) ||
                                p.student_nis.toLowerCase().includes(q) ||
                                p.class_name.toLowerCase().includes(q)
                              );
                            });
                            if (rows.length === 0) {
                              return (
                                <tr>
                                  <td
                                    colSpan={6}
                                    className="p-6 text-center text-[var(--md-on-surface-variant)]"
                                  >
                                    Belum ada akun Wali Murid yang cocok.
                                  </td>
                                </tr>
                              );
                            }
                            return rows.map((p, idx) => (
                              <tr key={p.user_id}>
                                <td className="p-3 tabular-nums text-[var(--md-on-surface-variant)]">
                                  {idx + 1}
                                </td>
                                <td className="p-3">
                                  <div className="font-semibold">{p.full_name}</div>
                                  {p.phone_number && (
                                    <div className="mt-0.5 text-[10.5px] text-[var(--md-on-surface-variant)]">
                                      WA: {p.phone_number}
                                    </div>
                                  )}
                                </td>
                                <td className="p-3">
                                  <span className="rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-2.5 py-0.5 font-mono-code text-[11px] font-semibold">
                                    {p.username}
                                  </span>
                                  <div className="mt-0.5 text-[10.5px] text-[var(--md-on-surface-variant)]">
                                    {p.email}
                                  </div>
                                </td>
                                <td className="p-3">
                                  <div className="font-semibold text-[var(--md-primary)]">
                                    {p.student_name}
                                  </div>
                                  <div className="mt-0.5 text-[10.5px] text-[var(--md-on-surface-variant)]">
                                    NIS {p.student_nis} · Kelas {p.class_name}
                                    {!p.student_is_active ? " (Nonaktif)" : ""}
                                  </div>
                                </td>
                                <td className="p-3">
                                  {p.is_default_password ? (
                                    <span className="inline-flex rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-800">
                                      Reset Admin
                                    </span>
                                  ) : (
                                    <span className="inline-flex rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-800">
                                      Sandi Pribadi
                                    </span>
                                  )}
                                </td>
                                <td className="p-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => setEditingAccountParent(p)}
                                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3 text-[11px] font-semibold text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
                                  >
                                    <KeyRound className="h-3 w-3 text-[var(--md-primary)]" />
                                    Kelola Akun
                                  </button>
                                </td>
                              </tr>
                            ));
                          })()}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              ) : (
                <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h3 className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
                    <KeyRound className="h-5 w-5 text-[var(--md-primary)]" />
                    Daftar Akun Guru Terdaftar ({overview?.teachers.length ?? 0})
                  </h3>
                  <p className="mt-1 max-w-[68ch] text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                    Lihat username, email, peran, dan status kata sandi setiap guru. Demi keamanan, kata sandi lama di-hash oleh Supabase Auth sehingga tidak dapat ditampilkan — gunakan <strong>Kelola Akun</strong> untuk mengubah username atau me-reset kata sandi baru jika guru lupa.
                  </p>
                </div>

                <div className="flex w-full items-center gap-2 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 py-2 sm:w-72">
                  <Search className="h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)]" />
                  <input
                    value={accountQuery}
                    onChange={(e) => setAccountQuery(e.target.value)}
                    placeholder="Cari nama, username, email..."
                    className="w-full bg-transparent text-xs outline-none"
                  />
                </div>
              </div>

              {loading && !overview ? (
                <AdminTableSkeleton rows={5} cols={7} />
              ) : (
              <div className="overflow-x-auto rounded-2xl border border-[var(--md-outline-variant)]">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead className="bg-[var(--md-surface)] text-[11px] uppercase text-[var(--md-on-surface-variant)]">
                    <tr>
                      <th className="p-3 w-12">No</th>
                      <th className="p-3">Nama Guru</th>
                      <th className="p-3">Username Login</th>
                      <th className="p-3">Email</th>
                      <th className="p-3">Peran &amp; Kelas</th>
                      <th className="p-3">Status Sandi</th>
                      <th className="p-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--md-outline-variant)] bg-[var(--md-surface)]">
                    {(() => {
                      const q = accountQuery.trim().toLowerCase();
                      const rows = [...(overview?.teachers ?? [])]
                        .sort((a, b) =>
                          (b.teacher.created_at ?? "").localeCompare(
                            a.teacher.created_at ?? ""
                          )
                        )
                        .filter((item) => {
                          if (!q) return true;
                          const classesText = item.classes
                            .map((c) => formatTeacherClassLabel(c.teacherClass))
                            .join(" ")
                            .toLowerCase();
                          return (
                            item.teacher.name.toLowerCase().includes(q) ||
                            item.teacher.email_prefix.toLowerCase().includes(q) ||
                            item.teacher.email.toLowerCase().includes(q) ||
                            classesText.includes(q)
                          );
                        });
                      if (rows.length === 0) {
                        return (
                          <tr>
                            <td
                              colSpan={7}
                              className="p-6 text-center text-[var(--md-on-surface-variant)]"
                            >
                              Tidak ada akun guru yang cocok dengan pencarian.
                            </td>
                          </tr>
                        );
                      }
                      return rows.map((item, idx) => (
                        <tr key={item.teacher.id}>
                          <td className="p-3 tabular-nums text-[var(--md-on-surface-variant)]">
                            {idx + 1}
                          </td>
                          <td className="p-3">
                            <div className="font-semibold">{item.teacher.name}</div>
                            {item.teacher.created_at && (
                              <div className="mt-0.5 text-[10.5px] text-[var(--md-on-surface-variant)]">
                                Terdaftar:{" "}
                                {new Date(item.teacher.created_at).toLocaleDateString(
                                  "id-ID",
                                  {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                  }
                                )}
                              </div>
                            )}
                          </td>
                          <td className="p-3">
                            <span className="rounded-full bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] px-2.5 py-0.5 font-mono-code text-[11px] font-semibold">
                              {item.teacher.email_prefix}
                            </span>
                          </td>
                          <td className="p-3 text-[var(--md-on-surface-variant)]">
                            {item.teacher.email}
                          </td>
                          <td className="p-3">
                            <div className="font-semibold text-[var(--md-primary)]">
                              {ROLE_LABEL[item.teacher.role_type]}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[var(--md-on-surface-variant)]">
                              {item.classes.length > 0
                                ? item.classes
                                    .map((c) =>
                                      formatTeacherClassLabel(c.teacherClass)
                                    )
                                    .join(" · ")
                                : "Belum ada kelas"}
                            </div>
                          </td>
                          <td className="p-3">
                            {item.teacher.is_default_password ? (
                              <span className="inline-flex rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-800">
                                Default / Reset
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-800">
                                Sandi Pribadi
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-right">
                            <button
                              type="button"
                              onClick={() => setEditingAccountTeacher(item.teacher)}
                              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3 text-[11px] font-semibold text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
                            >
                              <KeyRound className="h-3 w-3 text-[var(--md-primary)]" />
                              Kelola Akun
                            </button>
                          </td>
                        </tr>
                      ));
                    })()}
                  </tbody>
                </table>
              </div>
              )}
                </>
              )}
            </section>
          )}
          </div>
        </main>

      {detailParent && (
        <AdminParentDetailModal
          key={detailParent.user_id}
          parent={detailParent}
          onClose={() => setDetailParent(null)}
          onOpenCredentialsInAccounts={(target) => {
            setDetailParent(null);
            setAccountSubTab("parents");
            setActiveTab("accounts");
            setEditingAccountParent(target);
          }}
        />
      )}

      {editingAccountParent && (
        <AdminParentAccountModal
          key={editingAccountParent.user_id}
          parent={editingAccountParent}
          onClose={() => setEditingAccountParent(null)}
          onSaved={(msg) => {
            setNotice(msg);
            loadParentAccounts();
          }}
        />
      )}

      {editingAccountTeacher && (
        <AdminTeacherAccountModal
          key={editingAccountTeacher.id}
          teacher={editingAccountTeacher}
          onClose={() => setEditingAccountTeacher(null)}
          onSaved={(msg) => {
            setNotice(msg);
            setRefreshTick((t) => t + 1);
          }}
        />
      )}

      {studentModalOpen && (
        <AdminStudentModal
          key={`${studentModalMode}-${editingStudent?.id ?? "new"}-${activeSchoolClass?.schoolClass.id ?? ""}`}
          open={studentModalOpen}
          mode={studentModalMode}
          activeClass={activeSchoolClass}
          allClasses={overview?.schoolClassesOverview ?? []}
          student={editingStudent}
          onClose={() => setStudentModalOpen(false)}
          onCompleted={(msg) => {
            setStudentModalOpen(false);
            setNotice(msg);
            setRefreshTick((t) => t + 1);
          }}
        />
      )}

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
