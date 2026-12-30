import { useSyncExternalStore } from "react"

const subscribe = () => () => {}

/**
 * False on the server and while React is still matching its HTML. Gate on it anything drawn from a
 * client-only query: the answer can arrive before a slow part of the page has hydrated.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  )
}
