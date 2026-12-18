"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import { ChordCard } from "./chord-card"
import { keyLabel, type ChordEntry } from "../utils/chord-db-helpers"
import { useLocale } from "@/features/settings"

// Lazy-loaded: avoids pulling the lyrics-editor barrel (chordsheetjs etc.)
// into the chords page chunk — the diagram only renders once a card is tapped
const ChordDiagram = dynamic(
  () => import("@/features/lyrics-editor").then((m) => m.ChordDiagram),
  { ssr: false }
)

interface ChordGridProps {
  chords: ChordEntry[]
}

// Each card is an SVG diagram, and the unfiltered glossary has ~530 of them. Rendering them all
// at once cost ~430ms of main-thread time on a throttled phone, so cards are added in pages as
// the user scrolls near the end of the list.
const PAGE_SIZE = 24

export function ChordGrid({ chords }: ChordGridProps) {
  const [selected, setSelected] = React.useState<ChordEntry | null>(null)
  // The limit is tied to the list it was grown for, so a new search/filter starts from one page
  // again without an effect that resets state.
  const [paging, setPaging] = React.useState<{ list: ChordEntry[]; limit: number }>({
    list: chords,
    limit: PAGE_SIZE
  })
  const limit = paging.list === chords ? paging.limit : PAGE_SIZE
  const hasMore = limit < chords.length
  const sentinelRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const node = sentinelRef.current
    if (!node || !hasMore) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        setPaging((prev) => ({
          list: chords,
          limit: (prev.list === chords ? prev.limit : PAGE_SIZE) + PAGE_SIZE
        }))
      },
      { rootMargin: "800px 0px" }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [chords, hasMore, limit])

  const selectedName = selected
    ? selected.suffix === "major"
      ? keyLabel(selected.key)
      : `${keyLabel(selected.key)}${selected.suffix}`
    : null
  const { t } = useLocale()

  if (chords.length === 0) {
    return (
      <div className="py-10 px-2">
        <div className="h-0.5 w-8 rounded-full mb-4 bg-muted-foreground/30" />
        <p className="font-bold tracking-tight text-base leading-none mb-1">{t.chords.glossary.noResults}</p>
        <p className="text-xs text-muted-foreground">{t.common.tryDifferentSearch}</p>
      </div>
    )
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {chords.slice(0, limit).map((chord) => (
          <ChordCard key={`${chord.key}-${chord.suffix}`} chord={chord} onClick={() => setSelected(chord)} />
        ))}
      </div>

      {hasMore && <div ref={sentinelRef} aria-hidden className="h-px" />}

      <ChordDiagram chordName={selectedName} onClose={() => setSelected(null)} />
    </>
  )
}
