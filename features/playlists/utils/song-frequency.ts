/**
 * How often a song has appeared across playlists in the current context,
 * and when it was last played.
 */
export interface SongFrequency {
  /** Times it has been played, up to today. */
  count: number
  lastPlayedDate: string | null
  /** The nearest later playlist that has it. */
  upcomingDate?: string
}

export interface SongFrequencySourceRow {
  songId: string
  date: string | null
  createdAt: string
}

/** Today on the reader's calendar, as `YYYY-MM-DD`. */
function calendarDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/**
 * Aggregates raw playlist_songs/playlists rows into a per-song play count
 * and last-played date. Uses the playlist's own date field when set,
 * falling back to when the song was added (created_at) otherwise.
 * A playlist dated after today has not been played yet.
 */
export function computeSongFrequencies(
  rows: SongFrequencySourceRow[],
  referenceDate: Date = new Date()
): Map<string, SongFrequency> {
  const result = new Map<string, SongFrequency>()
  const today = calendarDay(referenceDate)

  for (const row of rows) {
    const playedDate = row.date ?? row.createdAt
    const entry = result.get(row.songId) ?? { count: 0, lastPlayedDate: null }
    result.set(row.songId, entry)

    if (row.date && row.date.slice(0, 10) > today) {
      if (!entry.upcomingDate || row.date < entry.upcomingDate) entry.upcomingDate = row.date
      continue
    }

    entry.count += 1
    if (!entry.lastPlayedDate || playedDate > entry.lastPlayedDate) {
      entry.lastPlayedDate = playedDate
    }
  }

  return result
}

/** Songs repeated within this many days of the reference date get flagged. */
export const SONG_REPETITION_WINDOW_DAYS = 14

/**
 * Whether a song was played recently enough to flag as a likely repeat,
 * relative to referenceDate (defaults to now).
 */
export function isRecentlyPlayed(
  lastPlayedDate: string | null,
  referenceDate: Date = new Date(),
  windowDays: number = SONG_REPETITION_WINDOW_DAYS
): boolean {
  if (!lastPlayedDate) return false

  const diffDays =
    (referenceDate.getTime() - new Date(lastPlayedDate).getTime()) / (1000 * 60 * 60 * 24)

  return diffDays >= 0 && diffDays <= windowDays
}

/** What a song's badge warns about. */
export interface SongFrequencyBadgeInfo {
  count: number
  isRecentlyPlayed: boolean
  lastPlayedDate: string | null
  upcomingDate?: string
}

/**
 * A song's badge, only when it is worth a warning: played lately or already scheduled.
 */
export function getFrequencyBadgeInfo(
  songId: string,
  frequencies: Map<string, SongFrequency>,
  referenceDate: Date = new Date()
): SongFrequencyBadgeInfo | undefined {
  const frequency = frequencies.get(songId)
  if (!frequency) return undefined

  const recent = isRecentlyPlayed(frequency.lastPlayedDate, referenceDate)
  if (!recent && !frequency.upcomingDate) return undefined

  return { ...frequency, isRecentlyPlayed: recent }
}
