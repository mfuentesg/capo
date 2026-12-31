import { Skeleton } from "@/components/ui/skeleton"

export default function InvitationsLoading() {
  return (
    <div className="min-h-screen bg-background px-4 pt-4 pb-16 sm:px-6 sm:pt-8 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="mt-6 h-7 w-56 sm:mt-10 lg:h-8" />
        <div className="mt-8 space-y-12">
          {[0, 1].map((i) => (
            <div key={i}>
              <Skeleton className="h-8 w-3/5 sm:h-10" />
              <Skeleton className="mt-3 h-4 w-64 max-w-full" />
              <Skeleton className="mt-5 h-10 w-28 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
