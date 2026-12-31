"use client"

import { useState, type ReactNode } from "react"
import { Check, ChevronRight, Copy, Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useLocale } from "@/features/settings"
import {
  CHORDPRO_DIRECTIVES,
  FULL_SONG_EXAMPLE,
  SECTION_FLAG_DOCS,
  type ChordProDirective,
  type ExampleVariant
} from "../data/chordpro-directives"
import { RenderedSong } from "./rendered-song"

interface ChordProReferenceProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type Category = ChordProDirective["category"]

// What someone reaches for while writing a song comes first
const CATEGORY_ORDER: Category[] = ["section", "formatting", "comment", "metadata", "chord"]

// These only describe the song or the editor, so there is nothing to draw
const UNPREVIEWED: Category[] = ["metadata", "chord"]

/** Sections take the colour they have in the rendered song. */
function sectionType(name: string) {
  return /^start_of_(\w+)$/.exec(name)?.[1] ?? (name === "repeat" ? "repeat" : "comment")
}

/** Chords in the chord colour, directives in the section's colour. */
function Source({ code }: { code: string }) {
  return (
    <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed">
      {code.split(/(\[[^\]\n]*\]|\{[^}\n]*\})/).map((part, i) =>
        part.startsWith("[") ? (
          <span key={i} className="font-semibold text-(--chord)">
            {part}
          </span>
        ) : part.startsWith("{") ? (
          <span key={i} className="font-semibold text-(--section-accent)">
            {part}
          </span>
        ) : (
          part
        )
      )}
    </pre>
  )
}

function CopyButton({ text }: { text: string }) {
  const { t } = useLocale()
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      aria-label={t.songs.lyrics.reference.copy}
    >
      {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
    </button>
  )
}

interface EntryProps {
  type: string
  title: ReactNode
  summary?: string
  description?: string
  example: string
  variants?: ExampleVariant[]
  preview?: boolean
}

function Entry({
  type,
  title,
  summary,
  description,
  example,
  variants,
  preview = true
}: EntryProps) {
  const { t } = useLocale()
  // The rendered preview is only built for entries someone opens
  const [isOpen, setIsOpen] = useState(false)

  return (
    <details
      className="section-repeat group border-b last:border-0"
      data-section-type={type}
      onToggle={(e) => setIsOpen(e.currentTarget.open)}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 py-2 [&::-webkit-details-marker]:hidden">
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex flex-wrap items-baseline gap-x-2">{title}</span>
          {summary && (
            <span className="truncate text-xs text-muted-foreground group-open:hidden">
              {summary}
            </span>
          )}
        </span>
      </summary>

      <div className="space-y-3 pb-4 pl-6">
        {description && (
          <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
        )}

        <figure>
          <figcaption className="mb-1 text-xs font-medium">
            {t.songs.lyrics.reference.youWrite}
          </figcaption>
          <div className="flex items-start gap-1 rounded-md bg-muted/60 py-1 pl-3 pr-1">
            <div className="min-w-0 flex-1 py-2">
              <Source code={example} />
            </div>
            <CopyButton text={example} />
          </div>
        </figure>

        {preview && isOpen && (
          <figure>
            <figcaption className="mb-1 text-xs font-medium">
              {t.songs.lyrics.reference.youSee}
            </figcaption>
            <div className="overflow-x-auto rounded-md border bg-card p-3">
              <RenderedSong lyrics={example} transpose={0} capo={0} fontSize={0.8} columns={1} />
            </div>
          </figure>
        )}

        {variants && (
          <ul className="space-y-1.5">
            {variants.map(({ code, note }) => (
              <li key={code} className="flex flex-wrap items-baseline gap-x-2">
                <Source code={code} />
                <span className="text-xs text-muted-foreground">{note}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  )
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="mt-6 first:mt-3">
      <h3 className="border-b pb-1.5 text-sm font-semibold">{label}</h3>
      {children}
    </section>
  )
}

function normalize(value: string) {
  return value.toLowerCase().replace(/[{}]/g, "").trim()
}

export function ChordProReference({ open, onOpenChange }: ChordProReferenceProps) {
  const { t } = useLocale()
  const reference = t.songs.lyrics.reference
  const [query, setQuery] = useState("")

  const needle = normalize(query)
  // Names only: descriptions mention other directives, which would drown the one asked for
  const matches = (...names: (string | undefined)[]) =>
    !needle || names.some((name) => name && normalize(name).includes(needle))

  const groups = CATEGORY_ORDER.map((category) => ({
    category,
    directives: CHORDPRO_DIRECTIVES.filter(
      (d) => d.category === category && matches(d.name, d.shorthand)
    )
  })).filter((group) => group.directives.length > 0)

  const flags = SECTION_FLAG_DOCS.filter((f) => matches(f.flag))
  const showFullSong = !needle

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-md"
        // Focusing the search box would open the phone keyboard over the reference
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).focus()
        }}
      >
        <SheetHeader className="shrink-0 gap-3 border-b p-4">
          <SheetTitle className="text-sm font-semibold">
            {t.songs.lyrics.chordproReference}
          </SheetTitle>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={reference.searchPlaceholder}
              aria-label={reference.searchPlaceholder}
              className="pl-9"
            />
          </div>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-10">
          {showFullSong && (
            <div className="mt-2">
              <Entry
                type="chorus"
                title={<span className="text-sm font-semibold">{reference.fullSong}</span>}
                example={FULL_SONG_EXAMPLE}
              />
            </div>
          )}

          {groups.map(({ category, directives }) => (
            <Group key={category} label={reference[category]}>
              {directives.map((d) => (
                <Entry
                  key={d.name}
                  type={sectionType(d.name)}
                  title={
                    <>
                      <code className="font-mono text-sm font-semibold text-(--section-accent)">
                        {`{${d.shorthand ?? d.name}}`}
                      </code>
                      {d.shorthand && (
                        <span className="font-mono text-xs text-muted-foreground">{d.name}</span>
                      )}
                    </>
                  }
                  summary={d.description}
                  description={d.description}
                  example={d.example}
                  variants={d.variants}
                  preview={!UNPREVIEWED.includes(category)}
                />
              ))}
            </Group>
          ))}

          {flags.length > 0 && (
            <Group label={reference.performanceFlags}>
              <p className="pt-2 text-xs text-muted-foreground">
                {reference.performanceFlagsDescription}
              </p>
              {flags.map(({ flag, description, example, variants }) => (
                <Entry
                  key={flag}
                  type="comment"
                  title={
                    <code className="font-mono text-sm font-semibold text-(--section-accent)">
                      {flag}
                    </code>
                  }
                  summary={description}
                  description={description}
                  example={example}
                  variants={variants}
                />
              ))}
            </Group>
          )}

          {groups.length === 0 && flags.length === 0 && (
            <p className="py-10 text-center text-sm text-muted-foreground">{reference.noResults}</p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
