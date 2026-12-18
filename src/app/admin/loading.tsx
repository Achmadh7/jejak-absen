import {
  AdminOverviewSkeleton,
  SkeletonBlock,
} from "@/components/AdminSkeletons";

export default function AdminLoading() {
  return (
    <div className="min-h-screen bg-[var(--md-surface)] pb-[calc(92px+env(safe-area-inset-bottom))] md:pb-10">
      <div className="sticky top-0 z-40 mx-auto w-full max-w-[1380px] px-3 pt-3 sm:px-6 lg:px-8">
        <div className="flex h-[58px] items-center justify-between gap-3 rounded-full border border-[#E4E0D6]/90 bg-white/88 px-3.5 shadow-[0_10px_30px_-12px_rgba(11,32,39,0.14),0_2px_6px_-2px_rgba(11,32,39,0.06)] backdrop-blur-xl md:px-4">
          <div className="flex items-center gap-2.5">
            <SkeletonBlock className="h-9 w-9 rounded-full" />
            <div className="space-y-1">
              <SkeletonBlock className="h-3.5 w-24 rounded-md" />
              <SkeletonBlock className="h-2.5 w-16 rounded-md" />
            </div>
          </div>
          <div className="hidden items-center gap-1.5 rounded-full bg-[#F1EEE6]/80 p-1 md:flex">
            {Array.from({ length: 5 }).map((_, idx) => (
              <SkeletonBlock key={idx} className="h-8 w-20 rounded-full" />
            ))}
          </div>
          <SkeletonBlock className="h-9 w-24 rounded-full" />
        </div>
      </div>

      <main className="mx-auto w-full max-w-[1380px] px-3 pt-5 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-2">
            <SkeletonBlock className="h-3 w-36 rounded-md" />
            <SkeletonBlock className="h-7 w-64 rounded-lg" />
          </div>
          <div className="flex items-center gap-2">
            <SkeletonBlock className="h-9 w-36 rounded-full" />
            <SkeletonBlock className="h-9 w-28 rounded-full" />
          </div>
        </div>
        <AdminOverviewSkeleton />
      </main>
    </div>
  );
}
