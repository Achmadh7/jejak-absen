"use client";

import {
  ArrowRightLeft,
  BarChart3,
  BookOpen,
  Database,
  Eye,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  KeyRound,
  Menu,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  UserMinus,
  Users,
  UsersRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminSidebar } from "@/components/AdminSidebar";
import {
  AdminOverviewSkeleton,
  AdminParentDirectorySkeleton,
  AdminTableSkeleton,
  AdminTeacherDetailSkeleton,
  AdminTeacherListSkeleton,
} from "@/components/AdminSkeletons";
import { SegmentedClipTabs } from "@/components/SegmentedClipTabs";
import {
  CouiDatePicker,
  CouiEmptyState,
  CouiSelect,
  CouiTopTips,
} from "@/components/CouiPrimitives";
import {
  AdminStudentModal,
  type AdminStudentModalMode,
} from "@/components/AdminStudentModal";
import { AdminAnnouncementsPanel } from "@/components/AdminAnnouncementsPanel";
import { AdminParentAccountModal } from "@/components/AdminParentAccountModal";
import { AdminParentDetailModal } from "@/components/AdminParentDetailModal";
import { AdminTeacherAccountModal } from "@/components/AdminTeacherAccountModal";
import { AdminTeacherClassesModal } from "@/components/AdminTeacherClassesModal";
import { AttendanceTrafficChart } from "@/components/AttendanceTrafficChart";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import { LiveClock } from "@/components/LiveClock";
import { useAutoSync } from "@/hooks/useAutoSyncTick";
import {
  formatTeacherClassLabel,
  getDateStringInTimeZone,
  STATUS_LABELS,
} from "@/lib/attendance-rules";
import { splitClassesByContext } from "@/lib/teacher-role-sync";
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
  I: "bg-violet-100 text-violet-900 border-violet-300",
  A: "bg-rose-100 text-rose-900 border-rose-300",
};

const SHORT_DATE_ID_FMT = new Intl.DateTimeFormat("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

function formatShortDateId(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return isoDate;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0));
  return SHORT_DATE_ID_FMT.format(d);
}

const TAB_ORDER: ReadonlyArray<AdminSectionTab> = [
  "overview",
  "teachers",
  "classes",
  "parents",
  "export",
  "accounts",
];

