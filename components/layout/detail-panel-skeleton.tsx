import { Skeleton } from "@/components/ui/skeleton"

/**
 * The wide screen's right panel while a list page loads, shaped like its "nothing selected" state.
 * Left blank, the list column alone looked like a phone screen that then grew.
 */
export function DetailPanelSkeleton() {
  return (
    <div
      aria-hidden
      className="relative hidden flex-1 flex-col items-start justify-end overflow-hidden p-12 lg:flex"
    >
      <Skeleton className="absolute left-1/2 top-[45%] size-64 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-50" />
      <Skeleton className="h-1 w-9" />
      <Skeleton className="mt-5 h-5 w-52" />
      <Skeleton className="mt-4 h-4 w-80" />
      <Skeleton className="mt-2 h-4 w-56" />
    </div>
  )
}
