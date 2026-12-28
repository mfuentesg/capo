/** @jest-environment node */
import { generateToken, TOKEN_PREFIX } from "../lib/generate"
import { hashToken, parseBearer } from "../lib/token"

describe("token utilities", () => {
  it("generates a prefixed token whose hash is the sha256 hex of the token", async () => {
    const { token, hash } = await generateToken()
    expect(token.startsWith(TOKEN_PREFIX)).toBe(true)
    expect(token.length).toBeGreaterThan(TOKEN_PREFIX.length + 40)
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    expect(hashToken(token)).toBe(hash)
  })

  it("never repeats", async () => {
    expect((await generateToken()).token).not.toBe((await generateToken()).token)
  })

  it("parses a bearer header", () => {
    expect(parseBearer("Bearer capo_abc")).toBe("capo_abc")
    expect(parseBearer("bearer capo_abc")).toBe("capo_abc")
  })

  it.each([null, "", "Bearer", "Bearer ", "Basic abc", "capo_abc", "Bearer a b"])(
    "rejects %p",
    (h) => expect(parseBearer(h)).toBeNull()
  )
})
