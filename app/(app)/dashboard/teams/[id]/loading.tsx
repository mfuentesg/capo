import { Skeleton } from "@/components/ui/skeleton"

export default function TeamDetailLoading() {
  return (
    <div className="min-h-screen bg-background px-4 pt-4 pb-16 sm:px-6 sm:pt-8 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-12 sm:space-y-16">
        <div>
          <Skeleton className="h-8 w-32" />
          <Skeleton className="mt-6 size-13 rounded-lg sm:mt-10 sm:size-14" />
          <Skeleton className="mt-3 h-9 w-3/5 sm:h-13" />
          <Skeleton className="mt-4 h-4 w-48" />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <Skeleton className="h-6 w-28" />
            <Skeleton className="h-8 w-36 rounded-full" />
          </div>
          <div className="mt-6 gap-x-6 sm:grid sm:grid-cols-[12rem_minmax(0,1fr)]">
            <Skeleton className="mb-3 h-4 w-20 sm:mt-2" />
            <div className="space-y-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="size-9 shrink-0 rounded-full" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
