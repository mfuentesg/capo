export const YOUTUBE_URL_MAX = 500

const WATCH_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"]
const EMBED_HOSTS = ["youtube-nocookie.com", "www.youtube-nocookie.com"]
const VIDEO_ID = /^[\w-]{11}$/

function videoId({ hostname, pathname, searchParams }: URL): string | null {
  const [first, second, ...rest] = pathname.split("/").filter(Boolean)
  if (rest.length > 0) return null
  if (hostname === "youtu.be") return second ? null : (first ?? null)
  if (WATCH_HOSTS.includes(hostname)) {
    if (first === "watch" && !second) return searchParams.get("v")
    return ["shorts", "live", "embed"].includes(first) ? (second ?? null) : null
  }
  if (EMBED_HOSTS.includes(hostname)) return first === "embed" ? (second ?? null) : null
  return null
}

/**
 * The link to a YouTube video as it is stored (always https), or null when the text is not one.
 * Playlists and channels are not videos. Mirrors the check on `songs.youtube_url`.
 */
export function normalizeYouTubeUrl(input: string): string | null {
  const text = input.trim()
  let url: URL
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`)
  } catch {
    return null
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null
  if (url.username || url.password || url.port) return null
  url.protocol = "https:"
  if (!VIDEO_ID.test(videoId(url) ?? "")) return null
  const normalized = url.toString()
  return normalized.length <= YOUTUBE_URL_MAX ? normalized : null
}
