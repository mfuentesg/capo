import React from "react"
import { renderHook, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useSongFrequencies } from "@/features/playlists/hooks/use-song-frequencies"
import { getSongFrequenciesAllBuckets } from "@/features/playlists/api/playlistsApi"
import { useAppContext } from "@/features/app-context"
import { useUser } from "@/features/auth"

jest.mock("@/features/playlists/api/playlistsApi", () => ({
  getSongFrequenciesAllBuckets: jest.fn()
}))

jest.mock("@/lib/supabase/client", () => ({ createClient: () => "browser-client" }))

jest.mock("@/features/app-context", () => ({
  useAppContext: jest.fn()
}))

jest.mock("@/features/auth", () => ({
  useUser: jest.fn()
}))

const mockUseAppContext = useAppContext as jest.Mock
const mockUseUser = useUser as jest.Mock
const mockRead = getSongFrequenciesAllBuckets as jest.Mock

describe("useSongFrequencies", () => {
  let queryClient: QueryClient

  beforeEach(() => {
    jest.clearAllMocks()
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    })
    mockUseUser.mockReturnValue({ data: { id: "user-1" } })
    mockUseAppContext.mockReturnValue({ teams: [{ id: "team-b" }, { id: "team-a" }] })
  })

  afterEach(() => {
    queryClient.clear()
  })

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )

  it("fetches song frequencies across the user's personal and team buckets", async () => {
    const frequencies = new Map([["song-1", { count: 3, lastPlayedDate: "2026-01-15" }]])
    mockRead.mockResolvedValue(frequencies)

    const { result } = renderHook(() => useSongFrequencies(), { wrapper })

    await waitFor(() => expect(result.current.data).toEqual(frequencies))
    // Team ids are sorted so the cache key does not depend on team order
    expect(mockRead).toHaveBeenCalledWith("browser-client", "user-1", ["team-a", "team-b"])
  })

  it("does not fetch until the user is known", () => {
    mockUseUser.mockReturnValue({ data: undefined })

    renderHook(() => useSongFrequencies(), { wrapper })

    expect(mockRead).not.toHaveBeenCalled()
  })
})
