"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import dynamic from "next/dynamic"
import { Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useLocale } from "@/features/settings"

const loadDialog = () => import("./global-search-dialog")
const GlobalSearchDialog = dynamic(() => loadDialog().then((mod) => mod.GlobalSearchDialog), {
  ssr: false
})

const isApple = () => /Mac|iPhone|iPad/.test(navigator.platform)
const never = () => () => {}

/** The header's search over songs, playlists and pages: a button, and ⌘K (Ctrl+K elsewhere) from anywhere under it. */
export function GlobalSearch() {
  const { t } = useLocale()
  const [open, setOpen] = useState(false)
  const apple = useSyncExternalStore(never, isApple, () => true)

  // Fetched ahead of time so the first tap can focus the field and raise a phone's keyboard
  useEffect(() => {
    const timer = setTimeout(() => void loadDialog(), 1000)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // On a Mac, Ctrl+K belongs to the text fields (delete to the end of the line)
      const modifier = isApple() ? event.metaKey : event.ctrlKey
      if (!modifier || event.altKey || event.shiftKey || event.key.toLowerCase() !== "k") return
      event.preventDefault()
      // Leaving would throw away a song that is still being written
      if (new URLSearchParams(window.location.search).get("song") === "new") return
      setOpen((current) => !current)
    }
    // Capture, so the lyrics editor cannot keep the key to itself
    window.addEventListener("keydown", onKeyDown, true)
    return () => window.removeEventListener("keydown", onKeyDown, true)
  }, [])

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="h-11 w-11 lg:hidden"
        aria-label={t.search.placeholder}
        onClick={() => setOpen(true)}
      >
        <Search className="h-5 w-5" />
      </Button>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden h-9 w-64 items-center gap-2 rounded-full border bg-muted/50 px-3 text-sm text-muted-foreground transition-colors hover:bg-muted lg:flex"
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="flex-1 truncate text-left">{t.search.placeholder}</span>
        <kbd className="shrink-0 font-sans text-xs">{apple ? "⌘K" : "Ctrl K"}</kbd>
      </button>
      {open && <GlobalSearchDialog onClose={() => setOpen(false)} />}
    </>
  )
}
