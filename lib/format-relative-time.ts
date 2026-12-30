/**
 * How long ago a date was, as a compact label ("3 days ago", "hace 2 sem.") for
 * space-constrained UI like badges. Always treats dateStr as in the past.
 */
export function formatCompactRelativeTime(
  dateStr: string,
  locale: string = "en",
  referenceDate: Date = new Date()
): string {
  const diffDays = Math.max(
    0,
    Math.floor((referenceDate.getTime() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24))
  )
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" })

  if (diffDays < 7) return format.format(-diffDays, "day")
  if (diffDays < 30) return format.format(-Math.floor(diffDays / 7), "week")
  if (diffDays < 365) return format.format(-Math.floor(diffDays / 30), "month")
  return format.format(-Math.floor(diffDays / 365), "year")
}
