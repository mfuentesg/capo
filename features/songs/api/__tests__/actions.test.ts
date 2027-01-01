import { createClient } from "@/lib/supabase/server"
import {
  getSongs as getSongsApi,
  getSongsAllBuckets as getSongsAllBucketsApi,
  createSong as createSongApi,
  deleteSong as deleteSongApi,
  updateSong as updateSongApi,
  transferSongToTeam as transferSongToTeamApi
} from "../songsApi"
import {
  getAllUserSongSettings,
  getUserSongSettings as getUserSongSettingsApi,
  upsertUserSongSettings as upsertUserSongSettingsApi
} from "../user-song-settings-api"
import {
  getUserProfileData as getUserProfileDataApi,
  upsertUserPreferences as upsertUserPreferencesApi
} from "../user-preferences-api"
import {
  getSongsAction,
  getSongsAllBucketsAction,
  createSongAction,
  deleteSongAction,
  getAllUserSongSettingsAction,
  getUserSongSettingsAction,
  upsertUserSongSettingsAction,
  getUserProfileDataAction,
  upsertUserPreferencesAction,
  transferSongToTeamAction,
  updateSongAction,
  importSongFromCifraClubAction
} from "../actions"

jest.mock("@/features/auth/server", () => ({
  // Mirrors the real helper: identity comes from the verified JWT claims
  getAuthUserId: async (supabase: { auth: { getClaims: () => Promise<{ data: { claims?: { sub?: string } } | null }> } }) =>
    (await supabase.auth.getClaims()).data?.claims?.sub ?? null
}))

jest.mock("@/lib/supabase/server", () => ({
  createClient: jest.fn()
}))

jest.mock("../songsApi", () => ({
  getSongs: jest.fn(),
  getSongsAllBuckets: jest.fn(),
  createSong: jest.fn(),
  updateSong: jest.fn(),
  deleteSong: jest.fn(),
  transferSongToTeam: jest.fn()
}))

jest.mock("../user-song-settings-api", () => ({
  getAllUserSongSettings: jest.fn(),
  getUserSongSettings: jest.fn(),
  upsertUserSongSettings: jest.fn()
}))

jest.mock("../user-preferences-api", () => ({
  getUserProfileData: jest.fn(),
  upsertUserPreferences: jest.fn()
}))

jest.mock("../tags-api", () => ({
  getTagAssignmentsForSongs: jest.fn().mockResolvedValue(new Map()),
  getTagsForContext: jest.fn().mockResolvedValue([]),
  getTagsForUser: jest.fn().mockResolvedValue([]),
  createTag: jest.fn(),
  deleteTag: jest.fn(),
  setSongTags: jest.fn()
}))

describe("song actions", () => {
  const mockSupabase = { id: "supabase-client" }

  beforeEach(() => {
    jest.clearAllMocks()
    ;(createClient as jest.Mock).mockResolvedValue(mockSupabase)
  })

  it("creates a song", async () => {
    const song = {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      title: "Amazing Grace",
      artist: "Traditional",
      key: "C",
      bpm: 120,
      lyrics: "",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z"
    }
    ;(createSongApi as jest.Mock).mockResolvedValue(song)

    const result = await createSongAction({ title: "Amazing Grace" }, "cccccccc-cccc-4ccc-8ccc-cccccccccccc")

    expect(result).toEqual(song)
    expect(createSongApi).toHaveBeenCalledWith(mockSupabase, { title: "Amazing Grace" }, "cccccccc-cccc-4ccc-8ccc-cccccccccccc")
  })

  it("updates a song without revalidating routes", async () => {
    const updatedSong = {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      title: "Updated Song",
      artist: "",
      key: "",
      bpm: 0,
      lyrics: "",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z"
    }
    ;(updateSongApi as jest.Mock).mockResolvedValue(updatedSong)

    const result = await updateSongAction("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", { title: "Updated Song" })

    expect(result).toEqual(updatedSong)
    expect(updateSongApi).toHaveBeenCalledWith(mockSupabase, "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", { title: "Updated Song" })
  })

  it("saves a YouTube link with its scheme, and an empty one as removal", async () => {
    const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
    await updateSongAction(id, { youtubeUrl: " youtu.be/dQw4w9WgXcQ " })
    expect(updateSongApi).toHaveBeenLastCalledWith(mockSupabase, id, {
      youtubeUrl: "https://youtu.be/dQw4w9WgXcQ"
    })
    await updateSongAction(id, { youtubeUrl: "" })
    expect(updateSongApi).toHaveBeenLastCalledWith(mockSupabase, id, { youtubeUrl: "" })
  })

  it("rejects a link that is not a YouTube video", async () => {
    ;(updateSongApi as jest.Mock).mockClear()
    await expect(
      updateSongAction("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", {
        youtubeUrl: "https://vimeo.com/1"
      })
    ).rejects.toThrow()
    expect(updateSongApi).not.toHaveBeenCalled()
  })

  it("deletes a song", async () => {
    await deleteSongAction("77777777-7777-4777-8777-777777777777")

    expect(deleteSongApi).toHaveBeenCalledWith(mockSupabase, "77777777-7777-4777-8777-777777777777")
  })
})

