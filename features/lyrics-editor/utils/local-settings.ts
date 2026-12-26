/** Display settings kept on this device. Storage can be unavailable (private mode), so never throw. */
export interface LocalSongSettings {
  transpose: number
  capo: number
}

const FONT_KEY = "capo:font-size"
const songKey = (songId: string) => `capo:song-settings:${songId}`

function read<T>(key: string): T | null {
  try {
    const value = window.localStorage.getItem(key)
    return value ? (JSON.parse(value) as T) : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // The choice still applies to this visit
  }
}

export const readFontSize = () => read<number>(FONT_KEY)
export const writeFontSize = (fontSize: number) => write(FONT_KEY, fontSize)
export const readSongSettings = (songId: string) => read<LocalSongSettings>(songKey(songId))
export const writeSongSettings = (songId: string, settings: LocalSongSettings) =>
  write(songKey(songId), settings)
