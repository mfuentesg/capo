import { ChordProParser } from "chordsheetjs"
import { normalizeLyricsText } from "./lyrics-text"
import { stripChordShapes } from "./chord-definitions"

// Pure ChordPro -> segment pipeline extracted from rendered-song.tsx (no behavior change).

export const SECTION_FLAGS = [
  "attention",
  "skip",
  "forte",
  "piano",
  "vamp",
  "tag",
  "break",
  "inline",
  "label"
] as const
export type SectionFlag = (typeof SECTION_FLAGS)[number]

export type LyricsSegment =
  | { type: "normal"; html: string }
  | {
      type: "section"
      name: string
      sectionType: string
      html: string
      count: number
      flags: SectionFlag[]
      inline: boolean
    }
  | { type: "repeat"; name: string; displayLabel?: string; count: number; html: string; found: boolean; sectionType: string; flags: SectionFlag[] }
  | { type: "extend"; name: string; displayLabel?: string; count: number; html: string; found: boolean; sectionType: string; flags: SectionFlag[] }

// Unique tokens that survive ChordProParser unchanged (no [A-G] at word start).
const COMMENT_TOKEN = "SECTIONLBL"
const SECTION_START_TOKEN = "SECTSTART"
const PERF_NOTE_TOKEN = "PERFORMNOTE"

// Regex that matches {start_of_volta: label}...{end_of_volta} (and shorthand sovt/eovt).
// Lazy [\s\S]*? prevents over-matching across multiple volta blocks.
const VOLTA_SPLIT_RE =
  /\{(?:start_of_volta|sovt)(?::\s*([^}]*))?\}([\s\S]*?)\{(?:end_of_volta|eovt)\}/gi

// Matches a {start_of_box} / {sbox} opening tag (closing tag is optional).
const BOX_OPEN_RE = /\{(?:start_of_box|sbox)(?::\s*([^}]*))?\}/gi
// Matches a {end_of_box} / {ebox} closing tag.
const BOX_CLOSE_RE = /\{(?:end_of_box|ebox)\}/i

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

const SECTION_DIRECTIVE_MAP: Record<string, string> = {
  start_of_chorus: "chorus",
  soc: "chorus",
  start_of_verse: "verse",
  sov: "verse",
  start_of_bridge: "bridge",
  sob: "bridge",
  start_of_tab: "tab",
  sot: "tab",
  start_of_grid: "grid",
  sog: "grid",
  start_of_intro: "intro",
  soi: "intro",
  start_of_outro: "outro",
  soo: "outro",
  start_of_pre_chorus: "pre_chorus",
  sopc: "pre_chorus",
  start_of_prechorus: "pre_chorus"
}

const SECTION_END_RE =
  /\{(?:end_of_chorus|eoc|end_of_verse|eov|end_of_bridge|eob|end_of_tab|eot|end_of_grid|eog|end_of_intro|eoi|end_of_outro|eoo|end_of_pre_chorus|end_of_prechorus|eopc)\}/gi

const SECTION_START_RE =
  /\{(start_of_chorus|soc|start_of_verse|sov|start_of_bridge|sob|start_of_tab|sot|start_of_grid|sog|start_of_intro|soi|start_of_outro|soo|start_of_pre_chorus|start_of_prechorus|sopc)(?::\s*([^}]+))?\}/gi

// Processes a plain ChordPro text block (no volta markers) through the parser
// and returns an HTML string. Handles {comment}, {note}, and section-start tokens.
// Transposing keeps the original sharps or flats, which can name a natural note as B#, E#,
// Cb or Fb (a D# down three semitones). Nobody plays from those, so write the natural.
const NATURAL_SPELLING: Record<string, string> = { "B#": "C", "E#": "F", Cb: "B", Fb: "E" }

function respellNaturals(chord: string): string {
  return chord.replace(/(^|\/)(B#|E#|Cb|Fb)/g, (_, lead: string, note: string) => {
    return lead + NATURAL_SPELLING[note]
  })
}

