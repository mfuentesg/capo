import { stripChords } from "@/lib/strip-chords"

/** Lowercase, without accents or punctuation, with a space before every word */
export const fold = (text: string) =>
  " " +
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .join(" ")

/** Every typed word starts a word of the folded text */
export const matches = (folded: string, query: string) => {
  const words = fold(query).split(" ").filter(Boolean)
  return words.length > 0 && words.every((word) => folded.includes(` ${word}`))
}

export interface SongText {
  /** The words of the lyrics and notes, ready to be matched */
  folded: string
  /** The same words as they are written, one line each */
  lines: string[]
}

export const indexSongText = (lyrics: string, notes: string): SongText => {
  // Chords sit inside words ("Cora[G]zón"), so they have to go before anything is matched
  const lines = `${stripChords(lyrics)}\n${notes}`
    .split("\n")
    .map((line) => line.trim())
    // {comment: ...} and the like are not lyrics
    .filter((line) => line && !line.startsWith("{"))
  return { lines, folded: fold(lines.join(" ")) }
}

/** The line that best shows why the song was found */
export const snippet = ({ lines }: SongText, query: string) => {
  const words = fold(query).split(" ").filter(Boolean)
  const found = (line: string) => {
    const folded = fold(line)
    return words.filter((word) => folded.includes(` ${word}`)).length
  }
  return lines.reduce<{ line?: string; count: number }>(
    (best, line) => {
      const count = found(line)
      return count > best.count ? { line, count } : best
    },
    { count: 0 }
  ).line
}

/**
 * Songs found by title first, then by title and artist, then by what is sung. Each keeps the order
 * it came in.
 */
export function searchSongs<T extends { id: string; title: string; artist: string }>(
  songs: T[],
  texts: Map<string, SongText>,
  query: string
) {
  const ranked: { song: T; rank: number; line?: string }[] = []
  for (const song of songs) {
    const name = fold(`${song.title} ${song.artist}`)
    const text = texts.get(song.id)
    if (matches(fold(song.title), query)) ranked.push({ song, rank: 0 })
    else if (matches(name, query)) ranked.push({ song, rank: 1 })
    else if (text && matches(name + text.folded, query))
      ranked.push({ song, rank: 2, line: snippet(text, query) })
  }
  return ranked.sort((a, b) => a.rank - b.rank)
}
