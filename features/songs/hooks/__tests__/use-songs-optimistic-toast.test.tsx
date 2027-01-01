import { renderHook, act, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { toast } from "sonner"
import { useUpdateSong, useDeleteSong } from "../use-songs"
import { updateSongAction, deleteSongAction } from "../../api/actions"
import { songsKeys } from "../query-keys"
import type { Song } from "../../types"

jest.mock("sonner", () => ({
  toast: { success: jest.fn(() => "toast-1"), error: jest.fn() }
}))
jest.mock("@/features/settings", () => ({ useLocale: () => ({ t: { toasts: {} } }) }))
jest.mock("@/features/auth", () => ({ useUser: () => ({ data: null }) }))
jest.mock("@/features/app-context", () => ({
  useAppContext: () => ({}),
  useViewFilter: () => ({})
}))
jest.mock("../../api", () => ({ api: {} }))
jest.mock("../../api/actions", () => ({
  updateSongAction: jest.fn(),
  deleteSongAction: jest.fn(),
  transferSongToTeamAction: jest.fn(),
  getSongsAllBucketsAction: jest.fn()
}))

const song = { id: "s1", title: "Old" } as Song

describe("optimistic song toasts", () => {
  let queryClient: QueryClient
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )

  beforeEach(() => {
    jest.clearAllMocks()
    queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    queryClient.setQueryData(songsKeys.lists(), [song])
  })

  it("confirms an update before the server responds", async () => {
    let resolve!: (s: Song) => void
    ;(updateSongAction as jest.Mock).mockReturnValue(new Promise<Song>((r) => (resolve = r)))
    const { result } = renderHook(() => useUpdateSong(), { wrapper })

    act(() => result.current.mutate({ songId: "s1", updates: { title: "New" } }))

    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1))
    expect(updateSongAction).toHaveBeenCalled()
    expect(result.current.isSuccess).toBe(false) // server has not answered yet

    await act(async () => resolve({ ...song, title: "New" }))
    expect(toast.success).toHaveBeenCalledTimes(1) // not shown a second time
  })

  it("replaces the confirmation with the error, in place, when an update fails", async () => {
    ;(updateSongAction as jest.Mock).mockRejectedValue(new Error("boom"))
    const { result } = renderHook(() => useUpdateSong(), { wrapper })

    await act(async () => {
      await result.current.mutateAsync({ songId: "s1", updates: { title: "New" } }).catch(() => {})
    })

    expect(toast.error).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ id: "song-write-s1" })
    )
    expect(queryClient.getQueryData<Song[]>(songsKeys.lists())?.[0].title).toBe("Old") // rolled back
  })

  it("stays quiet when only the lyrics are saved, which happens on every pause in typing", async () => {
    ;(updateSongAction as jest.Mock).mockResolvedValue({ ...song, lyrics: "uno" })
    const { result } = renderHook(() => useUpdateSong(), { wrapper })

    await act(async () => {
      await result.current.mutateAsync({ songId: "s1", updates: { lyrics: "uno" } })
    })

    expect(toast.success).not.toHaveBeenCalled()
  })

  it("still reports a lyrics save that fails", async () => {
    ;(updateSongAction as jest.Mock).mockRejectedValue(new Error("boom"))
    const { result } = renderHook(() => useUpdateSong(), { wrapper })

    await act(async () => {
      await result.current.mutateAsync({ songId: "s1", updates: { lyrics: "uno" } }).catch(() => {})
    })

    expect(toast.error).toHaveBeenCalledTimes(1)
  })

  it("confirms a delete immediately and rolls back on failure", async () => {
    ;(deleteSongAction as jest.Mock).mockRejectedValue(new Error("boom"))
    const { result } = renderHook(() => useDeleteSong(), { wrapper })

    await act(async () => {
      await result.current.mutateAsync("s1").catch(() => {})
    })

    expect(toast.success).toHaveBeenCalledTimes(1)
    expect(toast.error).toHaveBeenCalledWith(expect.any(String), { id: "toast-1" })
    expect(queryClient.getQueryData<Song[]>(songsKeys.lists())).toHaveLength(1) // restored
  })
})
