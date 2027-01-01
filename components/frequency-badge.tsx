import { CalendarClock, Repeat } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { useTranslation } from "@/hooks/use-translation"
import { getFrequencyColorClasses } from "@/lib/badge-colors"
import { formatCompactRelativeTime } from "@/lib/format-relative-time"
import { formatShortDate } from "@/lib/utils"
import { cn } from "@/lib/utils"

export interface FrequencyBadgeInfo {
  count: number
  isRecentlyPlayed: boolean
  lastPlayedDate: string | null
  upcomingDate?: string
}

export function FrequencyBadge({ frequency }: { frequency: FrequencyBadgeInfo }) {
  const { t, locale } = useTranslation()
  const { count, isRecentlyPlayed, lastPlayedDate, upcomingDate } = frequency
  // A coming playlist says more than an old play, but not more than a recent one.
  const showPlayed = lastPlayedDate !== null && (isRecentlyPlayed || !upcomingDate)
  const Icon = showPlayed ? Repeat : CalendarClock

  return (
    <Badge
      variant="outline"
      className={cn("gap-1 text-xs", getFrequencyColorClasses(isRecentlyPlayed))}
      suppressHydrationWarning
    >
      <Icon className="h-3 w-3" />
      {showPlayed
        ? `${count}× · ${formatCompactRelativeTime(lastPlayedDate, locale)}`
        : t.songs.scheduled.replace("{date}", formatShortDate(upcomingDate!, locale))}
    </Badge>
  )
}
