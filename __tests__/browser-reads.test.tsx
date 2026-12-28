// The reads made on every page load go straight from the browser to Supabase. Server actions
// run one at a time, so going through them chained these requests end to end.
import React from "react"
import { renderHook, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useTags } from "@/features/songs/hooks/use-tags"
import { usePlaylists } from "@/features/playlists/hooks/use-playlists"
import { getTagsForUser } from "@/features/songs/api/tags-api"
import { getPlaylists, getPlaylistsAllBuckets } from "@/features/playlists/api/playlistsApi"
import { useViewFilter } from "@/features/app-context"

jest.mock("@/lib/supabase/client", () => ({ createClient: () => "browser-client" }))
jest.mock("@/features/songs/api/tags-api", () => ({ getTagsForUser: jest.fn() }))
jest.mock("@/features/songs/api/actions", () => ({}))
jest.mock("@/features/playlists/api/actions", () => ({}))
jest.mock("@/features/playlists/api/playlistsApi", () => ({
  getPlaylists: jest.fn(),
  getPlaylistsAllBuckets: jest.fn()
}))
jest.mock("@/features/auth", () => ({ useUser: () => ({ data: { id: "u1" } }) }))
jest.mock("@/features/settings", () => ({ useLocale: () => ({ t: {} }) }))
jest.mock("@/features/app-context", () => ({
  useAppContext: () => ({
    context: { type: "personal", userId: "u1" },
    teams: [{ id: "t2" }, { id: "t1" }]
  }),
  useViewFilter: jest.fn()
}))
jest.mock("next/navigation", () => ({ useRouter: () => ({}) }))

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
)

beforeEach(() => jest.clearAllMocks())

it("loads tags from the browser", async () => {
  jest.mocked(getTagsForUser).mockResolvedValue([])
  renderHook(() => useTags(), { wrapper })
  await waitFor(() =>
    expect(getTagsForUser).toHaveBeenCalledWith("browser-client", "u1", ["t1", "t2"])
  )
})

it("loads all playlists from the browser", async () => {
  jest.mocked(useViewFilter).mockReturnValue({ viewFilter: { type: "all" } } as never)
  jest.mocked(getPlaylistsAllBuckets).mockResolvedValue([])
  renderHook(() => usePlaylists(), { wrapper })
  await waitFor(() =>
    expect(getPlaylistsAllBuckets).toHaveBeenCalledWith("browser-client", "u1", ["t2", "t1"])
  )
})

it("loads one team's playlists from the browser", async () => {
  jest
    .mocked(useViewFilter)
    .mockReturnValue({ viewFilter: { type: "team", teamId: "t1" } } as never)
  jest.mocked(getPlaylists).mockResolvedValue([])
  jest.mocked(getPlaylistsAllBuckets).mockResolvedValue([])
  renderHook(() => usePlaylists(), { wrapper })
  await waitFor(() =>
    expect(getPlaylists).toHaveBeenCalledWith("browser-client", {
      type: "team",
      teamId: "t1",
      userId: "u1"
    })
  )
})
