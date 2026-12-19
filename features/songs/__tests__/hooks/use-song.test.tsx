import type { ReactNode } from "react"
import { renderHook, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useSong } from "@/features/songs/hooks/use-songs"
import { getSongAction } from "@/features/songs/api/actions"

jest.mock("@/features/songs/api/actions", () => ({
  getSongAction: jest.fn(),
  getSongsAction: jest.fn(),
  getSongsAllBucketsAction: jest.fn(),
  createSongAction: jest.fn(),
  updateSongAction: jest.fn(),
  deleteSongAction: jest.fn(),
  transferSongToTeamAction: jest.fn()
}))
jest.mock("@/features/songs/api", () => ({ api: {} }))
jest.mock("@/features/auth", () => ({ useUser: () => ({ data: null }) }))
jest.mock("@/features/settings", () => ({ useLocale: () => ({ t: {}, locale: "en" }) }))
jest.mock("@/features/app-context", () => ({
  useAppContext: () => ({}),
  useViewFilter: () => ({ viewFilter: { type: "personal" } })
}))
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }))

const mockGetSong = getSongAction as jest.Mock

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

beforeEach(() => {
  mockGetSong.mockReset()
})

describe("useSong", () => {
  it("returns the song fetched through the server action", async () => {
    const song = { id: "s1", title: "Es Navidad", lyrics: "la la la" }
    mockGetSong.mockResolvedValue(song)

    const { result } = renderHook(() => useSong("s1"), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(song)
    expect(mockGetSong).toHaveBeenCalledWith("s1")
  })

  it("surfaces a query error when the action returns null", async () => {
    mockGetSong.mockResolvedValue(null)

    const { result } = renderHook(() => useSong("s1"), { wrapper })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error?.message).toBe("Song not found")
    expect(result.current.data).toBeUndefined()
  })

  it("surfaces a query error when the action rejects", async () => {
    mockGetSong.mockRejectedValue(new Error("boom"))

    const { result } = renderHook(() => useSong("s1"), { wrapper })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error?.message).toBe("boom")
  })

  it("does not fetch when the id is null", () => {
    const { result } = renderHook(() => useSong(null), { wrapper })

    expect(result.current.fetchStatus).toBe("idle")
    expect(mockGetSong).not.toHaveBeenCalled()
  })
})
