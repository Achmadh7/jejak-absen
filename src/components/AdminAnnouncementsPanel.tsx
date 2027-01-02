"use client";

import { Megaphone, Pin, Plus, Trash2 } from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import {
  CouiDatePicker,
  CouiEmptyState,
  CouiSelect,
  CouiSwitch,
  CouiTopTips,
} from "@/components/CouiPrimitives";
import type {
  SchoolAnnouncement,
  SchoolAnnouncementCategory,
  SchoolClass,
} from "@/lib/types";

interface AdminAnnouncementsPanelProps {
  schoolClasses: SchoolClass[];
  onNotice: (msg: string) => void;
}

const CATEGORY_LABELS: Record<SchoolAnnouncementCategory, string> = {
  INFO: "Info",
  TUGAS: "Tugas",
  KEGIATAN: "Kegiatan",
  LIBUR: "Libur",
  PENTING: "Penting",
};

const CATEGORY_STYLES: Record<SchoolAnnouncementCategory, string> = {
  INFO: "bg-[var(--jh-info-bg)] text-[var(--jh-info-fg)]",
  TUGAS: "bg-[var(--jh-warn-bg)] text-[var(--jh-warn-fg)]",
  KEGIATAN: "bg-[var(--jh-ok-bg)] text-[var(--jh-ok-fg)]",
  LIBUR: "bg-[var(--jh-violet-bg)] text-[var(--jh-violet-fg)]",
  PENTING: "bg-[var(--jh-danger-bg)] text-[var(--jh-danger-fg)]",
};