// inline=true uses the side-by-side chord/lyric layout instead of stacked.
function processChordProContent(
  text: string,
  transpose: number,
  capo: number,
  sectionLabels: Record<string, string>,
  inline: boolean,
  commentLabel: string
): string {
  const commentLabels: string[] = []
  const sectionStarts: { type: string; label: string }[] = []
  const noteTexts: string[] = []

  // Replace {comment}/{c} with placeholder tokens.
  let processedText = text.replace(
    /\{c(?:omment(?:_italic|_box)?)?: *([^}]*)\}/gi,
    (_, content: string) => {
      commentLabels.push(content.trim())
      return `${COMMENT_TOKEN}${commentLabels.length - 1}`
    }
  )

  // Replace {note: text} with placeholder tokens.
  processedText = processedText.replace(/\{note: *([^}]*)\}/gi, (_, content: string) => {
    noteTexts.push(content.trim())
    return `${PERF_NOTE_TOKEN}${noteTexts.length - 1}`
  })

  // Replace section start directives with tokens; strip end markers entirely.
  processedText = processedText
    .replace(SECTION_START_RE, (_, directive: string, name?: string) => {
      const type = SECTION_DIRECTIVE_MAP[directive.toLowerCase()] ?? "section"
      const label = name?.trim() ?? sectionLabels[type] ?? type
      sectionStarts.push({ type, label })
      return `${SECTION_START_TOKEN}${sectionStarts.length - 1}`
    })
    .replace(SECTION_END_RE, "")

  const parser = new ChordProParser()
  let parsedSong = parser.parse(processedText)

  if (transpose !== 0) {
    parsedSong = parsedSong.transpose(transpose, { normalizeChordSuffix: false })
  }
  if (capo > 0) {
    parsedSong = parsedSong.transpose(-capo, { normalizeChordSuffix: false })
  }

  const shifted = transpose !== 0 || capo > 0

  return parsedSong.lines
    .map((line) => {
      // line.toString() returns "[object Object]" in chordsheetjs v12 — read from items instead.
      const lineLyrics = line.items
        .map((item) => (item as { lyrics?: string | null }).lyrics ?? "")
        .join("")

      // Token: {comment}
      const commentMatch = lineLyrics.match(new RegExp(`${COMMENT_TOKEN}(\\d+)`))
      if (commentMatch) {
        const raw = commentLabels[parseInt(commentMatch[1], 10)]
        if (!raw) return ""
        const { name: text, flags: cflags } = parseSectionValue(raw)
        return cflags.includes("label")
          ? `<div class="lyrics-label">${escapeHtml(text)}</div>`
          : `<div class="lyrics-comment"><div class="lyrics-comment-label">${escapeHtml(commentLabel)}</div><div class="lyrics-comment-body">${escapeHtml(text)}</div></div>`
      }

      // Token: {note}
      const noteMatch = lineLyrics.match(new RegExp(`${PERF_NOTE_TOKEN}(\\d+)`))
      if (noteMatch) {
        const noteText = noteTexts[parseInt(noteMatch[1], 10)]
        return noteText ? `<span class="performance-note">${escapeHtml(noteText)}</span>` : ""
      }

      // Token: section start directive
      const sectionMatch = lineLyrics.match(new RegExp(`${SECTION_START_TOKEN}(\\d+)`))
      if (sectionMatch) {
        const { type, label } = sectionStarts[parseInt(sectionMatch[1], 10)]
        return `<span class="section-label section-label--${type}">${escapeHtml(label)}</span>`
      }

      let hasChords = false
      let lyricsLine = ""
      const inlineParts: string[] = []
      const chordColParts: string[] = []
      let lyricsAccum = ""
      let hasContentItems = false

      line.items.forEach((item) => {
        // Use type casting to safely access properties that might exist on different item types
        const chordPair = item as { chords?: string; lyrics?: string | null }
        const contentItem = item as { content?: string }

        const written = chordPair.chords || ""
        const chord = shifted ? respellNaturals(written) : written
        const lyrics = chordPair.lyrics || ""

        if (chord || lyrics) {
          if (chord) hasChords = true

          if (inline) {
            // Side-by-side layout: lyrics then chord on same line
            if (lyrics) inlineParts.push(lyrics)
            if (chord) inlineParts.push(`<span class="chord">${chord}</span> `)
          } else {
            // Two-row layout: chord row + lyric row rendered separately.
            // Column width = max(chord chars, lyric chars) so chord badges don't overlap,
            // while the lyric row is a single natural text block with no inter-syllable gaps.
            const colWidth = Math.max(chord.length, lyrics.length)
            const chordSpan = chord ? `<span class="chord">${chord}</span>` : ``
            chordColParts.push(
              `<span class="clp-col" style="min-width:${colWidth}ch">${chordSpan}</span>`
            )
            lyricsAccum += lyrics
          }

          lyricsLine += lyrics

          // Also collect inline representation (lyrics precede the chord they annotate)
          if (!inline) {
            if (lyrics) inlineParts.push(lyrics)
            if (chord) inlineParts.push(`<span class="chord">${chord}</span> `)
          }
        } else if (contentItem.content) {
          lyricsLine += contentItem.content
          inlineParts.push(contentItem.content)
          hasContentItems = true
        }
      })

      // Auto-detect inline: only when plain text content items (e.g. "Bass: ") are
      // mixed with chords, as in "Bass: [Gm][Bb] x2". Normal chord-lyric verses
      // (pure ChordLyricsPairs) always use the stacked format.
      if (hasContentItems && hasChords) {
        return inlineParts
          .join("")
          .replace(/\s{2,}/g, " ")
          .trim()
      }
      if (inline) {
        return inlineParts
          .join("")
          .replace(/\s{2,}/g, " ")
          .trim()
      }
      if (hasChords) {
        return `<span class="clp-pair"><span class="clp-chords">${chordColParts.join("")}</span><span class="clp-lyric-text">${lyricsAccum}</span></span>`
      }
      return lyricsLine
    })
    .join("\n")
}

