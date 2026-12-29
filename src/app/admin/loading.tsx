import {
  AdminOverviewSkeleton,
  SkeletonBlock,
} from "@/components/AdminSkeletons";

export default function AdminLoading() {
  return (
    <div className="flex min-h-screen gap-3 bg-[var(--md-surface)] p-3 md:gap-4 md:p-3">
      {/* Desktop S4 Inset Floating Card Sidebar Skeleton */}
      <aside className="sticky top-3 hidden h-[calc(100vh-24px)] w-[244px] shrink-0 flex-col justify-between rounded-[24px] border border-[var(--coui-glass-border)] bg-[var(--md-surface-container)] p-3 shadow-[var(--coui-card-shadow)] md:flex">
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 border-b border-[var(--md-outline-variant)] px-1 pb-3">
            <SkeletonBlock className="h-9 w-9 rounded-xl" />
            <div className="space-y-1.5">
              <SkeletonBlock className="h-3.5 w-24 rounded-md" />
              <SkeletonBlock className="h-2.5 w-16 rounded-md" />
            </div>
          </div>
          {Array.from({ length: 3 }).map((_, gIdx) => (
            <div key={gIdx} className="space-y-1.5">
              <SkeletonBlock className="mx-2 h-2.5 w-16 rounded-md" />
              <SkeletonBlock className="h-10 w-full rounded-xl" />
              <SkeletonBlock className="h-10 w-full rounded-xl" />
            </div>
          ))}
        </div>
        <div className="space-y-2 border-t border-[var(--md-outline-variant)] pt-3">
          <SkeletonBlock className="h-9 w-full rounded-xl" />
          <SkeletonBlock className="h-20 w-full rounded-xl" />
        </div>
      </aside>

      {/* Right Workspace Skeleton */}
      <div className="min-w-0 flex-1 space-y-4 px-0.5 py-1 md:px-2 md:py-2">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[var(--coui-glass-border)] bg-[var(--md-surface-container)] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <SkeletonBlock className="h-9 w-9 rounded-xl md:hidden" />
            <div className="space-y-1.5">
              <SkeletonBlock className="h-2.5 w-28 rounded-md" />
              <SkeletonBlock className="h-6 w-52 rounded-lg" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <SkeletonBlock className="h-10 w-36 rounded-xl" />
            <SkeletonBlock className="h-10 w-28 rounded-xl" />
          </div>
        </div>
        <AdminOverviewSkeleton />
      </div>
    </div>
  );
}