export default function AdminDashboardPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminSectionTab>("overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setIsScrolled(window.scrollY > 10);
    });
    function onScroll() {
      setIsScrolled(window.scrollY > 10);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
  const [tabDirection, setTabDirection] = useState<1 | -1>(1);
  const handleSelectTab = useCallback((nextTab: AdminSectionTab) => {
    setActiveTab((prev) => {
      if (prev === nextTab) return prev;
      setTabDirection(
        TAB_ORDER.indexOf(nextTab) >= TAB_ORDER.indexOf(prev) ? 1 : -1
      );
      return nextTab;
    });
  }, []);
  const [dateStr, setDateStr] = useState(() =>
    getDateStringInTimeZone(new Date())
  );
  const [recapStartDate, setRecapStartDate] = useState(
    () => `${getDateStringInTimeZone(new Date()).slice(0, 7)}-01`
  );
  const [recapEndDate, setRecapEndDate] = useState(() =>
    getDateStringInTimeZone(new Date())
  );
  const [recapTeacherId, setRecapTeacherId] = useState("");
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(7);
  const [refreshTick, setRefreshTick] = useState(0);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [overview, setOverview] = useState<OverviewPayload | null>(null);

  const [roleFilter, setRoleFilter] = useState<
    "ALL" | "HOMEROOM" | "SUBJECT" | "BOTH"
  >("ALL");
  const [accountRoleFilter, setAccountRoleFilter] = useState<
    "ALL" | "HOMEROOM" | "SUBJECT" | "BOTH"
  >("ALL");
  const [managingClassesTeacherId, setManagingClassesTeacherId] = useState<
    string | null
  >(null);
  const [teacherQuery, setTeacherQuery] = useState("");
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");

  const [selectedSchoolClassId, setSelectedSchoolClassId] = useState("");
  const [classRosterQuery, setClassRosterQuery] = useState("");

  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<TeacherAttendanceDetail | null>(null);
  const detailCacheRef = useRef<Map<string, TeacherAttendanceDetail>>(new Map());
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

    const cacheKey = `${selectedTeacherId}:${selectedClassId}:${dateStr}`;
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
          detailCacheRef.current.set(cacheKey, json);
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
      if (roleFilter !== "ALL" && item.teacher.role_type !== roleFilter) {
        return false;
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

  const managingClassesItem = useMemo(() => {
    if (!overview || !managingClassesTeacherId) return null;
    return (
      overview.teachers.find(
        (t) => t.teacher.id === managingClassesTeacherId
      ) ?? null
    );
  }, [overview, managingClassesTeacherId]);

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

  function applyDetailSelection(
    teacherId: string,
    classId: string,
    nextDate = dateStr
  ) {
    if (!teacherId || !classId) {
      setDetail(null);
      setDetailLoading(false);
      return;
    }
    const cached = detailCacheRef.current.get(
      `${teacherId}:${classId}:${nextDate}`
    );
    if (cached) {
      setDetail(cached);
      setDetailLoading(false);
    } else {
      setDetailLoading(true);
    }
  }

  function handleSelectTeacher(
    item: AdminTeacherOverviewItem,
    jumpToTeachersTab = false
  ) {
    const defaultClassId = item.classes[0]?.teacherClass.id ?? "";
    if (jumpToTeachersTab) {
      setActiveTab("teachers");
    }
    if (
      item.teacher.id === selectedTeacherId &&
      defaultClassId === selectedClassId
    ) {
      return;
    }
    setSelectedTeacherId(item.teacher.id);
    setSelectedClassId(defaultClassId);
    applyDetailSelection(item.teacher.id, defaultClassId);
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
      applyDetailSelection(selectedTeacherId, selectedClassId, nextDate);
    }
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

  const effectiveRecapTeacherId =
    recapTeacherId || selectedTeacherId || overview?.teachers[0]?.teacher.id || "";
  const recapRangeMs =
    recapStartDate && recapEndDate
      ? Date.parse(`${recapEndDate}T00:00:00Z`) -
        Date.parse(`${recapStartDate}T00:00:00Z`)
      : Number.NaN;
  const recapDayCount = Number.isFinite(recapRangeMs)
    ? Math.floor(recapRangeMs / 86_400_000) + 1
    : 0;
  const recapRangeError = !recapStartDate || !recapEndDate
    ? "Pilih tanggal mulai dan tanggal selesai."
    : recapDayCount <= 0
      ? "Tanggal mulai tidak boleh lebih besar dari tanggal selesai."
      : recapDayCount > 366
        ? "Rentang tanggal maksimal 366 hari."
        : null;

  const fullAllTeachersExcelUrl = !recapRangeError
    ? `/api/admin/export/excel?scope=ALL_TEACHERS&startDate=${encodeURIComponent(recapStartDate)}&endDate=${encodeURIComponent(recapEndDate)}`
    : null;
  const fullAllTeachersPdfUrl = !recapRangeError
    ? `/api/admin/export/pdf?scope=ALL_TEACHERS&startDate=${encodeURIComponent(recapStartDate)}&endDate=${encodeURIComponent(recapEndDate)}`
    : null;
  const fullOneTeacherExcelUrl =
    !recapRangeError && effectiveRecapTeacherId
      ? `/api/admin/export/excel?scope=TEACHER_FULL&teacherId=${encodeURIComponent(effectiveRecapTeacherId)}&startDate=${encodeURIComponent(recapStartDate)}&endDate=${encodeURIComponent(recapEndDate)}`
      : null;
  const fullOneTeacherPdfUrl =
    !recapRangeError && effectiveRecapTeacherId
      ? `/api/admin/export/pdf?scope=TEACHER_FULL&teacherId=${encodeURIComponent(effectiveRecapTeacherId)}&startDate=${encodeURIComponent(recapStartDate)}&endDate=${encodeURIComponent(recapEndDate)}`
      : null;

  function applyRecapPreset(daysBack: number | "month") {
    if (daysBack === "month") {
      setRecapStartDate(`${dateStr.slice(0, 7)}-01`);
      setRecapEndDate(dateStr);
      return;
    }
    const base = new Date(`${dateStr}T00:00:00Z`);
    base.setUTCDate(base.getUTCDate() - daysBack);
    setRecapStartDate(base.toISOString().slice(0, 10));
    setRecapEndDate(dateStr);
  }

  return (
    <div className="jh-admin flex min-h-screen gap-3 overflow-x-clip bg-[var(--md-surface)] p-3 text-[var(--md-on-surface)] md:gap-4">
      <AdminSidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileDrawerOpen}
        onCloseMobile={() => setMobileDrawerOpen(false)}
        returnFocusRef={mobileMenuTriggerRef}
        counts={{
          teachers: overview?.teachers.length ?? 0,
          classes: overview?.schoolClassesOverview.length ?? 0,
          parents: parentAccounts.length,
          accounts: (overview?.teachers.length ?? 0) + parentAccounts.length,
        }}
        username={overview?.admin.username ?? "admin"}
        fullName={overview?.admin.full_name ?? "Admin Sekolah"}
        schoolName={overview?.admin.school_name ?? "SDS KUSUMA BANGSA II"}
        onOpenChangePassword={() => setPwOpen(true)}
        onLogout={handleLogout}
      />

      <main className="min-w-0 flex-1 pb-8">
        <div className="mx-auto w-full max-w-[1320px] space-y-4 px-0.5 py-0.5 md:px-1 md:py-1">
          <header
            className={`sticky top-3 z-30 flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[var(--coui-glass-border)] px-4 py-3 transition-[background-color,box-shadow,backdrop-filter] duration-200 sm:px-5 ${
              isScrolled
                ? "bg-[var(--coui-glass-bar)] shadow-[0_12px_30px_-14px_rgba(17,24,39,0.18)] backdrop-blur-xl backdrop-saturate-150"
                : "bg-[var(--md-surface-container)] shadow-[var(--coui-card-shadow)]"
            }`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <button
                ref={mobileMenuTriggerRef}
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-expanded={mobileDrawerOpen}
                aria-label="Buka menu navigasi"
                className="jh-press grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-on-surface)] md:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-[18px] font-bold leading-tight tracking-[-0.02em] sm:text-[21px]">
                  {activeTab === "overview" && "Kehadiran sekolah hari ini"}
                  {activeTab === "teachers" && "Data absen dari setiap guru"}
                  {activeTab === "classes" && "Semua kelas beserta nama siswa"}
                  {activeTab === "parents" &&
                    "Daftar wali murid beserta data anak"}
                  {activeTab === "export" && "Unduh laporan Excel & PDF"}
                  {activeTab === "accounts" && "Kelola akun guru & wali murid"}
                </h1>
                <p className="mt-0.5 hidden text-xs leading-snug text-[var(--md-on-surface-variant)] sm:block">
                  {activeTab === "overview" &&
                    "Pantau capaian presensi seluruh rombel, aktivitas guru, dan siswa yang belum tercatat."}
                  {activeTab === "teachers" &&
                    "Rekaman scan barcode & input manual dari aplikasi Android, terisolasi per guru."}
                  {activeTab === "classes" &&
                    "Direktori rombel, wali kelas, guru bidang, dan daftar siswa dengan barcode statis."}
                  {activeTab === "parents" &&
                    "Cek nama wali murid, nomor WhatsApp, dan relasi anak per kelas."}
                  {activeTab === "export" &&
                    "Unduh rekap harian seluruh sekolah atau rekap bulanan per guru."}
                  {activeTab === "accounts" &&
                    "Ubah username, reset kata sandi, atau hapus tautan NIS untuk akun guru dan wali murid."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center rounded-[12px] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-1 py-0.5">
              <CouiDatePicker
                value={dateStr}
                onChange={handleDateChange}
                ariaLabel="Pilih tanggal rekap"
                compact
                plain
                formatDisplay={formatShortDateId}
                align="right"
              />
              <span
                aria-hidden="true"
                className="mx-0.5 hidden h-5 w-px bg-[var(--md-outline-variant)] sm:block"
              />
              <LiveClock plain />
            </div>
          </header>

            {notice && (
              <CouiTopTips
                tone="ok"
                message={notice}
                onClose={() => setNotice(null)}
                className="mt-4"
              />
            )}

            {errorMsg && (
              <CouiTopTips
                tone="danger"
                message={errorMsg}
                onClose={() => setErrorMsg(null)}
                className="mt-4"
              />
            )}

            <div
              key={activeTab}
              className={
                tabDirection >= 0 ? "jh-tab-panel-right" : "jh-tab-panel-left"
              }
            >
            {activeTab === "overview" && loading && !overview ? (
              <AdminOverviewSkeleton />
            ) : activeTab === "overview" && (
              <div className="mt-5 space-y-5">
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
                  <p className="mt-2.5 text-[28px] font-bold leading-none tabular-nums">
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
                  <p className="mt-2.5 text-[28px] font-bold leading-none tabular-nums">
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
                  <p className="mt-2.5 text-[28px] font-bold leading-none tabular-nums">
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
                  <p className="mt-2.5 text-[28px] font-bold leading-none tabular-nums text-[var(--md-primary)]">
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
                  <p className="mt-2.5 text-[28px] font-bold leading-none tabular-nums text-emerald-700">
                    {schoolAttendanceRate}%
                  </p>
                  <p className="mt-2.5 text-[11px] text-[var(--md-on-surface-variant)]">
                    Rasio Hadir pada {dateStr}
                  </p>
                </article>
              </section>

              <AttendanceTrafficChart
                trafficSeries={overview?.trafficSeries ?? []}
                schoolClassesOverview={overview?.schoolClassesOverview ?? []}
                rangeDays={rangeDays}
                onRangeChange={handleRangeChange}
                onSelectClass={handleSelectClassFromChart}
              />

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
                      className="jh-press min-h-[36px] rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-4 text-xs font-semibold hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
                    >
                      Lihat Direktori Guru
                    </button>
                  </div>

                  <div className="overflow-x-auto rounded-2xl border border-[var(--md-outline-variant)]">
                    <table className="w-full min-w-[760px] text-left text-xs">
                      <thead className="bg-[var(--md-surface)] text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--md-on-surface-variant)]">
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
                                className="jh-press min-h-[34px] rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 text-[11.5px] font-semibold hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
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

          {activeTab === "teachers" && (
            (overview?.teachers.length ?? 0) === 0 && !loading ? (
              <section className="mt-4">
                <CouiEmptyState
                  icon={<Users className="h-5 w-5" aria-hidden="true" />}
                  title="Belum ada akun guru terdaftar"
                  description="Guru mendaftar mandiri lewat aplikasi Android Jejak Absen memakai kode pendaftaran sekolah. Setelah aktif, rekaman scan dan input manual mereka tampil otomatis di sini."
                />
              </section>
            ) : (
              <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[310px_minmax(0,1fr)]">
                {/* Left pane: compact teacher list */}
                <div className="md3-card flex min-w-0 flex-col overflow-hidden lg:max-h-[calc(100vh-148px)]">
                  <div className="space-y-2.5 border-b border-[var(--md-outline-variant)] p-3.5">
                    <label className="flex min-h-[40px] w-full items-center gap-2 rounded-[10px] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 focus-within:border-[var(--md-primary)] focus-within:ring-2 focus-within:ring-[var(--md-primary)]/15">
                      <span className="sr-only">Cari nama guru atau kelas</span>
                      <Search
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)]"
                      />
                      <input
                        value={teacherQuery}
                        onChange={(e) => setTeacherQuery(e.target.value)}
                        placeholder="Cari nama guru atau kelas..."
                        className="w-full bg-transparent text-xs text-[var(--md-on-surface)] focus:outline-none focus-visible:outline-none placeholder:text-[var(--md-on-surface-variant)]/85"
                      />
                    </label>

                    <div
                      role="tablist"
                      aria-label="Filter peran guru"
                      className="flex items-center gap-1 overflow-x-auto pb-0.5"
                    >
                      {(
                        [
                          { key: "ALL", label: `Semua (${overview?.teachers.length ?? 0})` },
                          {
                            key: "HOMEROOM",
                            label: `Wali (${(overview?.teachers ?? []).filter((t) => t.teacher.role_type === "HOMEROOM").length})`,
                          },
                          {
                            key: "SUBJECT",
                            label: `Bidang (${(overview?.teachers ?? []).filter((t) => t.teacher.role_type === "SUBJECT").length})`,
                          },
                          {
                            key: "BOTH",
                            label: `Rangkap (${(overview?.teachers ?? []).filter((t) => t.teacher.role_type === "BOTH").length})`,
                          },
                        ] as const
                      ).map((tab) => {
                        const active = roleFilter === tab.key;
                        return (
                          <button
                            key={tab.key}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setRoleFilter(tab.key)}
                            className={`jh-press shrink-0 whitespace-nowrap rounded-[7px] px-2.5 py-1.5 text-[11.5px] font-semibold tabular-nums transition-colors ${
                              active
                                ? "bg-[var(--md-on-surface)] text-white"
                                : "text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface)] hover:text-[var(--md-on-surface)]"
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {loading && !overview ? (
                    <div className="p-3.5">
                      <AdminTeacherListSkeleton rows={4} />
                    </div>
                  ) : filteredTeachers.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-5 py-10 text-center">
                      <Search
                        aria-hidden="true"
                        className="h-5 w-5 text-[var(--md-on-surface-variant)]"
                      />
                      <p className="text-xs font-semibold text-[var(--md-on-surface)]">
                        Tidak ada guru yang cocok
                      </p>
                      <p className="text-[11.5px] text-[var(--md-on-surface-variant)]">
                        Ubah filter peran atau kata kunci pencarian.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setRoleFilter("ALL");
                          setTeacherQuery("");
                        }}
                        className="jh-press mt-1 inline-flex min-h-[36px] items-center rounded-[10px] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
                      >
                        Reset Filter
                      </button>
                    </div>
                  ) : (
                    <div className="coui-scroll max-h-[300px] flex-1 divide-y divide-[var(--md-outline-variant)]/70 overflow-y-auto lg:max-h-none">
                      {filteredTeachers.map((item) => {
                        const isSelected = selectedTeacherId === item.teacher.id;
                        const pct =
                          item.totals.totalStudents > 0
                            ? Math.round(
                                (item.totals.recordedCount /
                                  item.totals.totalStudents) *
                                  100
                              )
                            : 0;
                        const shortRole =
                          item.teacher.role_type === "BOTH"
                            ? "Wali & Bidang"
                            : ROLE_LABEL[item.teacher.role_type];

                        return (
                          <button
                            key={item.teacher.id}
                            type="button"
                            onClick={() => handleSelectTeacher(item, false)}
                            aria-current={isSelected ? "true" : undefined}
                            className={`relative flex w-full min-w-0 items-center justify-between gap-3 px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--md-primary)] ${
                              isSelected
                                ? "bg-[#FFF5F5] before:absolute before:bottom-2 before:left-0 before:top-2 before:w-[3px] before:rounded-r before:bg-[var(--md-primary)]"
                                : "hover:bg-[var(--md-surface)]/80"
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <p
                                className={`truncate text-[13px] font-semibold leading-snug ${
                                  isSelected
                                    ? "text-[var(--md-on-primary-container)]"
                                    : "text-[var(--md-on-surface)]"
                                }`}
                              >
                                {item.teacher.name}
                              </p>
                              <p className="mt-0.5 truncate text-[11.5px] font-medium text-[var(--md-on-surface-variant)]">
                                {shortRole}
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <p
                                title={
                                  item.teacher.role_type === "BOTH" &&
                                  item.classes.length > 1
                                    ? `Total siswa tercatat dari gabungan ${item.classes.length} kelas (Wali Kelas + Bidang)`
                                    : "Siswa tercatat dari total siswa yang diampu"
                                }
                                className={`text-xs font-bold tabular-nums ${
                                  isSelected
                                    ? "text-[var(--md-on-primary-container)]"
                                    : "text-[var(--md-secondary)]"
                                }`}
                              >
                                {item.totals.recordedCount}/{item.totals.totalStudents}
                              </p>
                              <div className="ml-auto mt-1.5 h-1 w-12 overflow-hidden rounded-full bg-[var(--md-outline-variant)]">
                                <div
                                  className={`h-full rounded-full ${
                                    item.totals.recordedCount === 0
                                      ? "bg-transparent"
                                      : "bg-[var(--md-primary)]"
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Right pane: selected teacher detail immediately above the fold */}
                <div className="md3-card flex min-w-0 flex-col overflow-hidden">
                  {!selectedTeacherItem ? (
                    <div className="flex flex-1 items-center justify-center px-6 py-16 text-center">
                      <p className="max-w-sm text-sm text-[var(--md-on-surface-variant)]">
                        Pilih salah satu guru di daftar samping untuk melihat rekaman scan barcode dan input manual dari aplikasinya.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-3 pt-4 sm:px-6 sm:pt-5">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h2 className="text-xl font-bold tracking-tight text-[var(--md-on-surface)]">
                              {selectedTeacherItem.teacher.name}
                            </h2>
                            <span className="inline-flex items-center rounded-[6px] bg-[var(--md-secondary-container)] px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--md-secondary)]">
                              {ROLE_LABEL[selectedTeacherItem.teacher.role_type]}
                            </span>
                          </div>
                          <p className="mt-1 text-xs tabular-nums text-[var(--md-on-surface-variant)]">
                            @{selectedTeacherItem.teacher.email_prefix} ·{" "}
                            {selectedTeacherItem.classes.length} kelas diampu ·{" "}
                            {formatShortDateId(dateStr)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setManagingClassesTeacherId(
                              selectedTeacherItem.teacher.id
                            )
                          }
                          className="jh-press inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-[10px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3.5 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
                        >
                          <GraduationCap className="h-4 w-4" aria-hidden="true" />
                          Atur Kelas &amp; Peran
                        </button>
                      </div>

                      {(() => {
                        const allSessions = selectedTeacherItem.classes.map((c) => ({
                          ...c,
                          context_type: c.teacherClass.context_type,
                        }));
                        const grouped = splitClassesByContext(allSessions);
                        const ordered = [...grouped.homeroom, ...grouped.subject];
                        const hasBoth =
                          grouped.homeroom.length > 0 && grouped.subject.length > 0;
                        return (
                          <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--md-outline-variant)] px-5 sm:px-6">
                            {ordered.map(({ teacherClass, summary }) => {
                              const active = selectedClassId === teacherClass.id;
                              const baseLabel = formatTeacherClassLabel(teacherClass)
                                .replace(/^Bidang\s+/i, "")
                                .replace(/:\s*/, " · ");
                              const label =
                                hasBoth && teacherClass.context_type === "HOMEROOM"
                                  ? `Wali · ${baseLabel}`
                                  : baseLabel;
                              return (
                                <button
                                  key={teacherClass.id}
                                  type="button"
                                  onClick={() => {
                                    if (teacherClass.id !== selectedClassId) {
                                      setSelectedClassId(teacherClass.id);
                                      applyDetailSelection(
                                        selectedTeacherId,
                                        teacherClass.id
                                      );
                                    }
                                  }}
                                  className={`jh-press -mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 text-xs font-semibold tabular-nums transition-colors ${
                                    active
                                      ? "border-[var(--md-primary)] text-[var(--md-primary)]"
                                      : "border-transparent text-[var(--md-on-surface-variant)] hover:text-[var(--md-on-surface)]"
                                  }`}
                                >
                                  {label} ({summary.recordedCount}/
                                  {summary.totalStudents})
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}

                      {detailLoading || !detail ? (
                        <div className="p-5 sm:p-6">
                          <AdminTeacherDetailSkeleton />
                        </div>
                      ) : (
                        <div className="flex flex-1 flex-col">
                          <div className="grid grid-cols-2 gap-y-3 border-b border-[var(--md-outline-variant)]/80 px-5 py-3.5 sm:grid-cols-5 sm:divide-x sm:divide-[var(--md-outline-variant)]/80 sm:px-6">
                            <div className="sm:pr-4">
                              <p className="text-[11.5px] font-semibold text-[var(--md-on-surface-variant)]">
                                Hadir
                              </p>
                              <p className="mt-0.5 text-2xl font-bold leading-tight tabular-nums text-[#046C4E]">
                                {detail.summary.hadirCount}
                              </p>
                            </div>
                            <div className="sm:px-4">
                              <p className="text-[11.5px] font-semibold text-[var(--md-on-surface-variant)]">
                                Sakit
                              </p>
                              <p className="mt-0.5 text-2xl font-bold leading-tight tabular-nums text-[#075985]">
                                {detail.summary.sakitCount}
                              </p>
                            </div>
                            <div className="sm:px-4">
                              <p className="text-[11.5px] font-semibold text-[var(--md-on-surface-variant)]">
                                Izin
                              </p>
                              <p className="mt-0.5 text-2xl font-bold leading-tight tabular-nums text-[#5B21B6]">
                                {detail.summary.izinCount}
                              </p>
                            </div>
                            <div className="sm:px-4">
                              <p className="text-[11.5px] font-semibold text-[var(--md-on-surface-variant)]">
                                Alpa
                              </p>
                              <p className="mt-0.5 text-2xl font-bold leading-tight tabular-nums text-[#9F1239]">
                                {detail.summary.alpaCount}
                              </p>
                            </div>
                            <div className="col-span-2 sm:col-span-1 sm:pl-4">
                              <p className="text-[11.5px] font-semibold text-[var(--md-on-surface-variant)]">
                                Belum Scan
                              </p>
                              <p className="mt-0.5 text-2xl font-bold leading-tight tabular-nums text-[var(--md-on-surface)]">
                                {detail.summary.unrecordedCount}
                              </p>
                            </div>
                          </div>

                          {detail.entries.length > 0 &&
                            detail.summary.recordedCount === 0 && (
                              <div className="mx-5 mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-[var(--md-surface)] px-3.5 py-2.5 text-xs text-[var(--md-on-surface-variant)] sm:mx-6">
                                <span>
                                  Belum ada scan barcode atau input manual pada kelas{" "}
                                  <strong className="font-semibold text-[var(--md-on-surface)]">
                                    {detail.teacherClass.class_name}
                                  </strong>{" "}
                                  tanggal {formatShortDateId(dateStr)}.
                                </span>
                                <span className="shrink-0 font-semibold tabular-nums text-[var(--md-secondary)]">
                                  0 / {detail.entries.length} tercatat
                                </span>
                              </div>
                            )}

                          <div className="divide-y divide-[var(--md-outline-variant)]/70 px-4 py-2 sm:hidden">
                            {detail.entries.length === 0 ? (
                              <p className="py-10 text-center text-xs text-[var(--md-on-surface-variant)]">
                                Belum ada siswa terdaftar pada kelas{" "}
                                {detail.teacherClass.class_name}.
                              </p>
                            ) : (
                              detail.entries.map(({ student, log }, idx) => {
                                const timeText = log
                                  ? new Intl.DateTimeFormat("id-ID", {
                                      timeZone: "Asia/Jakarta",
                                      hour: "2-digit",
                                      minute: "2-digit",
                                      hour12: false,
                                    }).format(new Date(log.recorded_at))
                                  : "-";
                                return (
                                  <div key={student.id} className="py-3">
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <p className="truncate text-[13px] font-semibold text-[var(--md-on-surface)]">
                                          {idx + 1}. {student.full_name}
                                        </p>
                                        <p className="mt-0.5 text-[11.5px] tabular-nums text-[var(--md-on-surface-variant)]">
                                          NIS {student.nis}
                                          {log
                                            ? ` · ${log.input_method === "BARCODE_SCAN" ? "Scan" : "Manual"} ${timeText} WIB`
                                            : " · Belum ada catatan waktu"}
                                        </p>
                                      </div>
                                      {log ? (
                                        <span
                                          className={`inline-flex shrink-0 whitespace-nowrap rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[log.status]}`}
                                        >
                                          {STATUS_LABELS[log.status]}
                                        </span>
                                      ) : (
                                        <span className="inline-flex shrink-0 whitespace-nowrap rounded-md bg-[var(--md-secondary-container)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--md-on-surface-variant)]">
                                          Belum Discan
                                        </span>
                                      )}
                                    </div>
                                    {log?.note && (
                                      <p className="mt-1.5 break-words text-xs text-[var(--md-on-surface)]">
                                        {log.note}
                                      </p>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>

                          <div className="hidden p-5 pt-3.5 sm:block sm:px-6 sm:pb-6">
                            <div className="overflow-x-auto rounded-[12px] border border-[var(--md-outline-variant)]">
                              <table className="w-full min-w-[560px] table-auto text-left text-[13px]">
                                <thead className="border-b border-[var(--md-outline-variant)] bg-[#FAFBFC] text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--md-on-surface-variant)]">
                                  <tr>
                                    <th className="w-12 whitespace-nowrap px-3.5 py-2.5 text-center">No</th>
                                    <th className="whitespace-nowrap px-3.5 py-2.5">NIS</th>
                                    <th className="px-3.5 py-2.5">Nama Siswa</th>
                                    <th className="whitespace-nowrap px-3.5 py-2.5">Status</th>
                                    <th className="whitespace-nowrap px-3.5 py-2.5">Metode / Waktu</th>
                                    <th className="min-w-[120px] px-3.5 py-2.5">Catatan</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[var(--md-outline-variant)]/70 bg-[var(--md-surface-container)]">
                                  {detail.entries.length === 0 ? (
                                    <tr>
                                      <td
                                        colSpan={6}
                                        className="px-6 py-10 text-center text-xs text-[var(--md-on-surface-variant)]"
                                      >
                                        Belum ada siswa terdaftar pada kelas{" "}
                                        {detail.teacherClass.class_name}.
                                      </td>
                                    </tr>
                                  ) : (
                                    detail.entries.map(({ student, log }, idx) => {
                                      const timeText = log
                                        ? new Intl.DateTimeFormat("id-ID", {
                                            timeZone: "Asia/Jakarta",
                                            hour: "2-digit",
                                            minute: "2-digit",
                                            hour12: false,
                                          }).format(new Date(log.recorded_at))
                                        : "-";

                                      return (
                                        <tr
                                          key={student.id}
                                          className="transition-colors hover:bg-[var(--md-surface)]/70"
                                        >
                                          <td className="whitespace-nowrap px-3.5 py-3 text-center tabular-nums text-[var(--md-on-surface-variant)]">
                                            {idx + 1}
                                          </td>
                                          <td className="whitespace-nowrap px-3.5 py-3 font-mono-code text-xs text-[var(--md-on-surface-variant)]">
                                            {student.nis}
                                          </td>
                                          <td className="max-w-[240px] truncate px-3.5 py-3 font-semibold text-[var(--md-on-surface)]">
                                            {student.full_name}
                                          </td>
                                          <td className="whitespace-nowrap px-3.5 py-3">
                                            {log ? (
                                              <span
                                                className={`inline-flex whitespace-nowrap rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE[log.status]}`}
                                              >
                                                {STATUS_LABELS[log.status]}
                                              </span>
                                            ) : (
                                              <span className="inline-flex whitespace-nowrap rounded-md bg-[var(--md-secondary-container)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--md-on-surface-variant)]">
                                                Belum Discan
                                              </span>
                                            )}
                                          </td>
                                          <td className="whitespace-nowrap px-3.5 py-3 text-xs tabular-nums text-[var(--md-on-surface-variant)]">
                                            {log
                                              ? `${log.input_method === "BARCODE_SCAN" ? "Scan" : "Manual"} · ${timeText} WIB`
                                              : "-"}
                                          </td>
                                          <td className="px-3.5 py-3 text-xs text-[var(--md-on-surface-variant)]">
                                            {log?.note || "-"}
                                          </td>
                                        </tr>
                                      );
                                    })
                                  )}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </section>
            )
          )}

          {activeTab === "classes" && (
            <section className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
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
                          className="jh-press inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--md-primary)] px-4 text-xs font-semibold text-[var(--md-on-primary)] transition hover:opacity-90"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Tambah Siswa
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setShowInactiveStudents((prev) => !prev)
                          }
                          className={`jh-press inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition ${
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
                          (() => {
                            const roleCounts = new Map<string, number>();
                            for (const row of activeSchoolClass.assignedTeachers) {
                              roleCounts.set(
                                row.teacherId,
                                (roleCounts.get(row.teacherId) ?? 0) + 1
                              );
                            }
                            return activeSchoolClass.assignedTeachers.map(
                              (t, idx) => (
                                <span
                                  key={`${t.teacherId}-${t.contextType}-${idx}`}
                                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-2.5 py-1 text-xs"
                                >
                                  <strong className="text-[var(--md-primary)]">
                                    {t.contextType === "HOMEROOM"
                                      ? "Wali Kelas"
                                      : t.subjectName || "Guru Bidang"}
                                    :
                                  </strong>
                                  <span>{t.teacherName}</span>
                                  {(roleCounts.get(t.teacherId) ?? 0) > 1 && (
                                    <span className="rounded-full bg-[var(--md-primary-container)] px-2 py-0.5 text-[10px] font-semibold text-[var(--md-on-primary-container)]">
                                      rangkap
                                    </span>
                                  )}
                                </span>
                              )
                            );
                          })()
                        )}
                      </div>
                    </div>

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
                                        <span className="mt-1 inline-flex rounded-md border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-2 py-0.5 text-[10px] font-medium text-[var(--md-on-surface-variant)]">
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
                                        className="mt-1 inline-flex items-center gap-1 rounded-full border border-[var(--coui-glass-border)] bg-[var(--md-primary-container)] px-2 py-0.5 text-[10px] font-semibold text-[var(--md-on-primary-container)] transition hover:brightness-95"
                                      >
                                        <UsersRound className="h-2.5 w-2.5" />
                                        Akun: {linkedParent.username}
                                      </button>
                                    );
                                  })()}
                                </td>
                                <td className="p-3 text-right">
                                  <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] p-0.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openStudentModal("edit", student)
                                      }
                                      title="Edit data siswa"
                                      className="inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[var(--md-on-surface)] transition hover:bg-[var(--md-surface)]"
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
                                      className="inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[var(--md-on-surface)] transition hover:bg-[var(--md-surface)]"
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
                                      className="inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-50"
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
                      <div className="mt-4 rounded-[20px] bg-[var(--md-surface)] p-4">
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
                                    <span className="ml-1 rounded-full border border-[var(--jh-danger-line)] bg-[var(--jh-danger-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--jh-danger-fg)]">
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

          {activeTab === "export" &&
            (() => {
              const hasTeachers = (overview?.teachers ?? []).length > 0;
              const activeDayNum = Number(dateStr.slice(8, 10));
              const utcDate =
                activeYearNum > 0 && activeMonthNum > 0 && activeDayNum > 0
                  ? new Date(Date.UTC(activeYearNum, activeMonthNum - 1, activeDayNum))
                  : null;
              const exportDateLabel = utcDate
                ? new Intl.DateTimeFormat("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    timeZone: "UTC",
                  }).format(utcDate)
                : dateStr;
              const exportMonthLabel = utcDate
                ? new Intl.DateTimeFormat("id-ID", {
                    month: "long",
                    year: "numeric",
                    timeZone: "UTC",
                  }).format(utcDate)
                : `${String(activeMonthNum).padStart(2, "0")}/${activeYearNum}`;
              const hasTeacherClasses =
                (selectedTeacherItem?.classes ?? []).length > 0;
              const canDownloadTeacher = Boolean(
                teacherExcelUrl && teacherPdfUrl
              );
              const primaryActionClass =
                "jh-press inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--md-primary)] px-4 text-xs font-semibold text-[var(--md-on-primary)] whitespace-nowrap transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] focus-visible:ring-offset-2 sm:min-w-[168px] sm:flex-none";
              const secondaryActionClass =
                "jh-press inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-4 text-xs font-semibold text-[var(--md-on-surface)] whitespace-nowrap transition hover:border-[var(--md-primary)] hover:text-[var(--md-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-primary)] focus-visible:ring-offset-2 sm:min-w-[168px] sm:flex-none";

              return (
                <section className="mt-5 md3-card divide-y divide-[var(--md-outline-variant)]">
                  <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-[var(--md-on-surface)]">
                          Rekap Sekolah Harian
                        </h3>
                        <span className="whitespace-nowrap rounded-full bg-[var(--md-primary-container)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--md-on-primary-container)]">
                          {exportDateLabel}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                        Ringkasan seluruh guru, daftar kelas, dan log scan harian. Total:{" "}
                        <strong className="font-semibold tabular-nums text-[var(--md-on-surface)]">
                          {overview?.schoolTotals.totalTeachers ?? 0}
                        </strong>{" "}
                        guru &middot;{" "}
                        <strong className="font-semibold tabular-nums text-[var(--md-on-surface)]">
                          {overview?.schoolTotals.totalClasses ?? 0}
                        </strong>{" "}
                        kelas &middot;{" "}
                        <strong className="font-semibold tabular-nums text-[var(--md-on-surface)]">
                          {overview?.schoolTotals.totalUniqueStudents ?? 0}
                        </strong>{" "}
                        siswa.
                      </p>
                    </div>

                    <div
                      role="group"
                      aria-label="Ekspor laporan sekolah"
                      className="flex shrink-0 flex-wrap items-center gap-2"
                    >
                      <a href={schoolExcelUrl} className={primaryActionClass}>
                        <FileSpreadsheet className="h-4 w-4 shrink-0" />
                        <span>Unduh Excel (.xlsx)</span>
                      </a>
                      <a href={schoolPdfUrl} className={secondaryActionClass}>
                        <FileText className="h-4 w-4 shrink-0" />
                        <span>Unduh PDF (.pdf)</span>
                      </a>
                    </div>
                  </div>

                  <div className="space-y-2.5 p-4 sm:p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                      <div className="min-w-0 flex-1 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-[var(--md-on-surface)]">
                            Rekap Bulanan per Guru
                          </h3>
                          <span className="whitespace-nowrap rounded-full bg-[var(--md-secondary-container)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--md-on-surface-variant)]">
                            {exportMonthLabel}
                          </span>
                        </div>

                        <div className="grid max-w-xl grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="export-teacher-select"
                              className="mb-1 block text-[11px] font-semibold text-[var(--md-on-surface-variant)]"
                            >
                              Guru
                            </label>
                            <CouiSelect
                              id="export-teacher-select"
                              ariaLabel="Pilih guru untuk ekspor"
                              value={hasTeachers ? selectedTeacherId : ""}
                              disabled={!hasTeachers}
                              placeholder="Belum ada guru terdaftar"
                              onChange={(nextId) => {
                                const found = overview?.teachers.find(
                                  (t) => t.teacher.id === nextId
                                );
                                setSelectedTeacherId(nextId);
                                setSelectedClassId(
                                  found?.classes[0]?.teacherClass.id ?? ""
                                );
                              }}
                              options={(overview?.teachers ?? []).map((item) => ({
                                value: item.teacher.id,
                                label: item.teacher.name,
                              }))}
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="export-class-select"
                              className="mb-1 block text-[11px] font-semibold text-[var(--md-on-surface-variant)]"
                            >
                              Kelas / Bidang
                            </label>
                            <CouiSelect
                              id="export-class-select"
                              ariaLabel="Pilih kelas atau bidang untuk ekspor"
                              value={hasTeacherClasses ? selectedClassId : ""}
                              disabled={!hasTeacherClasses}
                              placeholder="Belum ada kelas"
                              onChange={setSelectedClassId}
                              options={(() => {
                                const grouped = splitClassesByContext(
                                  (selectedTeacherItem?.classes ?? []).map(
                                    (c) => ({
                                      ...c,
                                      context_type: c.teacherClass.context_type,
                                    })
                                  )
                                );
                                return [
                                  ...grouped.homeroom.map(({ teacherClass }) => ({
                                    value: teacherClass.id,
                                    label: formatTeacherClassLabel(teacherClass),
                                    group: "Wali Kelas",
                                  })),
                                  ...grouped.subject.map(({ teacherClass }) => ({
                                    value: teacherClass.id,
                                    label: formatTeacherClassLabel(teacherClass),
                                    group: "Guru Bidang",
                                  })),
                                ];
                              })()}
                            />
                          </div>
                        </div>
                      </div>

                      <div
                        role="group"
                        aria-label="Ekspor laporan guru terpilih"
                        className="flex shrink-0 flex-wrap items-center gap-2"
                      >
                        {canDownloadTeacher && teacherExcelUrl && teacherPdfUrl ? (
                          <>
                            <a href={teacherExcelUrl} className={primaryActionClass}>
                              <FileSpreadsheet className="h-4 w-4 shrink-0" />
                              <span>Unduh Excel (.xlsx)</span>
                            </a>
                            <a href={teacherPdfUrl} className={secondaryActionClass}>
                              <FileText className="h-4 w-4 shrink-0" />
                              <span>Unduh PDF (.pdf)</span>
                            </a>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled
                              className={`${primaryActionClass} cursor-not-allowed opacity-50 hover:opacity-50`}
                            >
                              <FileSpreadsheet className="h-4 w-4 shrink-0" />
                              <span>Unduh Excel (.xlsx)</span>
                            </button>
                            <button
                              type="button"
                              disabled
                              className={`${secondaryActionClass} cursor-not-allowed opacity-50 hover:border-[var(--md-outline-variant)] hover:text-[var(--md-on-surface)]`}
                            >
                              <FileText className="h-4 w-4 shrink-0" />
                              <span>Unduh PDF (.pdf)</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {!canDownloadTeacher && (
                      <p className="text-xs text-[var(--md-on-surface-variant)]">
                        {!hasTeachers
                          ? "Guru mendaftar lewat aplikasi Android. Tombol unduh aktif otomatis setelah ada guru dengan kelas."
                          : "Pilih guru yang memiliki kelas untuk mengunduh laporan bulanan per guru."}
                      </p>
                    )}
                  </div>

                  <div className="space-y-4 p-4 sm:p-5">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-[var(--md-on-surface)]">
                          Full Rekap Guru (Rentang Tanggal)
                        </h3>
                        {!recapRangeError && (
                          <span className="whitespace-nowrap rounded-full bg-[var(--md-primary-container)] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--md-on-primary-container)]">
                            {recapDayCount} hari
                          </span>
                        )}
                      </div>
                      <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                        Menggabungkan ringkasan guru, semua kelas Wali &amp; Bidang, rekap per siswa, dan log detail (Excel 4 sheet / PDF multi-bagian).
                      </p>
                    </div>

                    <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:gap-4">
                      <div className="grid w-full max-w-xl grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <span className="mb-1 block text-[11px] font-semibold text-[var(--md-on-surface-variant)]">
                            Dari Tanggal
                          </span>
                          <CouiDatePicker
                            value={recapStartDate}
                            onChange={setRecapStartDate}
                            align="left"
                            ariaLabel="Pilih tanggal mulai full rekap guru"
                            className="w-full"
                          />
                        </div>
                        <div>
                          <span className="mb-1 block text-[11px] font-semibold text-[var(--md-on-surface-variant)]">
                            Sampai Tanggal
                          </span>
                          <CouiDatePicker
                            value={recapEndDate}
                            onChange={setRecapEndDate}
                            align="left"
                            ariaLabel="Pilih tanggal selesai full rekap guru"
                            className="w-full"
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 lg:pb-0.5">
                        <button
                          type="button"
                          onClick={() => applyRecapPreset(6)}
                          className="jh-press min-h-[38px] rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 text-[11.5px] font-semibold text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
                        >
                          7 Hari
                        </button>
                        <button
                          type="button"
                          onClick={() => applyRecapPreset(29)}
                          className="jh-press min-h-[38px] rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 text-[11.5px] font-semibold text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
                        >
                          30 Hari
                        </button>
                        <button
                          type="button"
                          onClick={() => applyRecapPreset("month")}
                          className="jh-press min-h-[38px] rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 text-[11.5px] font-semibold text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
                        >
                          Bulan Ini
                        </button>
                      </div>
                    </div>

                    {recapRangeError && (
                      <CouiTopTips tone="danger" message={recapRangeError} />
                    )}

                    <div className="flex flex-col gap-3 pt-1 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--md-on-surface)]">
                          Semua Guru (Seluruh Kelas &amp; Bidang)
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
                          Satu file lengkap untuk{" "}
                          <strong className="font-semibold tabular-nums text-[var(--md-on-surface)]">
                            {overview?.schoolTotals.totalTeachers ?? 0}
                          </strong>{" "}
                          guru aktif dari {recapStartDate} s.d. {recapEndDate}.
                        </p>
                      </div>
                      <div
                        role="group"
                        aria-label="Ekspor full rekap semua guru"
                        className="flex shrink-0 flex-wrap items-center gap-2"
                      >
                        {fullAllTeachersExcelUrl && fullAllTeachersPdfUrl ? (
                          <>
                            <a
                              href={fullAllTeachersExcelUrl}
                              className={primaryActionClass}
                            >
                              <FileSpreadsheet className="h-4 w-4 shrink-0" />
                              <span>Unduh Excel (.xlsx)</span>
                            </a>
                            <a
                              href={fullAllTeachersPdfUrl}
                              className={secondaryActionClass}
                            >
                              <FileText className="h-4 w-4 shrink-0" />
                              <span>Unduh PDF (.pdf)</span>
                            </a>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled
                              className={`${primaryActionClass} cursor-not-allowed opacity-50 hover:opacity-50`}
                            >
                              <FileSpreadsheet className="h-4 w-4 shrink-0" />
                              <span>Unduh Excel (.xlsx)</span>
                            </button>
                            <button
                              type="button"
                              disabled
                              className={`${secondaryActionClass} cursor-not-allowed opacity-50 hover:border-[var(--md-outline-variant)] hover:text-[var(--md-on-surface)]`}
                            >
                              <FileText className="h-4 w-4 shrink-0" />
                              <span>Unduh PDF (.pdf)</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-end lg:justify-between">
                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div>
                        <p className="text-sm font-bold text-[var(--md-on-surface)]">
                          Full Rekap 1 Guru Terpilih
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
                          Menggabungkan seluruh sesi Wali Kelas dan Guru Bidang dari guru terpilih pada rentang {recapStartDate} s.d. {recapEndDate}.
                        </p>
                      </div>
                      <div className="grid max-w-xl grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="export-full-teacher-select"
                            className="mb-1 block text-[11px] font-semibold text-[var(--md-on-surface-variant)]"
                          >
                            Guru
                          </label>
                          <CouiSelect
                            id="export-full-teacher-select"
                            ariaLabel="Pilih guru untuk full rekap"
                            value={hasTeachers ? effectiveRecapTeacherId : ""}
                            disabled={!hasTeachers}
                            placeholder="Belum ada guru terdaftar"
                            onChange={setRecapTeacherId}
                            options={(overview?.teachers ?? []).map((item) => ({
                              value: item.teacher.id,
                              label: `${item.teacher.name} (${item.classes.length} kelas)`,
                            }))}
                          />
                        </div>
                      </div>
                    </div>
                    <div
                      role="group"
                      aria-label="Ekspor full rekap satu guru"
                      className="flex shrink-0 flex-wrap items-center gap-2"
                    >
                      {fullOneTeacherExcelUrl && fullOneTeacherPdfUrl ? (
                        <>
                          <a
                            href={fullOneTeacherExcelUrl}
                            className={primaryActionClass}
                          >
                            <FileSpreadsheet className="h-4 w-4 shrink-0" />
                            <span>Unduh Excel (.xlsx)</span>
                          </a>
                          <a
                            href={fullOneTeacherPdfUrl}
                            className={secondaryActionClass}
                          >
                            <FileText className="h-4 w-4 shrink-0" />
                            <span>Unduh PDF (.pdf)</span>
                          </a>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled
                            className={`${primaryActionClass} cursor-not-allowed opacity-50 hover:opacity-50`}
                          >
                            <FileSpreadsheet className="h-4 w-4 shrink-0" />
                            <span>Unduh Excel (.xlsx)</span>
                          </button>
                          <button
                            type="button"
                            disabled
                            className={`${secondaryActionClass} cursor-not-allowed opacity-50 hover:border-[var(--md-outline-variant)] hover:text-[var(--md-on-surface)]`}
                          >
                            <FileText className="h-4 w-4 shrink-0" />
                            <span>Unduh PDF (.pdf)</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </section>
              );
            })()}
          {activeTab === "parents" && parentLoading && parentAccounts.length === 0 ? (
            <AdminParentDirectorySkeleton rows={5} />
          ) : activeTab === "parents" && (
            <section className="mt-5 space-y-5">
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                <div className="md3-card px-5 py-4">
                  <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                    Total akun wali
                  </p>
                  <p className="mt-1.5 text-[28px] font-bold leading-none tabular-nums text-[var(--md-primary)]">
                    {parentAccounts.length}
                  </p>
                  <p className="mt-1.5 text-[11px] text-[var(--md-on-surface-variant)]">
                    Aktif di aplikasi Android
                  </p>
                </div>
                <div className="md3-card px-5 py-4">
                  <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                    Belum aktivasi
                  </p>
                  <p className="mt-1.5 text-[28px] font-bold leading-none tabular-nums text-[var(--md-on-surface)]">
                    {unlinkedStudents.length}
                  </p>
                  <p className="mt-1.5 text-[11px] text-[var(--md-on-surface-variant)]">
                    Siswa aktif tanpa akun wali
                  </p>
                </div>
                <div className="md3-card px-5 py-4">
                  <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                    Cakupan aktivasi
                  </p>
                  <p className="mt-1.5 text-[28px] font-bold leading-none tabular-nums text-[var(--md-on-surface)]">
                    {parentCoveragePct}%
                  </p>
                  <p className="mt-1.5 text-[11px] text-[var(--md-on-surface-variant)]">
                    {linkedActiveStudentsCount} dari {totalActiveStudentsCount} siswa aktif
                  </p>
                </div>
                <div className="md3-card px-5 py-4">
                  <p className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                    Sandi reset admin
                  </p>
                  <p className="mt-1.5 text-[28px] font-bold leading-none tabular-nums text-[var(--md-on-surface)]">
                    {parentResetPasswordCount}
                  </p>
                  <p className="mt-1.5 text-[11px] text-[var(--md-on-surface-variant)]">
                    Dikelola lewat tab Akun
                  </p>
                </div>
              </div>

              <div className="md3-card p-4 sm:p-5 space-y-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <SegmentedClipTabs<"linked" | "unlinked">
                    ariaLabel="Status aktivasi wali murid"
                    variant="segmented"
                    activeKey={parentDirectoryMode}
                    onChange={setParentDirectoryMode}
                    items={[
                      {
                        key: "linked",
                        label: `Sudah Aktivasi (${parentAccounts.length})`,
                      },
                      {
                        key: "unlinked",
                        label: `Belum Aktivasi (${unlinkedStudents.length})`,
                      },
                    ]}
                  />

                  <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center lg:w-auto">
                    <CouiSelect
                      ariaLabel="Filter kelas wali murid"
                      value={parentClassFilter}
                      onChange={setParentClassFilter}
                      className="w-full sm:w-44"
                      options={[
                        { value: "ALL", label: "Semua Kelas" },
                        ...(overview?.schoolClassesOverview ?? []).map((cls) => ({
                          value: cls.schoolClass.class_name,
                          label: `Kelas ${cls.schoolClass.class_name}`,
                        })),
                      ]}
                    />
                    <label className="flex min-h-[42px] flex-1 items-center gap-2 rounded-[14px] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 focus-within:border-[var(--md-primary)] focus-within:outline-2 focus-within:outline-[var(--md-primary)]/20 sm:w-72">
                      <span className="sr-only">Cari wali murid atau anak</span>
                      <Search
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)]"
                      />
                      <input
                        value={parentDirectoryQuery}
                        onChange={(e) =>
                          setParentDirectoryQuery(e.target.value)
                        }
                        placeholder="Cari wali, WhatsApp, anak, NIS..."
                        className="w-full bg-transparent text-xs outline-none placeholder:text-[var(--md-on-surface-variant)]/80"
                      />
                    </label>
                  </div>
                </div>

                {parentError && (
                  <CouiTopTips tone="danger" message={parentError} />
                )}

                {parentLoading && parentAccounts.length === 0 ? (
                  <AdminTableSkeleton rows={5} cols={5} />
                ) : parentDirectoryMode === "linked" ? (
                  <div
                    key="parent-linked"
                    className="jh-tab-panel-left overflow-x-auto rounded-2xl border border-[var(--md-outline-variant)]"
                  >
                    <table className="w-full min-w-[680px] table-fixed text-left text-[13px]">
                      <colgroup>
                        <col className="w-[60px]" />
                        <col className="w-[28%]" />
                        <col className="w-[24%]" />
                        <col className="w-[30%]" />
                        <col className="w-[140px]" />
                      </colgroup>
                      <thead className="border-b border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--md-on-surface-variant)]">
                        <tr>
                          <th className="px-4 py-3.5 text-center">No</th>
                          <th className="px-4 py-3.5">Nama Wali Murid</th>
                          <th className="px-4 py-3.5">Nomor WhatsApp</th>
                          <th className="px-4 py-3.5">Nama Anak &amp; Kelas</th>
                          <th className="px-4 py-3.5 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--md-outline-variant)] bg-[var(--md-surface-container)]">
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
                              (p.student_parent_name ?? "")
                                .toLowerCase()
                                .includes(q) ||
                              (p.student_parent_wa_number ?? "")
                                .toLowerCase()
                                .includes(q)
                            );
                          });
                          if (rows.length === 0) {
                            const hasFilter =
                              parentClassFilter !== "ALL" || q !== "";
                            return (
                              <tr>
                                <td colSpan={5} className="px-6 py-12 text-center">
                                  <p className="text-sm font-semibold text-[var(--md-on-surface)]">
                                    {hasFilter
                                      ? "Tidak ada wali murid yang cocok dengan filter."
                                      : "Belum ada akun wali murid yang diaktivasi."}
                                  </p>
                                  <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                                    {hasFilter
                                      ? "Coba ubah kata kunci atau pilih kelas lain."
                                      : "Wali murid mendaftar mandiri lewat aplikasi Android Jejak Absen memakai NIS dan nomor WhatsApp yang terdaftar di data siswa."}
                                  </p>
                                  {hasFilter && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setParentClassFilter("ALL");
                                        setParentDirectoryQuery("");
                                      }}
                                      className="jh-press mt-4 inline-flex min-h-[38px] items-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-4 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
                                    >
                                      Reset Filter
                                    </button>
                                  )}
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
                              <tr
                                key={p.user_id}
                                className="transition-colors hover:bg-[var(--md-surface)]/70"
                              >
                                <td className="px-4 py-4 text-center tabular-nums text-[var(--md-on-surface-variant)]">
                                  {idx + 1}
                                </td>
                                <td className="px-4 py-4">
                                  <div className="truncate font-semibold text-[var(--md-on-surface)]">
                                    {p.full_name}
                                  </div>
                                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--md-on-surface-variant)]">
                                    <span className="truncate">
                                      @{p.username}
                                    </span>
                                    {p.is_default_password && (
                                      <span className="rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                        Reset admin
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="px-4 py-4">
                                  {p.phone_number ? (
                                    <span className="inline-flex items-center gap-1.5 font-mono-code text-xs font-semibold text-[var(--md-on-surface)]">
                                      <Phone
                                        aria-hidden="true"
                                        className="h-3.5 w-3.5 shrink-0 text-[var(--md-on-surface-variant)]"
                                      />
                                      {p.phone_number}
                                    </span>
                                  ) : (
                                    <span className="text-xs text-[var(--md-on-surface-variant)]">
                                      Belum diisi
                                    </span>
                                  )}
                                  {waDifferent && (
                                    <p className="mt-1 text-[10.5px] font-medium text-amber-800">
                                      Berbeda dari data master siswa
                                    </p>
                                  )}
                                </td>
                                <td className="px-4 py-4">
                                  <div className="truncate font-semibold text-[var(--md-on-surface)]">
                                    {p.student_name}
                                  </div>
                                  <div className="mt-1 text-[11.5px] text-[var(--md-on-surface-variant)]">
                                    Kelas {p.class_name} · NIS {p.student_nis}
                                    {!p.student_is_active ? " · Nonaktif" : ""}
                                  </div>
                                </td>
                                <td className="px-4 py-4 text-right">
                                  <button
                                    type="button"
                                    onClick={() => setDetailParent(p)}
                                    className="jh-press inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-4 text-xs font-semibold text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)] hover:text-[var(--md-primary)] focus-visible:outline-2 focus-visible:outline-[var(--md-primary)]"
                                  >
                                    <Eye
                                      aria-hidden="true"
                                      className="h-3.5 w-3.5"
                                    />
                                    Detail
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
                  <div
                    key="parent-unlinked"
                    className="jh-tab-panel-right overflow-x-auto rounded-2xl border border-[var(--md-outline-variant)]"
                  >
                    <table className="w-full min-w-[680px] table-fixed text-left text-[13px]">
                      <colgroup>
                        <col className="w-[60px]" />
                        <col className="w-[28%]" />
                        <col className="w-[24%]" />
                        <col className="w-[30%]" />
                        <col className="w-[140px]" />
                      </colgroup>
                      <thead className="border-b border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--md-on-surface-variant)]">
                        <tr>
                          <th className="px-4 py-3.5 text-center">No</th>
                          <th className="px-4 py-3.5">Nama Wali Murid</th>
                          <th className="px-4 py-3.5">Nomor WhatsApp</th>
                          <th className="px-4 py-3.5">Nama Anak &amp; Kelas</th>
                          <th className="px-4 py-3.5 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--md-outline-variant)] bg-[var(--md-surface-container)]">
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
                              (item.student.parent_name ?? "")
                                .toLowerCase()
                                .includes(q) ||
                              (item.student.parent_wa_number ?? "")
                                .toLowerCase()
                                .includes(q)
                            );
                          });
                          if (rows.length === 0) {
                            const hasFilter =
                              parentClassFilter !== "ALL" || q !== "";
                            return (
                              <tr>
                                <td colSpan={5} className="px-6 py-12 text-center">
                                  <p className="text-sm font-semibold text-[var(--md-on-surface)]">
                                    {hasFilter
                                      ? "Tidak ada siswa yang cocok dengan filter."
                                      : "Belum ada data siswa aktif atau semua sudah aktivasi."}
                                  </p>
                                  <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                                    {hasFilter
                                      ? "Coba ubah kata kunci atau pilih kelas lain."
                                      : "Tambahkan data siswa beserta nomor WhatsApp orang tua di tab Kelas & Siswa."}
                                  </p>
                                  {hasFilter && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setParentClassFilter("ALL");
                                        setParentDirectoryQuery("");
                                      }}
                                      className="jh-press mt-4 inline-flex min-h-[38px] items-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-4 text-xs font-semibold text-[var(--md-on-surface)] hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
                                    >
                                      Reset Filter
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          }
                          return rows.map((item, idx) => {
                            return (
                              <tr
                                key={item.student.id}
                                className="transition-colors hover:bg-[var(--md-surface)]/70"
                              >
                                <td className="px-4 py-4 text-center tabular-nums text-[var(--md-on-surface-variant)]">
                                  {idx + 1}
                                </td>
                                <td className="px-4 py-4">
                                  <div className="truncate font-semibold text-[var(--md-on-surface)]">
                                    {item.student.parent_name || "-"}
                                  </div>
                                  <div className="mt-1 text-[11px] text-[var(--md-on-surface-variant)]">
                                    Dari data master siswa
                                  </div>
                                </td>
                                <td className="px-4 py-4">
                                  {item.student.parent_wa_number ? (
                                    <span className="inline-flex items-center gap-1.5 font-mono-code text-xs font-semibold text-[var(--md-on-surface)]">
                                      <Phone
                                        aria-hidden="true"
                                        className="h-3.5 w-3.5 shrink-0 text-[var(--md-on-surface-variant)]"
                                      />
                                      {item.student.parent_wa_number}
                                    </span>
                                  ) : (
                                    <span className="inline-flex rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                                      Belum ada No. HP
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-4">
                                  <div className="truncate font-semibold text-[var(--md-on-surface)]">
                                    {item.student.full_name}
                                  </div>
                                  <div className="mt-1 text-[11.5px] text-[var(--md-on-surface-variant)]">
                                    Kelas {item.className} · NIS{" "}
                                    {item.student.nis}
                                  </div>
                                </td>
                                <td className="px-4 py-4 text-right">
                                  <span className="inline-flex rounded-md border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--md-on-surface-variant)]">
                                    Belum aktif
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

                <p className="text-xs text-[var(--md-on-surface-variant)]">
                  Perlu mengubah username, mereset kata sandi, atau melepas
                  tautan NIS akun wali? Gunakan tab{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setAccountSubTab("parents");
                      handleSelectTab("accounts");
                    }}
                    className="font-semibold text-[var(--md-primary)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--md-primary)]"
                  >
                    Akun → Akun Wali Murid
                  </button>
                  .
                </p>
              </div>
            </section>
          )}

          {activeTab === "accounts" && (
            <section className="mt-5 md3-card p-4 sm:p-5 space-y-4">
              <SegmentedClipTabs<"teachers" | "parents">
                ariaLabel="Jenis akun pengguna"
                variant="segmented"
                activeKey={accountSubTab}
                onChange={(next) => {
                  setAccountSubTab(next);
                  setAccountQuery("");
                }}
                items={[
                  {
                    key: "teachers",
                    label: `Akun Guru (${overview?.teachers.length ?? 0})`,
                  },
                  {
                    key: "parents",
                    label: `Akun Wali Murid (${parentAccounts.length})`,
                  },
                ]}
              />

              <div
                key={accountSubTab}
                className={
                  accountSubTab === "parents"
                    ? "jh-tab-panel-right space-y-4"
                    : "jh-tab-panel-left space-y-4"
                }
              >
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
                    <div className="flex min-h-[42px] w-full items-center gap-2 rounded-[14px] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 focus-within:border-[var(--md-primary)] focus-within:outline-2 focus-within:outline-[var(--md-primary)]/20 sm:w-72">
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
                    <CouiTopTips tone="danger" message={parentError} />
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
                                    <span className="inline-flex rounded-md border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-800">
                                      Reset Admin
                                    </span>
                                  ) : (
                                    <span className="inline-flex rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-800">
                                      Sandi Pribadi
                                    </span>
                                  )}
                                </td>
                                <td className="p-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => setEditingAccountParent(p)}
                                    className="jh-press inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3.5 text-xs font-semibold text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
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
                    Lihat username, email, peran, dan status kata sandi setiap guru. Demi keamanan, kata sandi lama di-hash oleh Supabase Auth sehingga tidak dapat ditampilkan: gunakan <strong>Kelola Akun</strong> untuk mengubah username atau me-reset kata sandi baru jika guru lupa.
                  </p>
                </div>

                <div className="flex min-h-[40px] w-full items-center gap-2 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3.5 py-2 sm:w-72">
                  <Search className="h-4 w-4 shrink-0 text-[var(--md-on-surface-variant)]" />
                  <input
                    value={accountQuery}
                    onChange={(e) => setAccountQuery(e.target.value)}
                    placeholder="Cari nama, username, email..."
                    className="w-full bg-transparent text-xs outline-none"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <SegmentedClipTabs<"ALL" | "HOMEROOM" | "SUBJECT" | "BOTH">
                  ariaLabel="Filter peran akun guru"
                  variant="segmented"
                  activeKey={accountRoleFilter}
                  onChange={setAccountRoleFilter}
                  items={[
                    { key: "ALL", label: "Semua" },
                    { key: "HOMEROOM", label: "Wali Kelas" },
                    { key: "SUBJECT", label: "Guru Bidang" },
                    { key: "BOTH", label: "Wali Kelas & Bidang" },
                  ]}
                />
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
                          if (
                            accountRoleFilter !== "ALL" &&
                            item.teacher.role_type !== accountRoleFilter
                          ) {
                            return false;
                          }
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
                              <span className="inline-flex rounded-md border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-800">
                                Default / Reset
                              </span>
                            ) : (
                              <span className="inline-flex rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-800">
                                Sandi Pribadi
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setManagingClassesTeacherId(item.teacher.id)
                                }
                                className="jh-press inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3.5 text-xs font-semibold text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
                              >
                                <GraduationCap className="h-3.5 w-3.5 text-[var(--md-primary)]" aria-hidden="true" />
                                Atur Kelas
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingAccountTeacher(item.teacher)}
                                className="jh-press inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3.5 text-xs font-semibold text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
                              >
                                <KeyRound className="h-3 w-3 text-[var(--md-primary)]" aria-hidden="true" />
                                Kelola Akun
                              </button>
                            </div>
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
              </div>
            </section>
          )}
          </div>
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
            handleSelectTab("accounts");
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

      {managingClassesItem && (
        <AdminTeacherClassesModal
          key={managingClassesItem.teacher.id}
          teacher={managingClassesItem.teacher}
          assignedClasses={managingClassesItem.classes.map(
            (c) => c.teacherClass
          )}
          schoolClassesOverview={overview?.schoolClassesOverview ?? []}
          onClose={() => setManagingClassesTeacherId(null)}
          onUpdated={(msg) => {
            setNotice(msg);
            setRefreshTick((t) => t + 1);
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
    </div>
  );
}
