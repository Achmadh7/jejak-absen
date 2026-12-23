"use client";

import {
  CalendarCheck2,
  ClipboardList,
  ExternalLink,
  GraduationCap,
  KeyRound,
  Phone,
  RefreshCw,
  UserRound,
  Users,
  X,
} from "lucide-react";
import React, { useEffect, useState } from "react";
import { getDateStringInTimeZone, STATUS_LABELS } from "@/lib/attendance-rules";
import type {
  AdminParentDetailPayload,
  AdminParentListItem,
  AttendanceStatus,
  LeaveReviewStatus,
} from "@/lib/types";
import { normalizeIndonesianPhone } from "@/lib/whatsapp";

interface AdminParentDetailModalProps {
  parent: AdminParentListItem;
  onClose: () => void;
  onOpenCredentialsInAccounts: (parent: AdminParentListItem) => void;
}

const ATTENDANCE_BADGE: Record<AttendanceStatus, string> = {
  H: "border-emerald-300 bg-emerald-50 text-emerald-800",
  T: "border-amber-300 bg-amber-50 text-amber-800",
  S: "border-sky-300 bg-sky-50 text-sky-800",
  I: "border-teal-300 bg-teal-50 text-teal-800",
  A: "border-rose-300 bg-rose-50 text-rose-800",
};

const LEAVE_BADGE: Record<LeaveReviewStatus, { label: string; cls: string }> = {
  PENDING: {
    label: "Menunggu",
    cls: "border-amber-300 bg-amber-50 text-amber-800",
  },
  APPROVED: {
    label: "Disetujui",
    cls: "border-emerald-300 bg-emerald-50 text-emerald-800",
  },
  REJECTED: {
    label: "Ditolak",
    cls: "border-rose-300 bg-rose-50 text-rose-800",
  },
};

function formatWaLink(raw: string | null | undefined): string | null {
  const normalized = normalizeIndonesianPhone(raw);
  return normalized ? `https://wa.me/${normalized}` : null;
}

