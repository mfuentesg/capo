import { renderHook, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { useActivities } from "../hooks/use-activities"

const mockAction = jest.fn()
jest.mock("../api/actions", () => ({
  getActivitiesAction: (...a: unknown[]) => mockAction(...a)
}))
const ctx = { type: "personal", userId: "u1" }
jest.mock("@/features/app-context", () => ({ useAppContext: () => ({ context: ctx }) }))

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

it("fetches activities through the server action", async () => {
  mockAction.mockResolvedValue([{ id: "1" }])
  const { result } = renderHook(() => useActivities(5), { wrapper })
  await waitFor(() => expect(result.current.isSuccess).toBe(true))
  expect(mockAction).toHaveBeenCalledWith(ctx, 5)
})

it("reports errors instead of an empty list", async () => {
  mockAction.mockRejectedValue(new Error("boom"))
  const { result } = renderHook(() => useActivities(5), { wrapper })
  await waitFor(() => expect(result.current.isError).toBe(true))
})