// Splits text at {start_of_volta}...{end_of_volta} boundaries, processes each piece
// through processChordProContent, and wraps volta pieces in a styled div card.
// Block-level <div> elements are valid inside <pre> (HTML5) and break cleanly out
// of the preformatted flow while inheriting whitespace-pre-wrap for their content.
function splitAndProcessVolta(
  text: string,
  transpose: number,
  capo: number,
  sectionLabels: Record<string, string>,
  inline: boolean,
  commentLabel: string
): string {
  const parts: string[] = []
  let lastIndex = 0
  let hasVolta = false

  const re = new RegExp(VOLTA_SPLIT_RE.source, "gi")
  let match: RegExpExecArray | null

  while ((match = re.exec(text)) !== null) {
    hasVolta = true
    const before = text.slice(lastIndex, match.index)
    if (before) {
      // trimEnd so the div block starts cleanly without extra blank lines
      parts.push(
        processChordProContent(
          before,
          transpose,
          capo,
          sectionLabels,
          inline,
          commentLabel
        ).trimEnd()
      )
    }

    const label = match[1]?.trim() ?? ""
    const content = match[2] ?? ""
    const innerHtml = processChordProContent(
      content.trim(),
      transpose,
      capo,
      sectionLabels,
      inline,
      commentLabel
    )
    const labelHtml = label ? `<div class="volta-label">${escapeHtml(label)}</div>` : ""
    parts.push(
      `<div class="volta-block">${labelHtml}<div class="volta-content">${innerHtml}</div></div>`
    )

    lastIndex = match.index + match[0].length
  }

  const tail = text.slice(lastIndex)
  if (tail) {
    // trimStart so content after a volta block doesn't have leading blank lines
    const tailHtml = processChordProContent(
      hasVolta ? tail.trimStart() : tail,
      transpose,
      capo,
      sectionLabels,
      inline,
      commentLabel
    )
    if (tailHtml) parts.push(tailHtml)
  }

  return parts.join("\n")
}

