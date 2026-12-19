import { renderHook, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { useSongsByIds, useSong } from "../../hooks/use-songs"

const mockGetSongsByIdsAction = jest.fn()
const mockGetSongAction = jest.fn()

jest.mock("../../api/actions", () => ({
  getSongAction: (...a: unknown[]) => mockGetSongAction(...a),
  getSongsByIdsAction: (...a: unknown[]) => mockGetSongsByIdsAction(...a),
  getSongsAction: jest.fn(),
  getSongsAllBucketsAction: jest.fn(),
  createSongAction: jest.fn(),
  updateSongAction: jest.fn(),
  deleteSongAction: jest.fn(),
  transferSongToTeamAction: jest.fn()
}))
jest.mock("@/features/auth", () => ({ useUser: () => ({ data: { id: "u1" } }) }))
jest.mock("@/features/settings", () => ({ useLocale: () => ({ t: {} }) }))
jest.mock("@/features/app-context", () => ({
  useAppContext: () => ({ context: null }),
  useViewFilter: () => ({ viewFilter: { type: "all" } })
}))
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }))

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

describe("useSongsByIds", () => {
  it("loads songs through the server action", async () => {
    mockGetSongsByIdsAction.mockResolvedValue([{ id: "a" }])
    const { result } = renderHook(() => useSongsByIds(["a"]), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockGetSongsByIdsAction).toHaveBeenCalledWith(["a"])
    expect(result.current.data).toEqual([{ id: "a" }])
  })

  it("surfaces action failures as an error, not an empty list", async () => {
    mockGetSongsByIdsAction.mockRejectedValue(new Error("boom"))
    const { result } = renderHook(() => useSongsByIds(["a"]), { wrapper })
    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})

describe("useSong", () => {
  it("errors when the song is missing", async () => {
    mockGetSongAction.mockResolvedValue(null)
    const { result } = renderHook(() => useSong("s1"), { wrapper })
    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})