function formatDateId(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function AdminParentDetailModal({
  parent,
  onClose,
  onOpenCredentialsInAccounts,
}: AdminParentDetailModalProps) {
  const [monthValue, setMonthValue] = useState(() =>
    getDateStringInTimeZone(new Date()).slice(0, 7)
  );
  const [reloadTick, setReloadTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminParentDetailPayload | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    const [yearStr, monthStr] = monthValue.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr);
    let active = true;
    const controller = new AbortController();

    fetch(
      `/api/admin/parents/${encodeURIComponent(parent.user_id)}?month=${encodeURIComponent(String(month))}&year=${encodeURIComponent(String(year))}`,
      { cache: "no-store", signal: controller.signal }
    )
      .then(async (res) => {
        if (!active) return;
        const json = (await res.json()) as AdminParentDetailPayload & {
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setErrorMsg(json.error ?? "Gagal memuat detail Wali Murid.");
          return;
        }
        setErrorMsg(null);
        setDetail(json);
      })
      .catch(() => {
        if (active && !controller.signal.aborted) {
          setErrorMsg("Koneksi ke server terputus.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [parent.user_id, monthValue, reloadTick]);

  const activeParent = detail?.parent ?? parent;
  const student = detail?.student;
  const parentWaHref = formatWaLink(activeParent.phone_number);
  const masterWaRaw = student
    ? student.parent_wa_number
    : parent.student_parent_wa_number;
  const masterWaHref = formatWaLink(masterWaRaw);
  const waMismatch =
    Boolean(normalizeIndonesianPhone(activeParent.phone_number)) &&
    Boolean(normalizeIndonesianPhone(masterWaRaw)) &&
    normalizeIndonesianPhone(activeParent.phone_number) !==
      normalizeIndonesianPhone(masterWaRaw);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[2px] sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[20px] border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]">
              <UserRound className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="truncate text-base font-extrabold tracking-tight sm:text-lg">
                  {activeParent.full_name}
                </h3>
                {activeParent.is_default_password ? (
                  <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                    Reset Admin
                  </span>
                ) : (
                  <span className="rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                    Sandi Pribadi
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
                Wali dari{" "}
                <strong className="text-[var(--md-on-surface)]">
                  {student?.full_name ?? parent.student_name}
                </strong>{" "}
                · NIS {student?.nis ?? parent.student_nis} · Kelas{" "}
                {student?.class_name ?? parent.class_name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] hover:bg-[var(--md-surface)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {errorMsg && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#EBC7CC] bg-[#F7E3E5] px-3.5 py-2.5 text-xs font-semibold text-[#8E2A3A]">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setReloadTick((t) => t + 1);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1 text-[11px] font-semibold text-[#8E2A3A]"
              >
                <RefreshCw className="h-3 w-3" />
                Coba Lagi
              </button>
            </div>
          )}

          {/* Top Grid: Parent + Student */}
          <div className="grid gap-3 md:grid-cols-2">
            {/* Parent Info */}
            <div className="rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-4">
              <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--md-on-surface-variant)]">
                <UserRound className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                Data Akun Wali Murid
              </h4>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--md-on-surface-variant)]">Nama Lengkap</dt>
                  <dd className="text-right font-semibold">{activeParent.full_name}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--md-on-surface-variant)]">Username</dt>
                  <dd className="font-mono-code text-right font-semibold">
                    {activeParent.username}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--md-on-surface-variant)]">Email Login</dt>
                  <dd className="truncate text-right font-mono-code text-[11px]">
                    {activeParent.email}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--md-on-surface-variant)]">No. WA Akun</dt>
                  <dd className="text-right font-semibold">
                    {parentWaHref ? (
                      <a
                        href={parentWaHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#2A6DF4] hover:underline"
                      >
                        <Phone className="h-3 w-3" />
                        {activeParent.phone_number}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    ) : (
                      activeParent.phone_number || "-"
                    )}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--md-on-surface-variant)]">Tanggal Aktivasi</dt>
                  <dd className="text-right">{formatDateId(activeParent.created_at)}</dd>
                </div>
              </dl>

              <div className="mt-3.5 border-t border-[var(--md-outline-variant)] pt-3">
                <button
                  type="button"
                  onClick={() => onOpenCredentialsInAccounts(parent)}
                  className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3 text-[11px] font-semibold text-[var(--md-on-surface)] transition hover:border-[var(--md-primary)] hover:text-[var(--md-primary)]"
                >
                  <KeyRound className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                  Ubah Username / Reset Sandi di Tab Akun
                </button>
              </div>
            </div>

            {/* Student Info */}
            <div className="rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--md-on-surface-variant)]">
                  <GraduationCap className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                  Data Anak (Siswa)
                </h4>
                {(student?.is_active ?? parent.student_is_active) ? (
                  <span className="rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                    Aktif
                  </span>
                ) : (
                  <span className="rounded-md border border-rose-300 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
                    Nonaktif
                  </span>
                )}
              </div>

              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--md-on-surface-variant)]">Nama Siswa</dt>
                  <dd className="text-right font-semibold text-[var(--md-primary)]">
                    {student?.full_name ?? parent.student_name}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--md-on-surface-variant)]">NIS</dt>
                  <dd className="font-mono-code text-right">
                    {student?.nis ?? parent.student_nis}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--md-on-surface-variant)]">Kelas</dt>
                  <dd className="text-right font-semibold">
                    {student?.class_name ?? parent.class_name}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--md-on-surface-variant)]">Barcode Statis</dt>
                  <dd className="text-right font-mono-code text-[11px]">
                    {student?.barcode_value ?? parent.student_barcode_value}{" "}
                    <span className="text-[10px] text-[var(--md-on-surface-variant)]">
                      ({student?.barcode_format ?? parent.student_barcode_format})
                    </span>
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--md-on-surface-variant)]">Ortu (Master Siswa)</dt>
                  <dd className="text-right">
                    {student?.parent_name ?? parent.student_parent_name ?? "-"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--md-on-surface-variant)]">WA (Master Siswa)</dt>
                  <dd className="text-right">
                    {masterWaHref ? (
                      <a
                        href={masterWaHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#2A6DF4] hover:underline"
                      >
                        {masterWaRaw}
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    ) : (
                      masterWaRaw || "-"
                    )}
                  </dd>
                </div>
              </dl>

              {waMismatch && (
                <p className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[10.5px] font-medium text-amber-800">
                  Catatan: No. WA di akun wali berbeda dari No. WA yang tersimpan di data master siswa.
                </p>
              )}
            </div>
          </div>

          {/* Teachers */}
          <div className="rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-4">
            <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--md-on-surface-variant)]">
              <Users className="h-3.5 w-3.5 text-[var(--md-primary)]" />
              Guru Kelas &amp; Wali Kelas
            </h4>
            {loading && !detail ? (
              <p className="mt-2 text-xs text-[var(--md-on-surface-variant)]">
                Memuat daftar guru...
              </p>
            ) : (detail?.teachers.length ?? 0) === 0 ? (
              <p className="mt-2 text-xs text-[var(--md-on-surface-variant)]">
                Belum ada guru yang ditugaskan ke kelas ini.
              </p>
            ) : (
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {detail?.teachers.map((t) => {
                  const tHref = formatWaLink(t.phone_number);
                  return (
                    <div
                      key={`${t.teacher_id}-${t.context_type}-${t.subject_name ?? ""}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{t.name}</p>
                        <p className="text-[10.5px] text-[var(--md-on-surface-variant)]">
                          {t.context_type === "HOMEROOM"
                            ? "Wali Kelas"
                            : `Guru Bidang${t.subject_name ? ` · ${t.subject_name}` : ""}`}
                        </p>
                      </div>
                      {tHref ? (
                        <a
                          href={tHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-50 px-2.5 py-1 text-[10.5px] font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <Phone className="h-3 w-3" />
                          WA
                        </a>
                      ) : (
                        <span className="shrink-0 text-[10px] text-[var(--md-on-surface-variant)]">
                          Tanpa WA
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Monthly Attendance Summary & Recent Logs */}
          <div className="rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--md-on-surface-variant)]">
                <CalendarCheck2 className="h-3.5 w-3.5 text-[var(--md-primary)]" />
                Rekap Kehadiran Anak
              </h4>
              <input
                type="month"
                value={monthValue}
                onChange={(e) => {
                  if (e.target.value) {
                    setLoading(true);
                    setMonthValue(e.target.value);
                  }
                }}
                className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3 py-1.5 text-xs font-semibold outline-none"
              />
            </div>

            {loading ? (
              <p className="mt-3 text-xs text-[var(--md-on-surface-variant)]">
                Memuat rekap kehadiran bulan ini...
              </p>
            ) : (
              <>
                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                  <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] p-2.5 text-center">
                    <p className="text-[10px] text-[var(--md-on-surface-variant)]">Hadir</p>
                    <p className="text-lg font-extrabold tabular-nums text-emerald-700">
                      {detail?.monthlySummary.hadirCount ?? 0}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] p-2.5 text-center">
                    <p className="text-[10px] text-[var(--md-on-surface-variant)]">Sakit</p>
                    <p className="text-lg font-extrabold tabular-nums text-sky-700">
                      {detail?.monthlySummary.sakitCount ?? 0}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] p-2.5 text-center">
                    <p className="text-[10px] text-[var(--md-on-surface-variant)]">Izin</p>
                    <p className="text-lg font-extrabold tabular-nums text-teal-700">
                      {detail?.monthlySummary.izinCount ?? 0}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] p-2.5 text-center">
                    <p className="text-[10px] text-[var(--md-on-surface-variant)]">Alpa</p>
                    <p className="text-lg font-extrabold tabular-nums text-rose-700">
                      {detail?.monthlySummary.alpaCount ?? 0}
                    </p>
                  </div>
                  <div className="col-span-2 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] p-2.5 text-center sm:col-span-1">
                    <p className="text-[10px] text-[var(--md-on-surface-variant)]">Persentase</p>
                    <p className="text-lg font-extrabold tabular-nums text-[#2A6DF4]">
                      {detail?.monthlySummary.presentPercentage ?? 0}%
                    </p>
                  </div>
                </div>

                {(detail?.recentLogs.length ?? 0) === 0 ? (
                  <p className="mt-3 text-xs text-[var(--md-on-surface-variant)]">
                    Belum ada catatan absensi pada bulan ini.
                  </p>
                ) : (
                  <div className="mt-3 overflow-x-auto rounded-xl border border-[var(--md-outline-variant)]">
                    <table className="w-full min-w-[520px] text-left text-xs">
                      <thead className="bg-[var(--md-surface-container)] text-[10.5px] uppercase text-[var(--md-on-surface-variant)]">
                        <tr>
                          <th className="p-2.5">Tanggal</th>
                          <th className="p-2.5">Konteks / Mapel</th>
                          <th className="p-2.5">Guru</th>
                          <th className="p-2.5">Status</th>
                          <th className="p-2.5">Metode</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--md-outline-variant)]">
                        {detail?.recentLogs.map((log) => (
                          <tr key={log.id}>
                            <td className="p-2.5 font-mono-code text-[11px]">
                              {log.session_date}
                            </td>
                            <td className="p-2.5">
                              {log.context_type === "HOMEROOM"
                                ? "Wali Kelas"
                                : log.subject_name || "Guru Bidang"}
                            </td>
                            <td className="p-2.5 text-[var(--md-on-surface-variant)]">
                              {log.teacher_name}
                            </td>
                            <td className="p-2.5">
                              <span
                                className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold ${ATTENDANCE_BADGE[log.status]}`}
                              >
                                {STATUS_LABELS[log.status]}
                              </span>
                            </td>
                            <td className="p-2.5 text-[11px] text-[var(--md-on-surface-variant)]">
                              {log.input_method === "BARCODE_SCAN" ? "Scan" : "Manual"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Leave Requests */}
          <div className="rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-4">
            <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[var(--md-on-surface-variant)]">
              <ClipboardList className="h-3.5 w-3.5 text-[var(--md-primary)]" />
              Riwayat Pengajuan Izin / Sakit (10 Terakhir)
            </h4>
            {loading && !detail ? (
              <p className="mt-2 text-xs text-[var(--md-on-surface-variant)]">
                Memuat pengajuan izin...
              </p>
            ) : (detail?.leaveRequests.length ?? 0) === 0 ? (
              <p className="mt-2 text-xs text-[var(--md-on-surface-variant)]">
                Belum ada pengajuan izin/sakit dari wali murid ini.
              </p>
            ) : (
              <div className="mt-2.5 space-y-2">
                {detail?.leaveRequests.map((lr) => {
                  const badge = LEAVE_BADGE[lr.review_status];
                  return (
                    <div
                      key={lr.id}
                      className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-code text-[11px] font-bold">
                            {lr.request_date}
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${ATTENDANCE_BADGE[lr.status]}`}
                          >
                            {lr.status === "S" ? "Sakit" : "Izin"}
                          </span>
                        </div>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[var(--md-on-surface)]">{lr.reason}</p>
                      {(lr.reviewed_by_name || lr.review_note) && (
                        <p className="mt-1 text-[10.5px] text-[var(--md-on-surface-variant)]">
                          {lr.reviewed_by_name
                            ? `Ditinjau: ${lr.reviewed_by_name}`
                            : "Catatan guru"}
                          {lr.review_note ? ` · "${lr.review_note}"` : ""}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