export function AdminAnnouncementsPanel({
  schoolClasses,
  onNotice,
}: AdminAnnouncementsPanelProps) {
  const [items, setItems] = useState<SchoolAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<SchoolAnnouncementCategory>("INFO");
  const [targetClassId, setTargetClassId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadAnnouncements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/announcements", { cache: "no-store" });
      const json = (await res.json()) as {
        announcements?: SchoolAnnouncement[];
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal memuat pengumuman.");
        return;
      }
      setErrorMsg(null);
      setItems(json.announcements ?? []);
    } catch {
      setErrorMsg("Koneksi terputus saat memuat pengumuman.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    fetch("/api/admin/announcements", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!active) return;
        const json = (await res.json()) as {
          announcements?: SchoolAnnouncement[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setErrorMsg(json.error ?? "Gagal memuat pengumuman.");
          return;
        }
        setErrorMsg(null);
        setItems(json.announcements ?? []);
      })
      .catch(() => {
        if (active && !controller.signal.aborted) {
          setErrorMsg("Koneksi terputus saat memuat pengumuman.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          body,
          category,
          target_school_class_id: targetClassId || null,
          due_date: category === "TUGAS" && dueDate ? dueDate : null,
          is_pinned: isPinned,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal menerbitkan pengumuman.");
        return;
      }
      setTitle("");
      setBody("");
      setCategory("INFO");
      setTargetClassId("");
      setDueDate("");
      setIsPinned(false);
      setFormOpen(false);
      onNotice("Pengumuman sekolah berhasil diterbitkan ke aplikasi Wali Murid.");
      loadAnnouncements();
    } catch {
      setErrorMsg("Koneksi terputus.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      const res = await fetch(`/api/admin/announcements/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        setErrorMsg(json.error ?? "Gagal menghapus pengumuman.");
        return;
      }
      onNotice("Pengumuman berhasil dihapus.");
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch {
      setErrorMsg("Koneksi terputus.");
    }
  }

  return (
    <section className="md3-card space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-[15px] font-bold tracking-tight">
            <Megaphone className="h-4 w-4 text-[var(--md-primary)]" aria-hidden="true" />
            Info &amp; pengumuman sekolah
          </h3>
          <p className="mt-0.5 text-xs text-[var(--md-on-surface-variant)]">
            Tampil di menu Beranda dan Info pada aplikasi Android Wali Murid.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setFormOpen((v) => !v)}
          className="jh-press inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] bg-[var(--md-primary)] px-4 text-xs font-semibold text-[var(--md-on-primary)] transition hover:bg-[#BE231B]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {formOpen ? "Tutup form" : "Buat pengumuman"}
        </button>
      </div>

      {formOpen && (
        <form
          onSubmit={handlePublish}
          className="space-y-3 rounded-[14px] border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              minLength={3}
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Judul pengumuman..."
              className="jh-input text-xs sm:col-span-2"
            />
            <CouiSelect
              ariaLabel="Kategori pengumuman"
              value={category}
              onChange={(val) => setCategory(val as SchoolAnnouncementCategory)}
              options={(Object.keys(CATEGORY_LABELS) as SchoolAnnouncementCategory[]).map(
                (key) => ({
                  value: key,
                  label: `Kategori: ${CATEGORY_LABELS[key]}`,
                })
              )}
            />
            <CouiSelect
              ariaLabel="Target kelas pengumuman"
              value={targetClassId}
              onChange={setTargetClassId}
              options={[
                { value: "", label: "Target: Semua Kelas" },
                ...schoolClasses.map((sc) => ({
                  value: sc.id,
                  label: `Khusus Kelas ${sc.class_name}`,
                })),
              ]}
            />
            {category === "TUGAS" && (
              <CouiDatePicker
                value={dueDate}
                onChange={setDueDate}
                placeholder="Tanggal tenggat tugas (opsional)"
                ariaLabel="Tanggal tenggat tugas"
                allowClear
                align="left"
                className="w-full sm:col-span-2"
              />
            )}
          </div>
          <textarea
            required
            minLength={5}
            maxLength={1000}
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Isi pengumuman untuk orang tua / wali murid..."
            className="jh-input min-h-[84px] py-2.5 text-xs"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CouiSwitch
              id="announcement-pin-switch"
              checked={isPinned}
              onChange={setIsPinned}
              label="Sematkan di paling atas"
            />
            <button
              type="submit"
              disabled={submitting}
              className="jh-press min-h-[38px] rounded-[10px] bg-[var(--md-primary)] px-4 text-xs font-semibold text-[var(--md-on-primary)] transition hover:bg-[#BE231B] disabled:opacity-50"
            >
              {submitting ? "Menerbitkan..." : "Terbitkan pengumuman"}
            </button>
          </div>
        </form>
      )}

      {errorMsg && (
        <CouiTopTips tone="danger" message={errorMsg} onClose={() => setErrorMsg(null)} />
      )}

      {loading ? (
        <p className="text-xs text-[var(--md-on-surface-variant)]">
          Memuat pengumuman...
        </p>
      ) : items.length === 0 ? (
        <CouiEmptyState
          icon={<Megaphone className="h-5 w-5" aria-hidden="true" />}
          title="Belum ada pengumuman sekolah"
          description="Terbitkan info, kegiatan, atau tugas baru untuk ditampilkan di aplikasi wali murid."
          className="bg-[var(--md-surface)] py-8 shadow-none"
        />
      ) : (
        <div className="divide-y divide-[#EEF1F6] border-t border-[#EEF1F6]">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-3 py-3.5"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex rounded-[6px] px-2 py-0.5 text-[11px] font-semibold ${CATEGORY_STYLES[item.category]}`}
                  >
                    {CATEGORY_LABELS[item.category]}
                  </span>
                  {item.is_pinned && (
                    <span className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--jh-warn-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--jh-warn-fg)]">
                      <Pin className="h-2.5 w-2.5" aria-hidden="true" />
                      Disematkan
                    </span>
                  )}
                  <span className="text-[11.5px] text-[var(--md-on-surface-variant)]">
                    {item.target_class_name
                      ? `Kelas ${item.target_class_name}`
                      : "Semua Kelas"}{" "}
                    · {item.author_name ?? "Admin Sekolah"} ·{" "}
                    {new Date(item.published_at).toLocaleDateString("id-ID", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                    {item.due_date ? ` · Tenggat ${item.due_date}` : ""}
                  </span>
                </div>
                <h4 className="text-xs font-bold text-[var(--md-on-surface)]">{item.title}</h4>
                <p className="whitespace-pre-line text-xs leading-relaxed text-[var(--md-on-surface-variant)]">
                  {item.body}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(item.id)}
                aria-label={`Hapus ${item.title}`}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] text-[var(--jh-danger-fg)] transition hover:bg-[var(--jh-danger-bg)]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
