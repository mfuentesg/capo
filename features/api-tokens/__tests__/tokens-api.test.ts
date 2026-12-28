/** @jest-environment node */
import { createClient } from "@/lib/supabase/client"
import {
  createApiToken,
  deleteApiToken,
  listApiTokens,
  regenerateApiToken,
  revokeApiToken
} from "../api/tokens"
import { hashToken } from "../lib/token"

jest.mock("@/lib/supabase/client", () => ({ createClient: jest.fn() }))

const COLUMNS = "id,name,created_at,last_used_at,revoked_at,include_personal,team_ids"
const row = { id: "a", name: "n", created_at: "t", last_used_at: null, revoked_at: null }

// Records every builder call; awaiting the chain yields `result`.
function chain(result: unknown) {
  const calls: unknown[][] = []
  const builder: Record<string, unknown> = {
    then: (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve)
  }
  for (const m of ["select", "insert", "update", "delete", "eq", "is", "order", "single"]) {
    builder[m] = (...args: unknown[]) => {
      calls.push([m, ...args])
      return builder
    }
  }
  return { builder, calls }
}

const getSession = jest.fn()
const rpc = jest.fn()
const from = jest.fn()

beforeEach(() => {
  jest.clearAllMocks()
  ;(createClient as jest.Mock).mockReturnValue({ auth: { getSession }, from, rpc })
  getSession.mockResolvedValue({ data: { session: { user: { id: "user-1" } } } })
})

describe("api token data access", () => {
  it("lists the granted columns only, without filtering on user_id", async () => {
    const q = chain({ data: [row], error: null })
    from.mockReturnValue(q.builder)
    expect(await listApiTokens()).toEqual([row])
    expect(q.calls).toEqual([
      ["select", COLUMNS],
      ["order", "created_at", { ascending: false }]
    ])
  })

  it("inserts only the hash and returns the new row with the plaintext token", async () => {
    const q = chain({ data: row, error: null })
    from.mockReturnValue(q.builder)
    const result = await createApiToken("  laptop  ", { includePersonal: false, teamIds: ["t1"] })
    const inserted = q.calls[0][1] as Record<string, string>
    expect(Object.keys(inserted).sort()).toEqual([
      "include_personal",
      "name",
      "team_ids",
      "token_hash",
      "user_id"
    ])
    expect(inserted).toMatchObject({
      name: "laptop",
      user_id: "user-1",
      include_personal: false,
      team_ids: ["t1"]
    })
    expect(inserted.token_hash).toBe(hashToken(result.token))
    expect(q.calls[1]).toEqual(["select", COLUMNS])
    expect(result.row).toEqual(row)
  })

  it("rejects an empty name or a missing session without inserting", async () => {
    const scope = { includePersonal: true, teamIds: [] }
    await expect(createApiToken("  ", scope)).rejects.toThrow()
    await expect(createApiToken("x", { includePersonal: false, teamIds: [] })).rejects.toThrow()
    getSession.mockResolvedValue({ data: { session: null } })
    await expect(createApiToken("x", scope)).rejects.toThrow("Not authenticated")
    expect(from).not.toHaveBeenCalled()
  })

  it("revoking twice is harmless: only a live row is updated", async () => {
    const q = chain({ error: null })
    from.mockReturnValue(q.builder)
    await revokeApiToken("a")
    expect(q.calls.slice(1)).toEqual([
      ["eq", "id", "a"],
      ["is", "revoked_at", null]
    ])
  })

  it("regenerates through the database function, sending only the new hash", async () => {
    rpc.mockResolvedValue({ data: [row], error: null })
    const result = await regenerateApiToken("a")
    expect(rpc).toHaveBeenCalledWith("rotate_api_token", {
      p_id: "a",
      p_token_hash: hashToken(result.token)
    })
    expect(result.row).toEqual(row)
  })

  it("fails to regenerate a token that is revoked or not the user's", async () => {
    rpc.mockResolvedValue({ data: [], error: null })
    await expect(regenerateApiToken("a")).rejects.toThrow()
  })

  it("deletes by id and fails when nothing was deleted", async () => {
    const ok = chain({ data: [{ id: "a" }], error: null })
    from.mockReturnValue(ok.builder)
    await deleteApiToken("a")
    expect(ok.calls).toEqual([["delete"], ["eq", "id", "a"], ["select", "id"]])
    from.mockReturnValue(chain({ data: [], error: null }).builder)
    await expect(deleteApiToken("a")).rejects.toThrow()
  })
})
