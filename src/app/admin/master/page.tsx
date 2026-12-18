"use client";

import { ArrowLeft, Upload, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";
import { AdminMobileBottomNav } from "@/components/AdminMobileBottomNav";
import type { SchoolClass, StudentRecord } from "@/lib/types";

interface MasterPayload {
  schoolClasses: Array<SchoolClass & { studentCount: number }>;
  students: StudentRecord[];
  totalStudents: number;
}

export default function AdminMasterPage() {
  const router = useRouter();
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
  const [defaultClassName, setDefaultClassName] = useState("Kelas 1A");
  const [defaultGradeLevel, setDefaultGradeLevel] = useState(1);
  const [importing, setImporting] = useState(false);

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
          setErr(json.error ?? "Gagal memuat master siswa.");
          return;
        }
        setErr(null);
        setData(json);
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
          defaultGrade: defaultGradeLevel,
          defaultClassName,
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
        `Berhasil mengimpor ${json.importedCount ?? 0} siswa ke master sekolah dan otomatis tersinkron ke kelas terkait.`
      );
      triggerRefresh();
    } catch {
      setErr("Koneksi bermasalah saat mengimpor CSV.");
    } finally {
      setImporting(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="jh-admin min-h-screen flex items-center justify-center p-4 text-sm">
        Memuat Manajemen Master Siswa...
      </div>
    );
  }

  return (
    <div className="jh-admin min-h-screen overflow-x-hidden bg-[var(--md-surface)] p-3 pb-[calc(76px+env(safe-area-inset-bottom))] text-[var(--md-on-surface)] sm:p-6 md:pb-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-col gap-3 border-b border-[var(--md-outline-variant)] pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <span className="jh-eyebrow">Master Data</span>
            <h1 className="jh-serif mt-1.5 text-[24px] leading-tight sm:text-[30px]">
              Kelola Master Siswa
            </h1>
            <p className="mt-1 max-w-[70ch] text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
              Siswa dikelompokkan berdasarkan kelas dan otomatis sinkron dengan barcode statis untuk seluruh guru kelas terkait.
            </p>
          </div>
          <Link
            href="/admin"
            className="jh-btn jh-btn-ghost hidden w-full shrink-0 text-xs sm:w-auto md:inline-flex"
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

        {/* Import Multi-Class Master Students */}
        <section className="md3-card min-w-0 space-y-3.5 p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold">
            <Upload className="w-4 h-4 shrink-0 text-[var(--md-primary)]" />
            <span>Impor CSV Master Siswa (Multi-Kelas)</span>
          </h2>
          <p className="text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
            Sertakan kolom <code>class_name</code> (misal <code>Kelas 1A</code>,{" "}
            <code>Kelas 4B</code>) agar siswa otomatis masuk ke kelas masing-masing.
          </p>

          <form onSubmit={handleImportCsv} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  File CSV (Opsional)
                </label>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    void file.text().then((txt) => setCsvText(txt));
                  }}
                  className="jh-input flex items-center py-2 text-xs file:mr-3 file:rounded-md file:border-0 file:bg-[var(--md-primary-container)] file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-[var(--md-on-primary-container)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Kelas Default (jika kosong di CSV)
                </label>
                <input
                  type="text"
                  value={defaultClassName}
                  onChange={(e) => setDefaultClassName(e.target.value)}
                  placeholder="Contoh: Kelas 1A"
                  className="jh-input text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Tingkat Default SD
                </label>
                <select
                  value={defaultGradeLevel}
                  onChange={(e) => setDefaultGradeLevel(Number(e.target.value))}
                  className="jh-input text-xs"
                >
                  {[1, 2, 3, 4, 5, 6].map((g) => (
                    <option key={g} value={g}>
                      Kelas {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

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
              className="jh-btn jh-btn-primary w-full text-xs sm:w-auto"
            >
              {importing ? "Mengimpor..." : "Impor ke Master Sekolah"}
            </button>
          </form>
        </section>

        {/* School Classes & Roster Preview */}
        <section className="md3-card min-w-0 space-y-3 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold">
              <Users className="w-4 h-4 shrink-0 text-[var(--md-primary)]" />
              <span>
                Master Siswa per Kelas ({data?.totalStudents ?? 0} Total Siswa)
              </span>
            </h2>
            <select
              aria-label="Filter berdasarkan kelas sekolah"
              value={selectedSchoolClassId}
              onChange={(e) => setSelectedSchoolClassId(e.target.value)}
              className="jh-input min-h-[40px] w-full max-w-full text-xs font-semibold sm:w-auto"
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
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[10px] uppercase tracking-[0.1em] text-[var(--md-on-surface-variant)]">
                  <th className="p-3 font-bold">NIS</th>
                  <th className="p-3 font-bold">Nama Siswa</th>
                  <th className="p-3 font-bold">Tingkat</th>
                  <th className="p-3 font-bold">Barcode Statis</th>
                  <th className="p-3 font-bold">Wali Murid &amp; WA</th>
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

      <AdminMobileBottomNav activeItem="master" />
    </div>
  );
}
