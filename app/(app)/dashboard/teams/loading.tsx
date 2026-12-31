import { Skeleton } from "@/components/ui/skeleton"

export default function TeamsLoading() {
  return (
    <div className="min-h-screen bg-background px-4 pt-6 pb-16 sm:px-6 sm:pt-10 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="flex h-8 items-center justify-between">
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-8 w-32 rounded-full" />
        </div>
        <Skeleton className="mt-5 h-10 w-full rounded-full sm:max-w-xs" />
        <div className="mt-6 sm:mt-8">
          {["w-3/5", "w-2/5", "w-1/2"].map((width) => (
            <div key={width} className="flex items-center gap-3 py-4 sm:gap-5">
              <Skeleton className="size-10 shrink-0 rounded-lg" />
              <div className="flex-1 space-y-2">
                <Skeleton className={`h-7 sm:h-9 ${width}`} />
                <Skeleton className="h-4 w-36 sm:hidden" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
