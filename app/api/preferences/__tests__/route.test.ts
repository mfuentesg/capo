/** @jest-environment node */
import { NextRequest } from "next/server"
import { POST } from "../route"

const cookieStore = { set: jest.fn(), delete: jest.fn() }
const rpc = jest.fn()

jest.mock("next/headers", () => ({ cookies: async () => cookieStore }))
jest.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) },
    rpc
  })
}))

const post = (body: unknown, origin = "http://localhost") =>
  POST(
    new NextRequest("http://localhost/api/preferences", {
      method: "POST",
      headers: { origin, host: "localhost" },
      body: JSON.stringify(body)
    })
  )

describe("POST /api/preferences", () => {
  beforeEach(() => jest.clearAllMocks())

  it("saves a preference cookie and profile value", async () => {
    expect((await post({ key: "theme", value: "dark" })).status).toBe(204)
    expect(cookieStore.set).toHaveBeenCalledWith("NEXT_THEME", "dark", expect.any(Object))
    expect(rpc).toHaveBeenCalledWith("merge_user_preference", expect.any(Object))
  })

  it("removes the cookie for a null value", async () => {
    await post({ key: "viewFilter", value: null })
    expect(cookieStore.delete).toHaveBeenCalled()
  })

  it.each([
    { key: "theme", value: "neon" },
    { key: "constructor", value: "x" },
    { key: "selectedTeamId", value: "not-a-uuid" }
  ])("rejects %o", async (body) => {
    expect((await post(body)).status).toBe(400)
    expect(cookieStore.set).not.toHaveBeenCalled()
  })

  it("rejects another origin", async () => {
    expect((await post({ key: "theme", value: "dark" }, "http://evil.test")).status).toBe(403)
  })
})