// Splits text at {start_of_box} / {sbox} boundaries and wraps each piece in a
// labeled card. The closing {end_of_box} / {ebox} tag is optional — if omitted
// the box captures everything through the end of the current text block.
function splitAndProcessBox(
  text: string,
  transpose: number,
  capo: number,
  sectionLabels: Record<string, string>,
  inline: boolean,
  commentLabel: string
): string {
  const parts: string[] = []
  let lastIndex = 0

  const openRe = new RegExp(BOX_OPEN_RE.source, "gi")
  let match: RegExpExecArray | null

  while ((match = openRe.exec(text)) !== null) {
    const before = text.slice(lastIndex, match.index)
    if (before) {
      parts.push(
        splitAndProcessVolta(
          before,
          transpose,
          capo,
          sectionLabels,
          inline,
          commentLabel
        ).trimEnd()
      )
    }

    const label = match[1]?.trim() ?? ""
    const afterOpen = match.index + match[0].length
    const remaining = text.slice(afterOpen)
    const closeMatch = BOX_CLOSE_RE.exec(remaining)

    let content: string
    if (closeMatch) {
      content = remaining.slice(0, closeMatch.index)
      lastIndex = afterOpen + closeMatch.index + closeMatch[0].length
    } else {
      // No closing tag — box runs to end of this text block.
      content = remaining
      lastIndex = text.length
    }
    openRe.lastIndex = lastIndex

    const { name: parsedLabel, flags: boxFlags } = parseSectionValue(label || "x")
    const boxLabelText = label ? parsedLabel : ""
    if (boxFlags.includes("label")) {
      parts.push(`<div class="lyrics-label">${escapeHtml(boxLabelText)}</div>`)
    } else {
      const innerHtml = splitAndProcessVolta(
        content.trim(),
        transpose,
        capo,
        sectionLabels,
        inline,
        commentLabel
      )
      const labelHtml = boxLabelText
        ? `<div class="lyrics-box-label">${escapeHtml(boxLabelText)}</div>`
        : ""
      parts.push(
        `<div class="lyrics-box">${labelHtml}<div class="lyrics-box-content">${innerHtml}</div></div>`
      )
    }
  }

  const tail = text.slice(lastIndex)
  if (tail) {
    const tailHtml = splitAndProcessVolta(
      lastIndex > 0 ? tail.trimStart() : tail,
      transpose,
      capo,
      sectionLabels,
      inline,
      commentLabel
    )
    if (tailHtml) parts.push(tailHtml)
  }

  return parts.join("\n")
}

function formatLyricsToHtml(
  text: string,
  transpose: number,
  capo: number,
  sectionLabels: Record<string, string>,
  commentLabel: string
): string {
  return splitAndProcessBox(text, transpose, capo, sectionLabels, false, commentLabel)
}

function formatInlineLyricsToHtml(
  text: string,
  transpose: number,
  capo: number,
  sectionLabels: Record<string, string>,
  commentLabel: string
): string {
  return splitAndProcessBox(text, transpose, capo, sectionLabels, true, commentLabel)
}

// Matches the opening { of any directive that starts a new section or a repeat
// reference, used to determine where a comment-defined section ends.
const SECTION_BOUNDARY_RE =
  /\{(?:c(?:omment(?:_italic|_box)?)?|start_of_(?:chorus|verse|bridge|tab|grid|intro|outro|pre_chorus|prechorus)|soc|sov|sob|sot|sog|soi|soo|sopc|repeat|start_of_extend|soex)(?:[:\s}])/

// Scanner: finds all collapsible segment boundaries in order.
// Unnamed {c} / {comment} (no colon+value) are intentionally skipped — they
// render as empty labels and should not be treated as section boundaries.
const SEGMENT_SCAN_RE =
  /\{(start_of_chorus|soc|start_of_verse|sov|start_of_bridge|sob|start_of_tab|sot|start_of_grid|sog|start_of_intro|soi|start_of_outro|soo|start_of_pre_chorus|start_of_prechorus|sopc|c(?:omment(?:_italic|_box)?)?|repeat|start_of_extend|soex)(?::\s*([^}]*))?\}/gi

export interface SectionEntry {
  content: string
  sectionType: string
}

