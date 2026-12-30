import { useCallback } from "react"
import { useSearchParams } from "next/navigation"

/**
 * What is open on a screen, kept in the address: Back closes it, and it survives a reload.
 * History changes through `pushState`, which Next follows without asking the server again.
 */
export function useUrlParam(name: string) {
  const value = useSearchParams()?.get(name) ?? null

  const open = useCallback(
    (next: string) => {
      const url = new URL(window.location.href)
      const current = url.searchParams.get(name)
      if (current === next) return
      url.searchParams.set(name, next)
      // Moving from one item to another is not a new step: Back still returns to the list
      if (current) window.history.replaceState(window.history.state, "", url)
      else window.history.pushState({ opened: name }, "", url)
    },
    [name]
  )

  const close = useCallback(() => {
    const url = new URL(window.location.href)
    if (!url.searchParams.has(name)) return
    // Undo our own step; a link opened directly has no list behind it to go back to
    if ((window.history.state as { opened?: string } | null)?.opened === name) return window.history.back()
    url.searchParams.delete(name)
    window.history.replaceState(window.history.state, "", url)
  }, [name])

  return { value, open, close }
}
