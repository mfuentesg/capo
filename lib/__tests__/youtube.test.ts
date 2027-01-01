import { normalizeYouTubeUrl } from "@/lib/youtube"

const ID = "dQw4w9WgXcQ"

describe("normalizeYouTubeUrl", () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?v=${ID}&t=42s`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://music.youtube.com/watch?v=${ID}&si=abc`,
    `https://youtu.be/${ID}?si=abc`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/live/${ID}`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube-nocookie.com/embed/${ID}`
  ])("keeps %s", (url) => {
    expect(normalizeYouTubeUrl(url)).toBe(url)
  })

  it("trims, adds https and upgrades http", () => {
    expect(normalizeYouTubeUrl(`  youtu.be/${ID} `)).toBe(`https://youtu.be/${ID}`)
    expect(normalizeYouTubeUrl(`HTTP://WWW.YouTube.com/watch?v=${ID}`)).toBe(
      `https://www.youtube.com/watch?v=${ID}`
    )
  })

  it.each([
    "",
    "not a url",
    `https://vimeo.com/${ID}`,
    `https://youtube.com.evil.test/watch?v=${ID}`,
    `https://evil.test/?u=https://youtu.be/${ID}`,
    `https://user@youtube.com/watch?v=${ID}`,
    `https://youtube.com:8080/watch?v=${ID}`,
    `ftp://youtube.com/watch?v=${ID}`,
    "javascript:alert(1)",
    "https://www.youtube.com/",
    "https://www.youtube.com/watch",
    "https://www.youtube.com/watch?v=short",
    `https://www.youtube.com/playlist?list=${ID}`,
    "https://www.youtube.com/@channel",
    `https://youtu.be/${ID}/extra`,
    `https://youtu.be/${ID}?x=${"a".repeat(500)}`
  ])("rejects %s", (url) => {
    expect(normalizeYouTubeUrl(url)).toBeNull()
  })
})