export function buildSectionMap(rawLyrics: string): Map<string, SectionEntry> {
  const lyrics = normalizeLyricsText(stripChordShapes(rawLyrics))
  const map = new Map<string, SectionEntry>()

  // 1. Named explicit blocks: {soc/sov/sob/soi/soo/sopc/sot/sog: Name}...{end}
  // The end is searched from each opening, so a block nested inside another one
  // (e.g. a bridge inside a chorus) is still found by its own name.
  const openRe =
    /\{(start_of_chorus|soc|start_of_verse|sov|start_of_bridge|sob|start_of_intro|soi|start_of_outro|soo|start_of_pre_chorus|start_of_prechorus|sopc|start_of_tab|sot|start_of_grid|sog)(?::\s*([^}]+))?\}/gi
  const endRe =
    /\{(?:end_of_chorus|eoc|end_of_verse|eov|end_of_bridge|eob|end_of_intro|eoi|end_of_outro|eoo|end_of_pre_chorus|end_of_prechorus|eopc|end_of_tab|eot|end_of_grid|eog)\}/gi
  let match: RegExpExecArray | null
  while ((match = openRe.exec(lyrics)) !== null) {
    const directive = match[1].toLowerCase()
    const name = match[2]?.trim()
    if (!name) continue
    endRe.lastIndex = openRe.lastIndex
    const end = endRe.exec(lyrics)
    if (!end) continue
    const { name: cleanName } = parseSectionValue(name)
    map.set(cleanName.toLowerCase(), {
      content: lyrics.slice(openRe.lastIndex, end.index).trim(),
      sectionType: SECTION_DIRECTIVE_MAP[directive] ?? "section"
    })
  }

  // 2. Comment-labeled sections: {comment: Name} → content until the next
  //    section boundary (another comment, soc, sov, etc.) or end of string.
  //    Named blocks above take priority — skip if the name is already in the map.
  const commentRe = /\{c(?:omment(?:_italic|_box)?)?: *([^}]+)\}/gi
  while ((match = commentRe.exec(lyrics)) !== null) {
    const name = match[1].trim()
    if (!name || map.has(name.toLowerCase())) continue

    const contentStart = match.index + match[0].length
    const remaining = lyrics.slice(contentStart)
    const nextBoundary = SECTION_BOUNDARY_RE.exec(remaining)
    const content = (nextBoundary ? remaining.slice(0, nextBoundary.index) : remaining).trim()

    if (content) map.set(name.toLowerCase(), { content, sectionType: "comment" })
  }

  return map
}

