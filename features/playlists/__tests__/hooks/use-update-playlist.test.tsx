import { renderHook, act, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { useUpdatePlaylist } from "../../hooks/use-playlists"
import { playlistsKeys } from "../../hooks/query-keys"
import { updatePlaylistAction } from "../../api/actions"
import type { Playlist } from "../../types"

jest.mock("../../api/actions", () => ({ updatePlaylistAction: jest.fn() }))
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }))
jest.mock("@/features/settings", () => ({ useLocale: () => ({ t: {} }) }))
jest.mock("@/features/app-context", () => ({ useAppContext: jest.fn(), useViewFilter: jest.fn() }))
jest.mock("@/features/auth", () => ({ useUser: jest.fn() }))
jest.mock("next/navigation", () => ({ useRouter: jest.fn() }))

const playlist = { id: "p1", visibility: "public", allowGuestEditing: false } as Playlist

describe("useUpdatePlaylist", () => {
  it("merges taps made while saving and ignores the stale response", async () => {
    const responses: Array<(value: Playlist) => void> = []
    jest
      .mocked(updatePlaylistAction)
      .mockImplementation(() => new Promise((resolve) => responses.push(resolve)))

    const queryClient = new QueryClient()
    const key = playlistsKeys.listAll("u1")
    queryClient.setQueryData(key, [playlist])
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useUpdatePlaylist(), { wrapper })
    const refetch = jest.spyOn(queryClient, "invalidateQueries")
    const cached = () => queryClient.getQueryData<Playlist[]>(key)?.[0]
    const toggle = (allowGuestEditing: boolean) =>
      act(async () => {
        result.current.mutate({ playlistId: "p1", updates: { allowGuestEditing } })
      })

    await toggle(true)
    await toggle(false)
    await toggle(true)
    await toggle(false)
    expect(updatePlaylistAction).toHaveBeenCalledTimes(1)

    await act(async () => responses[0]({ ...playlist, allowGuestEditing: true }))
    expect(cached()?.allowGuestEditing).toBe(false)
    expect(updatePlaylistAction).toHaveBeenCalledTimes(2)
    expect(updatePlaylistAction).toHaveBeenLastCalledWith("p1", { allowGuestEditing: false })

    await act(async () => responses[1]({ ...playlist, name: "server" }))
    await waitFor(() => expect(cached()?.name).toBe("server"))
    expect(refetch).not.toHaveBeenCalled()
  })
})
