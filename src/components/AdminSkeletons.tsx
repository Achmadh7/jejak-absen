import React from "react";

export function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`jh-skeleton ${className}`} />;
}

export function AdminOverviewSkeleton() {
  return (
    <div className="mt-5 space-y-5" aria-busy="true" aria-label="Memuat ringkasan">
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-6 sm:gap-3.5 md:grid-cols-2 lg:grid-cols-6 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <article
            key={idx}
            className="md3-card min-w-0 p-3.5 sm:col-span-2 sm:p-4 md:col-span-1 lg:col-span-2 xl:col-span-1"
          >
            <div className="flex items-start justify-between gap-2">
              <SkeletonBlock className="h-3 w-20 rounded-md" />
              <SkeletonBlock className="h-7 w-7 rounded-lg" />
            </div>
            <SkeletonBlock className="mt-3 h-8 w-16 rounded-lg" />
            <SkeletonBlock className="mt-3 h-3 w-28 rounded-md" />
          </article>
        ))}
      </section>

      <section className="md3-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <SkeletonBlock className="h-5 w-48 rounded-lg" />
            <SkeletonBlock className="h-3 w-64 rounded-md" />
          </div>
          <SkeletonBlock className="h-9 w-36 rounded-xl" />
        </div>
        <SkeletonBlock className="mt-5 h-[220px] w-full rounded-2xl" />
      </section>

      <section className="md3-card p-4 sm:p-5">
        <SkeletonBlock className="h-5 w-44 rounded-lg" />
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <SkeletonBlock className="h-4 w-24 rounded-md" />
                <SkeletonBlock className="h-4 w-10 rounded-md" />
              </div>
              <SkeletonBlock className="h-2.5 w-full rounded-full" />
              <SkeletonBlock className="h-3 w-32 rounded-md" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AdminTeacherListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2 p-2" aria-busy="true" aria-label="Memuat daftar guru">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-3 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <SkeletonBlock className="h-4 w-36 rounded-md" />
            <SkeletonBlock className="h-5 w-14 rounded-md" />
          </div>
          <SkeletonBlock className="h-3 w-44 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function AdminTeacherDetailSkeleton() {
  return (
    <div className="mt-4 space-y-4" aria-busy="true" aria-label="Memuat detail absensi">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-2.5 flex flex-col items-center gap-2"
          >
            <SkeletonBlock className="h-3 w-12 rounded-md" />
            <SkeletonBlock className="h-6 w-8 rounded-md" />
          </div>
        ))}
      </div>
      <AdminTableSkeleton rows={6} cols={5} />
    </div>
  );
}

export function AdminParentDirectorySkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div
      className="mt-5 space-y-5"
      aria-busy="true"
      aria-label="Memuat data wali murid"
    >
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="md3-card px-5 py-4">
            <SkeletonBlock className="h-3 w-24 rounded-md" />
            <SkeletonBlock className="mt-2.5 h-7 w-14 rounded-md" />
            <SkeletonBlock className="mt-2 h-2.5 w-32 rounded-md" />
          </div>
        ))}
      </div>

      <div className="md3-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <SkeletonBlock className="h-[44px] w-72 rounded-xl" />
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <SkeletonBlock className="h-10 w-36 rounded-xl" />
            <SkeletonBlock className="h-10 w-full sm:w-72 rounded-xl" />
          </div>
        </div>

        <div className="overflow-x-auto rounded-[24px] border border-[var(--md-outline-variant)]">
          <table className="w-full min-w-[680px] table-fixed text-left text-[13px]">
            <colgroup>
              <col className="w-[60px]" />
              <col className="w-[28%]" />
              <col className="w-[24%]" />
              <col className="w-[30%]" />
              <col className="w-[140px]" />
            </colgroup>
            <thead className="border-b border-[var(--md-outline-variant)] bg-[var(--md-surface)]">
              <tr>
                <th className="px-4 py-3.5 text-center">
                  <SkeletonBlock className="mx-auto h-3 w-6" />
                </th>
                <th className="px-4 py-3.5">
                  <SkeletonBlock className="h-3 w-28" />
                </th>
                <th className="px-4 py-3.5">
                  <SkeletonBlock className="h-3 w-28" />
                </th>
                <th className="px-4 py-3.5">
                  <SkeletonBlock className="h-3 w-32" />
                </th>
                <th className="px-4 py-3.5 text-right">
                  <SkeletonBlock className="ml-auto h-3 w-12" />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--md-outline-variant)] bg-[var(--md-surface-container)]">
              {Array.from({ length: rows }).map((_, rIdx) => (
                <tr key={rIdx}>
                  <td className="px-4 py-4 text-center">
                    <SkeletonBlock className="mx-auto h-3.5 w-5" />
                  </td>
                  <td className="px-4 py-4 space-y-1.5">
                    <SkeletonBlock className="h-3.5 w-36" />
                    <SkeletonBlock className="h-2.5 w-20" />
                  </td>
                  <td className="px-4 py-4">
                    <SkeletonBlock className="h-3.5 w-28" />
                  </td>
                  <td className="px-4 py-4 space-y-1.5">
                    <SkeletonBlock className="h-3.5 w-32" />
                    <SkeletonBlock className="h-2.5 w-24" />
                  </td>
                  <td className="px-4 py-4 text-right">
                    <SkeletonBlock className="ml-auto h-9 w-20 rounded-xl" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminTableSkeleton({
  rows = 5,
  cols = 5,
}: {
  rows?: number;
  cols?: number;
}) {
  return (
    <div
      className="overflow-x-auto rounded-[24px] border border-[var(--md-outline-variant)]"
      aria-busy="true"
      aria-label="Memuat tabel"
    >
      <table className="w-full min-w-[600px] text-left text-xs">
        <thead className="border-b border-[var(--md-outline-variant)] bg-[var(--md-surface)]">
          <tr>
            {Array.from({ length: cols }).map((_, idx) => (
              <th key={idx} className="px-4 py-3">
                <SkeletonBlock className="h-3 w-16 rounded-md" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--md-outline-variant)] bg-[var(--md-surface-container)]">
          {Array.from({ length: rows }).map((_, rIdx) => (
            <tr key={rIdx}>
              {Array.from({ length: cols }).map((_, cIdx) => (
                <td key={cIdx} className="px-4 py-3.5">
                  <SkeletonBlock
                    className={`h-3.5 rounded-md ${
                      cIdx === 0 ? "w-8" : cIdx === cols - 1 ? "w-20 ml-auto" : "w-28"
                    }`}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
