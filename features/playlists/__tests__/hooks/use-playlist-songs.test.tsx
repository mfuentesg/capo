import { renderHook, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { usePlaylistSongs } from "../../hooks/use-playlists"

const mockGet = jest.fn()
jest.mock("../../api/actions", () => ({
  getPlaylistWithSongsAction: (...a: unknown[]) => mockGet(...a)
}))
jest.mock("@/features/auth", () => ({ useUser: () => ({ data: { id: "u1" } }) }))
jest.mock("@/features/settings", () => ({ useLocale: () => ({ t: {} }) }))
jest.mock("@/features/app-context", () => ({ useAppContext: () => ({ context: null }) }))
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }))

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

it("errors when the playlist row is missing instead of caching null", async () => {
  mockGet.mockResolvedValue(null)
  const { result } = renderHook(() => usePlaylistSongs("p1"), { wrapper })
  await waitFor(() => expect(result.current.isError).toBe(true))
})

it("returns the playlist when found", async () => {
  mockGet.mockResolvedValue({ id: "p1", songs: [] })
  const { result } = renderHook(() => usePlaylistSongs("p1"), { wrapper })
  await waitFor(() => expect(result.current.isSuccess).toBe(true))
})