// Parses directive values that accept an optional count and/or performance flags.
// Syntax: "Name" | "Name, N" | "Name, flag" | "Name, N, flag1, flag2"
//         | "Name, label: Display Name, N"
// - First comma-separated token is the name (quotes stripped)
// - A positive integer token becomes the repeat count
// - Tokens matching SECTION_FLAGS become flags
// - A token starting with "label:" sets a custom display label (overrides name in the header)
// - A token matching "transpose: N" (signed integer semitones, e.g. +2 / -2) shifts the chords of
//   that section only, on top of the global transpose. 0 or a non-integer value is ignored
// - Unknown tokens are ignored
// Used for both {repeat: Name, N} and {sov: Name, N, forte} directives.
export function parseSectionValue(raw: string): {
  name: string
  count: number
  flags: SectionFlag[]
  displayLabel?: string
  transpose: number
} {
  const parts = raw.split(",").map((p) => p.trim())
  const name = parts[0].replace(/^["']|["']$/g, "")
  let count = 1
  let displayLabel: string | undefined
  let transpose = 0
  const flags: SectionFlag[] = []
  for (const part of parts.slice(1)) {
    const labelMatch = part.match(/^label:\s*(.+)/i)
    if (labelMatch) {
      displayLabel = labelMatch[1].replace(/^["']|["']$/g, "").trim()
      continue
    }
    const transposeMatch = part.match(/^transpose:\s*([+-]?\d+)$/i)
    if (transposeMatch) {
      // Chord shifts repeat every octave, and chordsheetjs cost is linear in the shift,
      // so reduce to |n| <= 11 (also guards against Infinity/NaN from huge digit strings).
      const n = parseInt(transposeMatch[1], 10) % 12
      transpose = Number.isFinite(n) && n !== 0 ? n : 0
      continue
    }
    const n = Number(part)
    if (Number.isInteger(n) && n > 0) {
      count = n
      continue
    }
    if ((SECTION_FLAGS as readonly string[]).includes(part)) {
      flags.push(part as SectionFlag)
    }
  }
  return { name, count, flags, displayLabel, transpose }
}

export function buildSegments(
  rawLyrics: string,
  sectionMap: Map<string, SectionEntry>,
  transpose: number,
  capo: number,
  sectionLabels: Record<string, string>,
  commentLabel: string
): LyricsSegment[] {
  const lyrics = normalizeLyricsText(stripChordShapes(rawLyrics))
  const segments: LyricsSegment[] = []
  let pos = 0
  const scanner = new RegExp(SEGMENT_SCAN_RE.source, "gi")

  while (true) {
    scanner.lastIndex = pos
    const match = scanner.exec(lyrics)

    if (!match) {
      const tail = lyrics.slice(pos).trim()
      if (tail)
        segments.push({
          type: "normal",
          html: formatLyricsToHtml(tail, transpose, capo, sectionLabels, commentLabel)
        })
      break
    }

    const directive = match[1].toLowerCase()
    const value = match[2]?.trim() ?? ""
    const matchEnd = match.index + match[0].length

    // Normal content before this boundary
    const before = lyrics.slice(pos, match.index).trim()
    if (before)
      segments.push({
        type: "normal",
        html: formatLyricsToHtml(before, transpose, capo, sectionLabels, commentLabel)
      })

    let newPos = matchEnd

    if (directive === "repeat") {
      if (value) {
        const {
          name,
          count,
          flags,
          displayLabel,
          transpose: sectionTranspose
        } = parseSectionValue(value)
        const entry = sectionMap.get(name.toLowerCase())
        if (entry) {
          const isInline = flags.includes("inline")
          const t = transpose + sectionTranspose
          segments.push({
            type: "repeat",
            name,
            displayLabel,
            count,
            html: isInline
              ? formatInlineLyricsToHtml(entry.content, t, capo, sectionLabels, commentLabel)
              : formatLyricsToHtml(entry.content, t, capo, sectionLabels, commentLabel),
            found: true,
            sectionType: entry.sectionType,
            flags
          })
        } else {
          segments.push({ type: "repeat", name, displayLabel, count, html: "", found: false, sectionType: "repeat", flags: [] })
        }
      }
    } else if (directive === "start_of_extend" || directive === "soex") {
      if (value) {
        const {
          name,
          count,
          flags,
          displayLabel,
          transpose: sectionTranspose
        } = parseSectionValue(value)
        const t = transpose + sectionTranspose
        const entry = sectionMap.get(name.toLowerCase())
        const remaining = lyrics.slice(matchEnd)
        const endMatch = /\{(?:end_of_extend|eoex)\}/i.exec(remaining)
        const extendBody = (endMatch ? remaining.slice(0, endMatch.index) : remaining).trim()
        const combinedContent = entry
          ? entry.content + (extendBody ? "\n" + extendBody : "")
          : extendBody
        const isInline = flags.includes("inline")
        segments.push({
          type: "extend",
          name,
          displayLabel,
          count,
          html: isInline
            ? formatInlineLyricsToHtml(combinedContent, t, capo, sectionLabels, commentLabel)
            : formatLyricsToHtml(combinedContent, t, capo, sectionLabels, commentLabel),
          found: !!entry,
          sectionType: entry?.sectionType ?? "extend",
          flags
        })
        newPos = matchEnd + (endMatch ? endMatch.index + endMatch[0].length : remaining.length)
      }
    } else if (/^c(omment(_italic|_box)?)?$/.test(directive)) {
      // Emit as a section segment so it participates in hasComplexSegments and
      // gets proper space-y-6 spacing. Content after the directive is not consumed
      // — it flows as normal lyrics in subsequent segments.
      if (value) {
        const { name, flags: cflags } = parseSectionValue(value)
        segments.push({
          type: "section",
          name,
          sectionType: cflags.includes("label") ? "comment-label" : "comment",
          html: "",
          count: 1,
          flags: [],
          inline: false
        })
      }
    } else {
      // start_of_X — find the matching end_of_X
      const sectionType = SECTION_DIRECTIVE_MAP[directive] ?? "section"
      const {
        name: parsedName,
        count,
        flags,
        transpose: sectionTranspose
      } = value
        ? parseSectionValue(value)
        : { name: sectionLabels[sectionType] ?? sectionType, count: 1, flags: [], transpose: 0 }
      const t = transpose + sectionTranspose
      const remaining = lyrics.slice(matchEnd)
      const endMatch =
        /\{(?:end_of_chorus|eoc|end_of_verse|eov|end_of_bridge|eob|end_of_tab|eot|end_of_grid|eog|end_of_intro|eoi|end_of_outro|eoo|end_of_pre_chorus|end_of_prechorus|eopc)\}/i.exec(
          remaining
        )
      const content = (endMatch ? remaining.slice(0, endMatch.index) : remaining).trim()
      const inline = flags.includes("inline")
      segments.push({
        type: "section",
        name: parsedName,
        sectionType,
        html: inline
          ? formatInlineLyricsToHtml(content, t, capo, sectionLabels, commentLabel)
          : formatLyricsToHtml(content, t, capo, sectionLabels, commentLabel),
        count,
        flags,
        inline
      })
      newPos = matchEnd + (endMatch ? endMatch.index + endMatch[0].length : remaining.length)
    }

    pos = newPos
  }

  return segments
}
