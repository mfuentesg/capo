import { DetailPanelSkeleton } from "@/components/layout/detail-panel-skeleton"
import { Skeleton } from "@/components/ui/skeleton"

export default function PlaylistsLoading() {
  return (
    <div className="h-[calc(100dvh-4rem-var(--bottom-nav,0px))] flex bg-background">
      {/* Left panel — list */}
      <div className="w-full lg:w-[35%] min-w-0 lg:min-w-[360px] flex flex-col border-r">
        <div className="border-b p-4 lg:p-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-5 w-7 rounded-full" />
            </div>
            <Skeleton className="h-8 w-28 rounded-full" />
          </div>
          <div className="mt-4 flex items-center gap-2">
            <Skeleton className="h-9 flex-1" />
            <Skeleton className="h-9 w-10 shrink-0 sm:w-24" />
          </div>
        </div>
        <div className="flex-1 space-y-2.5 overflow-hidden px-3 pt-4 lg:px-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3.5 rounded-xl bg-card px-4 py-3.5">
              <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
              <div className="flex-1 min-w-0 space-y-2">
                <Skeleton className="h-4 w-3/5" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right panel — detail placeholder */}
      <DetailPanelSkeleton />
    </div>
  )
}
