import { Skeleton } from "@/components/ui/skeleton"

export default function SharedPlaylistLoading() {
  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-background">
      <main className="mx-auto max-w-2xl px-4 pb-20 pt-4 sm:pt-8">
        {/* Header */}
        <div className="mb-5 rounded-2xl border border-border/50 p-5 sm:mb-6 sm:p-7">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="mt-2.5 h-5 w-40" />
          <div className="mt-4 flex gap-2">
            <Skeleton className="h-11 flex-1 sm:h-10 sm:w-28 sm:flex-initial" />
            <Skeleton className="h-11 flex-1 sm:h-10 sm:w-28 sm:flex-initial" />
          </div>
        </div>

        {/* Songs list */}
        <div className="divide-y rounded-xl border bg-card overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center min-h-16 gap-3 px-4 py-3">
              <Skeleton className="h-3.5 w-4 shrink-0" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-8 w-9 rounded-md" />
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
