import { Skeleton } from "@/components/ui/skeleton"

export default function SongsLoading() {
  return (
    <div className="h-[calc(100dvh-4rem-var(--bottom-nav,0px))] flex bg-background">
      {/* Left panel — list */}
      <div className="w-full lg:w-[35%] min-w-0 flex flex-col border-r">
        <div className="border-b p-4 lg:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="flex items-center gap-2">
              <Skeleton className="h-7 w-20" />
              <Skeleton className="h-5 w-7 rounded-full" />
            </div>
            {/* Import + Add buttons, like the real header */}
            <div className="flex items-center gap-2">
              <Skeleton className="h-8 flex-1 rounded-full sm:w-24 sm:flex-initial" />
              <Skeleton className="h-8 flex-1 rounded-full sm:w-24 sm:flex-initial" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2">
            <Skeleton className="h-9 flex-1" />
            <Skeleton className="h-9 w-10 shrink-0 sm:w-24" />
          </div>
        </div>
        <div className="flex-1 overflow-hidden p-3 space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 rounded-xl border p-3">
              <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
              <div className="flex-1 min-w-0 space-y-2">
                <Skeleton className="h-4 w-3/5" />
                <div className="flex gap-1.5">
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="h-5 w-12 rounded-full" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right panel — detail placeholder */}
      <div className="hidden lg:flex flex-1 bg-muted/30" />
    </div>
  )
}
