"use client";

import { ArrowLeft, Printer } from "lucide-react";
import Link from "next/link";
import React, { useEffect, useState } from "react";
import { StudentBarcodeVisual } from "@/components/StudentBarcodeVisual";
import { useTeacherSession } from "@/hooks/useTeacherSession";
import type { StudentRecord } from "@/lib/types";

export default function PrintStudentCardsPage() {
  const sessionState = useTeacherSession();
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sessionState.selectedClassId) return;
    let active = true;
    fetch(
      `/api/students?classId=${encodeURIComponent(sessionState.selectedClassId)}`,
      { cache: "no-store" }
    )
      .then((r) => r.json())
      .then((json: { students?: StudentRecord[] }) => {
        if (active) setStudents(json.students ?? []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sessionState.selectedClassId]);

  if (sessionState.loading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm">
        Menyiapkan lembar cetak kartu barcode A4...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-neutral-900 p-4 sm:p-6">
      <div className="no-print max-w-5xl mx-auto mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
        <div>
          <h1 className="text-base font-bold">
            Cetak Kartu Absensi Siswa ({sessionState.selectedClass?.class_name})
          </h1>
          <p className="text-xs text-neutral-600">
            Total {students.length} kartu siap dicetak pada kertas A4.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/students"
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali
          </Link>
          <button
            type="button"
            disabled={students.length === 0}
            onClick={() => window.print()}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#0D6E6E] text-white px-4 text-xs font-bold disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            Cetak / Simpan PDF A4
          </button>
        </div>
      </div>

      {students.length === 0 ? (
        <div className="max-w-5xl mx-auto rounded-2xl border border-neutral-200 bg-neutral-50 p-6 text-sm text-neutral-600">
          Belum ada siswa pada kelas ini untuk dicetak kartunya. Tambahkan siswa terlebih dahulu di menu Siswa.
        </div>
      ) : (
        <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
          {students.map((stu) => (
            <div
              key={stu.id}
              className="print-card rounded-2xl border-2 border-neutral-300 p-4 flex items-center justify-between gap-4 bg-white"
            >
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#0D6E6E]">
                  {sessionState.teacher?.school_name ?? "SDN 01"}
                </div>
                <div className="text-base font-bold leading-snug">
                  {stu.full_name}
                </div>
                <div className="text-xs text-neutral-700">
                  {sessionState.selectedClass?.class_name} (Tingkat {stu.grade_level})
                </div>
                <div className="text-xs font-mono-code font-semibold text-neutral-600 pt-1">
                  {stu.barcode_value}
                </div>
                <div className="text-[11px] text-neutral-500">
                  Tempel di buku atau kartu pelajar
                </div>
              </div>
              <StudentBarcodeVisual
                value={stu.barcode_value}
                format={stu.barcode_format}
                size={104}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