describe("transferSongToTeamAction", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it("throws Unauthorized when no user is authenticated", async () => {
    ;(createClient as jest.Mock).mockResolvedValue({
      auth: { getClaims: jest.fn().mockResolvedValue({ data: null, error: null }) }
    })

    await expect(transferSongToTeamAction("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "dddddddd-dddd-4ddd-8ddd-dddddddddddd")).rejects.toThrow("Unauthorized")
    expect(transferSongToTeamApi).not.toHaveBeenCalled()
  })

  it("transfers song to team", async () => {
    const mockSupabase = {
      auth: { getClaims: jest.fn().mockResolvedValue({ data: { claims: { sub: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" } }, error: null }) }
    }
    ;(createClient as jest.Mock).mockResolvedValue(mockSupabase)
    ;(transferSongToTeamApi as jest.Mock).mockResolvedValue(undefined)

    await transferSongToTeamAction("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "dddddddd-dddd-4ddd-8ddd-dddddddddddd")

    expect(transferSongToTeamApi).toHaveBeenCalledWith(mockSupabase, "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "dddddddd-dddd-4ddd-8ddd-dddddddddddd")
  })
})

describe("getAllUserSongSettingsAction", () => {
  it("returns empty array when no user is authenticated", async () => {
    ;(createClient as jest.Mock).mockResolvedValue({
      auth: { getClaims: jest.fn().mockResolvedValue({ data: null, error: null }) }
    })

    const result = await getAllUserSongSettingsAction()

    expect(result).toEqual([])
  })

  it("calls getAllUserSongSettings with supabase and userId", async () => {
    const mockSupabase = {
      auth: { getClaims: jest.fn().mockResolvedValue({ data: { claims: { sub: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" } }, error: null }) }
    }
    ;(createClient as jest.Mock).mockResolvedValue(mockSupabase)
    ;(getAllUserSongSettings as jest.Mock).mockResolvedValue([
      { songId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", capo: 2, transpose: 0, fontSize: undefined }
    ])

    const result = await getAllUserSongSettingsAction()

    expect(getAllUserSongSettings).toHaveBeenCalledWith(mockSupabase, "cccccccc-cccc-4ccc-8ccc-cccccccccccc")
    expect(result).toEqual([{ songId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", capo: 2, transpose: 0, fontSize: undefined }])
  })
})

describe("getSongsAction", () => {
  const mockSupabase = { id: "supabase-client" }
  const context = { type: "personal" as const, userId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" }
  const songs = [{ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", title: "Song", artist: "", key: "C", bpm: 120, tags: [] }]
  const settings = [{ songId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", capo: 2, transpose: 0 }]

  beforeEach(() => {
    jest.clearAllMocks()
    ;(createClient as jest.Mock).mockResolvedValue(mockSupabase)
  })

  it("fetches songs and settings in parallel and merges them", async () => {
    ;(getSongsApi as jest.Mock).mockResolvedValue(songs)
    ;(getAllUserSongSettings as jest.Mock).mockResolvedValue(settings)

    const result = await getSongsAction(context)

    expect(getSongsApi).toHaveBeenCalledWith(mockSupabase, context, undefined)
    expect(getAllUserSongSettings).toHaveBeenCalledWith(mockSupabase, "cccccccc-cccc-4ccc-8ccc-cccccccccccc")
    expect(result).toEqual([{ ...songs[0], userSettings: settings[0], tags: [] }])
  })

  it("sets userSettings to null for songs without saved settings", async () => {
    ;(getSongsApi as jest.Mock).mockResolvedValue(songs)
    ;(getAllUserSongSettings as jest.Mock).mockResolvedValue([])

    const result = await getSongsAction(context)

    expect(result).toEqual([{ ...songs[0], userSettings: null }])
  })
})

describe("getSongsAllBucketsAction", () => {
  const mockSupabase = { id: "supabase-client" }
  const songs = [{ id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", title: "Another", artist: "", key: "G", bpm: 90, tags: [] }]

  beforeEach(() => {
    jest.clearAllMocks()
    ;(createClient as jest.Mock).mockResolvedValue(mockSupabase)
  })

  it("fetches all-bucket songs with settings merged", async () => {
    const settings = [{ songId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", capo: 0, transpose: 1 }]
    ;(getSongsAllBucketsApi as jest.Mock).mockResolvedValue(songs)
    ;(getAllUserSongSettings as jest.Mock).mockResolvedValue(settings)

    const result = await getSongsAllBucketsAction("cccccccc-cccc-4ccc-8ccc-cccccccccccc", ["dddddddd-dddd-4ddd-8ddd-dddddddddddd"], [
      { id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", name: "Band", icon: null }
    ])

    expect(getSongsAllBucketsApi).toHaveBeenCalledWith(
      mockSupabase,
      "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      ["dddddddd-dddd-4ddd-8ddd-dddddddddddd"],
      [{ id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", name: "Band", icon: null }],
      undefined
    )
    expect(result).toEqual([{ ...songs[0], userSettings: settings[0] }])
  })
})

describe("getUserSongSettingsAction", () => {
  it("returns null when no user is authenticated", async () => {
    ;(createClient as jest.Mock).mockResolvedValue({
      auth: { getClaims: jest.fn().mockResolvedValue({ data: null, error: null }) }
    })

    const result = await getUserSongSettingsAction("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")

    expect(result).toBeNull()
    expect(getUserSongSettingsApi).not.toHaveBeenCalled()
  })

  it("calls getUserSongSettings with supabase, userId, and songId", async () => {
    const settings = { songId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", capo: 1, transpose: 0 }
    const mockSupabase = {
      auth: { getClaims: jest.fn().mockResolvedValue({ data: { claims: { sub: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" } }, error: null }) }
    }
    ;(createClient as jest.Mock).mockResolvedValue(mockSupabase)
    ;(getUserSongSettingsApi as jest.Mock).mockResolvedValue(settings)

    const result = await getUserSongSettingsAction("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")

    expect(getUserSongSettingsApi).toHaveBeenCalledWith(mockSupabase, "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa")
    expect(result).toEqual(settings)
  })
})

describe("upsertUserSongSettingsAction", () => {
  it("throws Unauthorized when no user is authenticated", async () => {
    ;(createClient as jest.Mock).mockResolvedValue({
      auth: { getClaims: jest.fn().mockResolvedValue({ data: null, error: null }) }
    })

    await expect(
      upsertUserSongSettingsAction("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", { capo: 2, transpose: 0 })
    ).rejects.toThrow("Unauthorized")
    expect(upsertUserSongSettingsApi).not.toHaveBeenCalled()
  })

  it("calls upsertUserSongSettings with supabase, userId, songId, and settings", async () => {
    const settings = { songId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", capo: 2, transpose: 0 }
    const mockSupabase = {
      auth: { getClaims: jest.fn().mockResolvedValue({ data: { claims: { sub: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" } }, error: null }) }
    }
    ;(createClient as jest.Mock).mockResolvedValue(mockSupabase)
    ;(upsertUserSongSettingsApi as jest.Mock).mockResolvedValue(settings)

    const result = await upsertUserSongSettingsAction("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", { capo: 2, transpose: 0 })

    expect(upsertUserSongSettingsApi).toHaveBeenCalledWith(mockSupabase, "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", {
      capo: 2,
      transpose: 0
    })
    expect(result).toEqual(settings)
  })
})

describe("getUserProfileDataAction", () => {
  it("returns null when no verified session exists", async () => {
    ;(createClient as jest.Mock).mockResolvedValue({
      auth: { getClaims: jest.fn().mockResolvedValue({ data: null, error: null }) }
    })

    const result = await getUserProfileDataAction()

    expect(result).toBeNull()
    expect(getUserProfileDataApi).not.toHaveBeenCalled()
  })

  it("calls getUserProfileData with supabase and userId from claims", async () => {
    const profileData = { preferences: { lyricsColumns: 2 as const }, songSettings: [] }
    const mockSupabase = {
      auth: {
        getClaims: jest
          .fn()
          .mockResolvedValue({ data: { claims: { sub: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" } }, error: null })
      }
    }
    ;(createClient as jest.Mock).mockResolvedValue(mockSupabase)
    ;(getUserProfileDataApi as jest.Mock).mockResolvedValue(profileData)

    const result = await getUserProfileDataAction()

    expect(getUserProfileDataApi).toHaveBeenCalledWith(mockSupabase, "cccccccc-cccc-4ccc-8ccc-cccccccccccc")
    expect(result).toEqual(profileData)
  })
})

describe("upsertUserPreferencesAction", () => {
  it("returns null when no user is authenticated", async () => {
    ;(createClient as jest.Mock).mockResolvedValue({
      auth: { getClaims: jest.fn().mockResolvedValue({ data: null, error: null }) }
    })

    const result = await upsertUserPreferencesAction({ lyricsColumns: 2 })

    expect(result).toBeNull()
    expect(upsertUserPreferencesApi).not.toHaveBeenCalled()
  })

  it("calls upsertUserPreferences with supabase and preferences", async () => {
    const prefs = { lyricsColumns: 1 as const }
    const mockSupabase = {
      auth: { getClaims: jest.fn().mockResolvedValue({ data: { claims: { sub: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" } }, error: null }) }
    }
    ;(createClient as jest.Mock).mockResolvedValue(mockSupabase)
    ;(upsertUserPreferencesApi as jest.Mock).mockResolvedValue(prefs)

    const result = await upsertUserPreferencesAction(prefs)

    expect(upsertUserPreferencesApi).toHaveBeenCalledWith(mockSupabase, prefs)
    expect(result).toEqual(prefs)
  })
})

describe("importSongFromCifraClubAction", () => {
  const VALID_HTML = `<!doctype html>
<html><body><pre><b>G</b>       <b>D</b>
Line one
<b>C</b>       <b>G</b>
Line two</pre></body></html>`

  const originalFetch = global.fetch

  beforeEach(() => {
    // Keyed by the test's own name so each test gets an isolated rate-limit
    // bucket — the limiter is process-scoped and would otherwise leak state
    // across test cases that all reuse the same mocked user id.
    const userId = expect.getState().currentTestName ?? "test-user"
    ;(createClient as jest.Mock).mockResolvedValue({
      auth: { getClaims: jest.fn().mockResolvedValue({ data: { claims: { sub: userId } }, error: null }) }
    })
  })

  afterEach(() => {
    global.fetch = originalFetch
  })

  it("returns invalid_url for a malformed URL", async () => {
    const result = await importSongFromCifraClubAction("not a url")
    expect(result).toEqual({ success: false, error: "invalid_url" })
  })

  it("returns invalid_url for an empty string", async () => {
    const result = await importSongFromCifraClubAction("")
    expect(result).toEqual({ success: false, error: "invalid_url" })
  })

  it("returns wrong_host for a non-CifraClub URL", async () => {
    const result = await importSongFromCifraClubAction("https://example.com/song")
    expect(result).toEqual({ success: false, error: "wrong_host" })
  })

  it("returns network on a fetch failure", async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error("boom")) as unknown as typeof fetch

    const result = await importSongFromCifraClubAction("https://www.cifraclub.com/john-mayer/gravity/")

    expect(result).toEqual({ success: false, error: "network" })
  })

  it("returns http_status on a non-ok response", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      headers: new Headers(),
      text: async () => ""
    }) as unknown as typeof fetch

    const result = await importSongFromCifraClubAction("https://www.cifraclub.com/john-mayer/gravity/")

    expect(result).toEqual({ success: false, error: "http_status" })
  })

  it("returns no_chord_block when the page has no chord sheet", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      headers: new Headers(),
      text: async () => "<html><body>no chords here</body></html>"
    }) as unknown as typeof fetch

    const result = await importSongFromCifraClubAction("https://www.cifraclub.com/john-mayer/gravity/")

    expect(result).toEqual({ success: false, error: "no_chord_block" })
  })

  it("parses a valid page end-to-end", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      headers: new Headers(),
      text: async () => VALID_HTML
    }) as unknown as typeof fetch

    const result = await importSongFromCifraClubAction("https://www.cifraclub.com/john-mayer/gravity/")

    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.data.artist).toBe("John Mayer")
    expect(result.data.title).toBe("Gravity")
    expect(result.data.lyrics).toContain("[")
  })

  it("rate-limits a user after too many imports within the window", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      headers: new Headers(),
      text: async () => VALID_HTML
    }) as unknown as typeof fetch

    const url = "https://www.cifraclub.com/john-mayer/gravity/"
    const results = []
    for (let i = 0; i < 11; i++) {
      results.push(await importSongFromCifraClubAction(url))
    }

    expect(results.slice(0, 10).every((r) => r.success)).toBe(true)
    expect(results[10]).toEqual({ success: false, error: "rate_limited" })
  })
})
