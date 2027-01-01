import type { ReactNode } from "react"
import { act, renderHook } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { toast } from "sonner"
import { useCreateSong, useUpdateSong } from "@/features/songs/hooks/use-songs"
import { createSongAction, updateSongAction } from "@/features/songs/api/actions"

jest.mock("@/features/songs/api/actions", () => ({
  createSongAction: jest.fn(),
  updateSongAction: jest.fn()
}))
jest.mock("@/features/auth", () => ({ useUser: () => ({ data: null }) }))
jest.mock("@/features/settings", () => ({ useLocale: () => ({ t: {}, locale: "en" }) }))
jest.mock("@/features/app-context", () => ({
  useAppContext: () => ({}),
  useViewFilter: () => ({ viewFilter: { type: "personal" } })
}))
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), dismiss: jest.fn() }
}))

const mockUpdate = updateSongAction as jest.Mock
const mockCreate = createSongAction as jest.Mock
const mockError = toast.error as jest.Mock

function setup<T>(hook: () => T) {
  const client = new QueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return renderHook(hook, { wrapper })
}

const errorOptions = () =>
  (mockError.mock.lastCall as unknown[])[1] as { id: string; action: { onClick: () => void } }

const retry = () =>
  act(async () => {
    errorOptions().action.onClick()
    await new Promise((resolve) => setTimeout(resolve))
  })

const save = (
  mutate: ReturnType<typeof useUpdateSong>["mutateAsync"],
  variables: Parameters<ReturnType<typeof useUpdateSong>["mutateAsync"]>[0]
) =>
  act(async () => {
    await mutate(variables).catch(() => {})
  })

beforeEach(() => {
  jest.clearAllMocks()
  mockUpdate.mockReset().mockResolvedValue({ id: "s1" })
  mockCreate.mockReset()
})

describe("retrying a failed song save", () => {
  it("sends the failed changes again and reports when they land", async () => {
    mockUpdate.mockRejectedValueOnce(new Error("offline"))
    const onSaved = jest.fn()
    const { result } = setup(() => useUpdateSong())

    await save(result.current.mutateAsync, { songId: "s1", updates: { lyrics: "a" }, onSaved })
    expect(onSaved).not.toHaveBeenCalled()
    await retry()

    expect(mockUpdate).toHaveBeenLastCalledWith("s1", { lyrics: "a" })
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(toast.success).toHaveBeenCalled()
  })

  it("keeps every failed field when several saves fail", async () => {
    mockUpdate.mockRejectedValueOnce(new Error("x")).mockRejectedValueOnce(new Error("x"))
    const { result } = setup(() => useUpdateSong())

    await save(result.current.mutateAsync, { songId: "s1", updates: { title: "T" } })
    await save(result.current.mutateAsync, { songId: "s1", updates: { lyrics: "a" } })
    await retry()

    expect(mockUpdate).toHaveBeenLastCalledWith("s1", { title: "T", lyrics: "a" })
  })

  it("never overwrites a field saved after the failure", async () => {
    mockUpdate.mockRejectedValueOnce(new Error("x"))
    const { result } = setup(() => useUpdateSong())

    await save(result.current.mutateAsync, { songId: "s1", updates: { lyrics: "old" } })
    const { onClick } = errorOptions().action
    await save(result.current.mutateAsync, { songId: "s1", updates: { lyrics: "new" } })
    await act(async () => onClick())

    expect(mockUpdate).toHaveBeenCalledTimes(2)
    expect(toast.dismiss).toHaveBeenCalledWith("song-write-s1")
  })

  it("offers to retry a failed creation, replacing the same toast", async () => {
    mockCreate.mockRejectedValueOnce(new Error("x"))
    const onRetry = jest.fn()
    const { result } = setup(() => useCreateSong())

    await act(async () => {
      await result.current
        .mutateAsync({ song: { title: "T" }, userId: "u", onRetry })
        .catch(() => {})
    })
    await retry()

    expect(errorOptions().id).toBe("song-create")
    expect(onRetry).toHaveBeenCalled()
  })
})
