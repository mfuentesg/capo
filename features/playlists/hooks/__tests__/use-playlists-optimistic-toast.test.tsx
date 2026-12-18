import { renderHook, act, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { toast } from "sonner"
import { useArchivePlaylist, useDeletePlaylist } from "../use-playlists"
import { archivePlaylistAction, deletePlaylistAction } from "../../api/actions"
import { playlistsKeys } from "../query-keys"
import type { Playlist } from "../../types"

jest.mock("sonner", () => ({
  toast: { success: jest.fn(() => "toast-1"), error: jest.fn() }
}))
jest.mock("@/features/settings", () => ({ useLocale: () => ({ t: { toasts: {} } }) }))
jest.mock("@/features/auth", () => ({ useUser: () => ({ data: null }) }))
jest.mock("@/features/app-context", () => ({
  useAppContext: () => ({}),
  useViewFilter: () => ({})
}))
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }) }))
jest.mock("../../api", () => ({ api: {} }))
jest.mock("../../api/actions", () => ({
  archivePlaylistAction: jest.fn(),
  unarchivePlaylistAction: jest.fn(),
  deletePlaylistAction: jest.fn(),
  updatePlaylistAction: jest.fn(),
  createPlaylistAction: jest.fn(),
  addSongToPlaylistAction: jest.fn(),
  addSongsToPlaylistAction: jest.fn(),
  reorderPlaylistSongsAction: jest.fn()
}))

const playlist = { id: "p1", name: "Sunday" } as Playlist

describe("optimistic playlist toasts", () => {
  let queryClient: QueryClient
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )

  beforeEach(() => {
    jest.clearAllMocks()
    queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    queryClient.setQueryData(playlistsKeys.lists(), [playlist])
  })

  it("confirms an archive before the server responds, and only once", async () => {
    let resolve!: () => void
    ;(archivePlaylistAction as jest.Mock).mockReturnValue(new Promise<void>((r) => (resolve = r)))
    const { result } = renderHook(() => useArchivePlaylist(), { wrapper })

    act(() => result.current.mutate("p1"))

    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1))
    expect(result.current.isSuccess).toBe(false)

    await act(async () => resolve())
    expect(toast.success).toHaveBeenCalledTimes(1)
  })

  it("replaces the confirmation with the error and restores the list when delete fails", async () => {
    ;(deletePlaylistAction as jest.Mock).mockRejectedValue(new Error("boom"))
    const { result } = renderHook(() => useDeletePlaylist(), { wrapper })

    await act(async () => {
      await result.current.mutateAsync("p1").catch(() => {})
    })

    expect(toast.success).toHaveBeenCalledTimes(1)
    expect(toast.error).toHaveBeenCalledWith(expect.any(String), { id: "toast-1" })
    expect(queryClient.getQueryData<Playlist[]>(playlistsKeys.lists())).toHaveLength(1)
  })
})
