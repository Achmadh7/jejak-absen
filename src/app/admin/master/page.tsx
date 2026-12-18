"use client";

import {
  ArrowLeft,
  Plus,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";
import { useLegadoTheme } from "@/components/LegadoThemeProvider";
import type {
  SchoolClass,
  SessionContext,
  StudentRecord,
  TeacherClass,
  TeacherProfile,
} from "@/lib/types";

interface MasterPayload {
  schoolClasses: Array<SchoolClass & { studentCount: number }>;
  teachers: Array<TeacherProfile & { classes: TeacherClass[] }>;
  students: StudentRecord[];
  totalStudents: number;
}

export default function AdminMasterPage() {
  const router = useRouter();
  const { presetId, surfaceMode } = useLegadoTheme();
  const corporateTheme = presetId === "sora" && surfaceMode === "light";
  const [refreshTick, setRefreshTick] = useState(0);
  const [selectedSchoolClassId, setSelectedSchoolClassId] = useState("");
  const [data, setData] = useState<MasterPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // CSV Import state
  const [csvText, setCsvText] = useState(
    "nis,full_name,class_name,grade_level,parent_name,parent_wa_number,barcode_format\n"
  );
  const [importing, setImporting] = useState(false);

  // Assign teacher class form
  const [teacherId, setTeacherId] = useState("");
  const [contextType, setContextType] = useState<SessionContext>("SUBJECT");
  const [className, setClassName] = useState("Kelas 1A");
  const [gradeLevel, setGradeLevel] = useState(1);
  const [subjectName, setSubjectName] = useState("PJOK");
  const [assigning, setAssigning] = useState(false);

  useEffect(() => {
    let active = true;
    const url = selectedSchoolClassId
      ? `/api/admin/master?schoolClassId=${encodeURIComponent(selectedSchoolClassId)}`
      : "/api/admin/master";

    fetch(url, { cache: "no-store" })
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
        const json = (await res.json()) as MasterPayload & { error?: string };
        if (!active) return;
        if (!res.ok) {
          setErr(json.error ?? "Gagal memuat master sekolah.");
          return;
        }
        setErr(null);
        setData(json);
        if (json.teachers.length > 0) {
          setTeacherId((prev) => prev || json.teachers[0].id);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedSchoolClassId, refreshTick, router]);

  const triggerRefresh = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  async function handleImportCsv(e: React.FormEvent) {
    e.preventDefault();
    setImporting(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/admin/master", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "import_students",
          csvText,
          defaultGrade: gradeLevel,
          defaultClassName: className,
        }),
      });
      const json = (await res.json()) as {
        importedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        setErr(json.error ?? "Gagal mengimpor master siswa.");
        return;
      }
      setMsg(
        `Berhasil mengimpor ${json.importedCount ?? 0} siswa ke master sekolah dan otomatis tersinkron ke Wali Kelas serta Guru Bidang.`
      );
      triggerRefresh();
    } catch {
      setErr("Koneksi bermasalah saat mengimpor CSV.");
    } finally {
      setImporting(false);
    }
  }

  async function handleAssignClass(e: React.FormEvent) {
    e.preventDefault();
    setAssigning(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/admin/master", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "assign_class",
          teacherId,
          contextType,
          className,
          gradeLevel,
          subjectName: contextType === "SUBJECT" ? subjectName : null,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErr(json.error ?? "Gagal menugaskan kelas.");
        return;
      }
      setMsg("Penugasan kelas guru berhasil ditambahkan dan tersinkron.");
      triggerRefresh();
    } catch {
      setErr("Gagal menghubungi server.");
    } finally {
      setAssigning(false);
    }
  }

  async function handleRemoveAssignment(assignmentId: string) {
    const res = await fetch("/api/admin/master", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "remove_assignment",
        assignmentId,
      }),
    });
    if (res.ok) {
      setMsg("Penugasan kelas dihapus.");
      triggerRefresh();
    }
  }

  if (loading && !data) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm">
        Memuat Manajemen Master Sekolah...
      </div>
    );
  }

  return (
    <div
      className={`${
        corporateTheme ? "jh-admin " : ""
      }min-h-screen bg-[var(--md-surface)] text-[var(--md-on-surface)] p-4 sm:p-6`}
    >
      <div className="max-w-7xl mx-auto space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[var(--md-outline-variant)]">
          <div>
            <span className="jh-eyebrow">Master Data</span>
            <h1 className="jh-serif mt-1.5 text-[26px] leading-tight sm:text-[30px]">
              Kelola Master Siswa &amp; Penugasan Guru
            </h1>
            <p className="mt-1 max-w-[70ch] text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
              Siswa dikelompokkan berdasarkan kelas; semua Wali Kelas dan Guru Bidang kelas yang sama otomatis sinkron melihat siswa &amp; barcode statis tersebut.
            </p>
          </div>
          <Link
            href="/admin"
            className="jh-btn jh-btn-ghost text-xs"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Dashboard Admin
          </Link>
        </div>

        {msg && (
          <div className="rounded-xl border border-[#C2E0D6] bg-[#E3F1EC] px-4 py-3 text-xs font-semibold text-[#0C5C50]">
            {msg}
          </div>
        )}
        {err && (
          <div className="rounded-xl border border-[#EBC7CC] bg-[#F7E3E5] px-4 py-3 text-xs font-semibold text-[#8E2A3A]">
            {err}
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* Import Multi-Class Master Students */}
          <section className="md3-card lg:col-span-6 p-4 sm:p-5 space-y-3">
            <h2 className="text-[15px] font-semibold flex items-center gap-2">
              <Upload className="w-4 h-4 text-[var(--md-primary)]" />
              <span>Impor CSV Master Siswa (Multi-Kelas)</span>
            </h2>
            <p className="text-xs text-[var(--md-on-surface-variant)]">
              Sertakan kolom <code>class_name</code> (misal <code>Kelas 1A</code>, <code>Kelas 4B</code>) agar siswa otomatis masuk ke kelas masing-masing dan sinkron ke Wali Kelas serta Guru Bidang terkait.
            </p>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void file.text().then((txt) => setCsvText(txt));
              }}
              className="block w-full text-xs"
            />
            <form onSubmit={handleImportCsv} className="space-y-3">
              <textarea
                rows={7}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="nis,full_name,class_name,grade_level,parent_name,parent_wa_number,barcode_format&#10;20260101,Nama Siswa,Kelas 1A,1,Nama Wali,081234567890,QR_CODE"
                className="jh-input min-h-[150px] py-2.5 font-mono-code text-xs leading-relaxed"
              />
              <button
                type="submit"
                disabled={importing}
                className="jh-btn jh-btn-primary text-xs"
              >
                {importing ? "Mengimpor..." : "Impor ke Master Sekolah"}
              </button>
            </form>
          </section>

          {/* Assign Homeroom / Subject Classes to Teachers */}
          <section className="md3-card lg:col-span-6 p-4 sm:p-5 space-y-4">
            <h2 className="text-[15px] font-semibold flex items-center gap-2">
              <Plus className="w-4 h-4 text-[var(--md-primary)]" />
              <span>Tugaskan Kelas ke Guru (Wali / Bidang)</span>
            </h2>
            <form onSubmit={handleAssignClass} className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Pilih Guru
                  </label>
                  <select
                    value={teacherId}
                    onChange={(e) => setTeacherId(e.target.value)}
                    className="jh-input text-xs font-semibold"
                  >
                    {(data?.teachers ?? []).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} (@{t.email_prefix})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Peran pada Kelas Ini
                  </label>
                  <select
                    value={contextType}
                    onChange={(e) =>
                      setContextType(e.target.value as SessionContext)
                    }
                    className="jh-input text-xs font-semibold"
                  >
                    <option value="HOMEROOM">Wali Kelas</option>
                    <option value="SUBJECT">Guru Bidang / Mapel</option>
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Nama Kelas
                  </label>
                  <input
                    type="text"
                    required
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    placeholder="Contoh: Kelas 1A"
                    className="jh-input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Tingkat SD
                  </label>
                  <select
                    value={gradeLevel}
                    onChange={(e) => setGradeLevel(Number(e.target.value))}
                    className="jh-input text-xs"
                  >
                    {[1, 2, 3, 4, 5, 6].map((g) => (
                      <option key={g} value={g}>
                        Kelas {g}
                      </option>
                    ))}
                  </select>
                </div>
                {contextType === "SUBJECT" && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Mata Pelajaran
                    </label>
                    <input
                      type="text"
                      required
                      value={subjectName}
                      onChange={(e) => setSubjectName(e.target.value)}
                      placeholder="Contoh: PJOK"
                      className="jh-input text-xs"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={assigning}
                className="jh-btn jh-btn-primary text-xs"
              >
                {assigning ? "Menyimpan..." : "Tambahkan Penugasan Kelas"}
              </button>
            </form>

            <div className="pt-2 space-y-2">
              <div className="text-xs font-bold">
                Penugasan Aktif Guru Terpilih
              </div>
              <div className="max-h-44 overflow-y-auto divide-y divide-[var(--md-outline-variant)] rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)]">
                {(
                  data?.teachers.find((t) => t.id === teacherId)?.classes ?? []
                ).map((cls) => (
                  <div
                    key={cls.id}
                    className="px-3 py-2 flex items-center justify-between text-xs"
                  >
                    <span>
                      <strong>
                        {cls.context_type === "HOMEROOM"
                          ? "Wali Kelas"
                          : `Guru Bidang (${cls.subject_name})`}
                      </strong>{" "}
                      - {cls.class_name}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleRemoveAssignment(cls.id)}
                      aria-label={`Hapus penugasan ${cls.class_name}`}
                      className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg hover:bg-[var(--md-error-container)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* School Classes & Roster Preview */}
        <section className="md3-card p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[15px] font-semibold flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--md-primary)]" />
              <span>
                Master Siswa per Kelas ({data?.totalStudents ?? 0} Total Siswa)
              </span>
            </h2>
            <select
              aria-label="Filter berdasarkan kelas sekolah"
              value={selectedSchoolClassId}
              onChange={(e) => setSelectedSchoolClassId(e.target.value)}
              className="jh-input min-h-[38px] w-auto text-xs font-semibold"
            >
              <option value="">Semua Kelas (maks. 100 teratas)</option>
              {(data?.schoolClasses ?? []).map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.class_name} ({sc.studentCount} siswa)
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[var(--md-outline-variant)]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[10px] uppercase tracking-[0.1em] text-[var(--md-on-surface-variant)]">
                  <th className="p-3 font-bold">NIS</th>
                  <th className="p-3 font-bold">Nama Siswa</th>
                  <th className="p-3 font-bold">Tingkat</th>
                  <th className="p-3 font-bold">Barcode Statis</th>
                  <th className="p-3 font-bold">Wali Murid & WA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--md-outline-variant)]">
                {(data?.students ?? []).length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="p-5 text-center text-[var(--md-on-surface-variant)]"
                    >
                      Belum ada master siswa. Gunakan formulir Impor CSV Multi-Kelas di atas saat data sekolah siap.
                    </td>
                  </tr>
                ) : (
                  (data?.students ?? []).map((stu) => (
                    <tr key={stu.id}>
                      <td className="p-3 font-mono-code">{stu.nis}</td>
                      <td className="p-3 font-semibold">{stu.full_name}</td>
                      <td className="p-3">Kelas {stu.grade_level}</td>
                      <td className="p-3 font-mono-code">{stu.barcode_value}</td>
                      <td className="p-3 text-[var(--md-on-surface-variant)]">
                        {stu.parent_name || "-"} ({stu.parent_wa_number || "-"})
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
