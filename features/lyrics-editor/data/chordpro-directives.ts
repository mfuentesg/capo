export interface ExampleVariant {
  code: string
  note: string
}

export interface ChordProDirective {
  name: string
  shorthand?: string
  category: "metadata" | "section" | "comment" | "chord" | "formatting"
  description: string
  example: string
  variants?: ExampleVariant[]
}

export const CHORDPRO_DIRECTIVES: ChordProDirective[] = [
  // Metadata
  {
    name: "title",
    shorthand: "t",
    category: "metadata",
    description: "Sets the song title.",
    example: "{title: Amazing Grace}"
  },
  {
    name: "subtitle",
    category: "metadata",
    description: "Sets a subtitle, often used for an alternate title or arrangement note.",
    example: "{subtitle: Traditional}"
  },
  {
    name: "artist",
    category: "metadata",
    description: "The artist or band name.",
    example: "{artist: John Newton}"
  },
  {
    name: "composer",
    category: "metadata",
    description: "The composer of the song.",
    example: "{composer: Johann Sebastian Bach}"
  },
  {
    name: "lyricist",
    category: "metadata",
    description: "The lyricist of the song.",
    example: "{lyricist: Isaac Watts}"
  },
  {
    name: "copyright",
    category: "metadata",
    description: "Copyright information.",
    example: "{copyright: 2024 Example Music}"
  },
  {
    name: "album",
    category: "metadata",
    description: "The album this song appears on.",
    example: "{album: Greatest Hymns}"
  },
  {
    name: "year",
    category: "metadata",
    description: "The release year of the song.",
    example: "{year: 1779}"
  },
  {
    name: "key",
    shorthand: "k",
    category: "metadata",
    description: "The musical key of the song.",
    example: "{key: G}"
  },
  {
    name: "time",
    category: "metadata",
    description: "The time signature.",
    example: "{time: 4/4}"
  },
  {
    name: "tempo",
    category: "metadata",
    description: "Song tempo in beats per minute.",
    example: "{tempo: 120}"
  },
  {
    name: "duration",
    category: "metadata",
    description: "Song duration.",
    example: "{duration: 3:45}"
  },
  {
    name: "capo",
    shorthand: "ca",
    category: "metadata",
    description:
      "Capo fret position. Chords in the editor are written as if no capo is used; the app adjusts the display.",
    example: "{capo: 2}"
  },
  {
    name: "meta",
    category: "metadata",
    description: "Custom metadata key/value pair.",
    example: "{meta: difficulty easy}"
  },

  // Sections
  {
    name: "start_of_verse",
    shorthand: "sov",
    category: "section",
    description:
      "Marks the beginning of a verse section. Accepts an optional name, repeat count, and performance flags. Pair with {end_of_verse} or {eov}. Add a 'transpose: N' token (signed semitones, e.g. transpose: 2 or transpose: -2) to shift only this section's chords; it adds to the global Transpose control.",
    example:
      "{sov: Verse 1}\n[G]Amazing [G7]grace, how [C]sweet the [G]sound\nThat saved a wretch like [D]me\n{eov}",
    variants: [
      { code: "{sov: Verse 2, 2}", note: "play twice" },
      { code: "{sov: Verse 3, piano}", note: "soft" },
      { code: "{sov: Verse 2, transpose: 2}", note: "shift this section by semitones" }
    ]
  },
  {
    name: "start_of_chorus",
    shorthand: "soc",
    category: "section",
    description:
      "Marks the beginning of a chorus section. Accepts an optional name, repeat count, and performance flags. Pair with {end_of_chorus} or {eoc}. Add a 'transpose: N' token (signed semitones, e.g. transpose: 2 or transpose: -2) to shift only this section's chords; it adds to the global Transpose control.",
    example:
      "{soc: Chorus}\n[G]Praise God, from [C]whom all [G]blessings flow\nPraise Him, all [C]creatures [D]here be[G]low\n{eoc}",
    variants: [
      { code: "{soc: Chorus, 3}", note: "play three times" },
      { code: "{soc: Chorus, attention}", note: "needs focus" },
      { code: "{soc: Chorus, transpose: -2}", note: "shift this section by semitones" }
    ]
  },
  {
    name: "start_of_bridge",
    shorthand: "sob",
    category: "section",
    description:
      "Marks the beginning of a bridge section. Accepts an optional name, repeat count, and performance flags. Pair with {end_of_bridge} or {eob}. Add a 'transpose: N' token (signed semitones, e.g. transpose: 2 or transpose: -2) to shift only this section's chords; it adds to the global Transpose control.",
    example:
      "{sob: Bridge}\n[Em]Through many [C]dangers, toils and [G]snares\n[Em]I have al[C]ready [D]come\n{eob}",
    variants: [
      { code: "{sob: Bridge, vamp}", note: "repeat until cue" },
      { code: "{sob: Bridge, transpose: 2}", note: "shift this section by semitones" }
    ]
  },
  {
    name: "start_of_tab",
    shorthand: "sot",
    category: "section",
    description:
      "Marks the beginning of a guitar tablature section. Pair with {end_of_tab} or {eot}. Add a 'transpose: N' token (signed semitones) to shift only this section's bracketed chords; plain tab notation is untouched.",
    example:
      "{sot: Intro}\ne|--0--2--3--2--0----|\nB|--1--1--1--1--1----|\nG|--0--0--0--0--0----|\n{eot}"
  },
  {
    name: "start_of_grid",
    shorthand: "sog",
    category: "section",
    description:
      "Marks the beginning of a chord grid section. Pair with {end_of_grid} or {eog}. Add a 'transpose: N' token (signed semitones) to shift only this section's bracketed chords.",
    example: "{sog: Progression}\n| C . . . | G . . . |\n| Am . . . | F . . . |\n{eog}"
  },

  // Custom extensions — not part of the official ChordPro specification
  {
    name: "start_of_intro",
    shorthand: "soi",
    category: "section",
    description:
      "Marks the beginning of an intro section. Pair with {end_of_intro} or {eoi}. Accepts an optional name, repeat count, and performance flags — including the 'inline' flag to render chords and instrument labels side-by-side instead of stacked. Custom extension. Add a 'transpose: N' token (signed semitones, e.g. transpose: 2 or transpose: -2) to shift only this section's chords; it adds to the global Transpose control.",
    example: "{soi: Intro, inline}\nPiano: [G][C][G] x2\nBass: [G][D]\n{eoi}",
    variants: [
      { code: "{soi: Intro}", note: "chords stacked" },
      { code: "{soi: Intro, transpose: 2}", note: "shift this section by semitones" }
    ]
  },
  {
    name: "start_of_outro",
    shorthand: "soo",
    category: "section",
    description:
      "Marks the beginning of an outro section. Pair with {end_of_outro} or {eoo}. Accepts an optional name, repeat count, and performance flags (including 'inline'). Custom extension. Add a 'transpose: N' token (signed semitones, e.g. transpose: 2 or transpose: -2) to shift only this section's chords; it adds to the global Transpose control.",
    example: "{soo: Outro, inline}\nAll: [C][D][G] x2\n{eoo}",
    variants: [{ code: "{soo: Outro, transpose: -2}", note: "shift this section by semitones" }]
  },
  {
    name: "start_of_pre_chorus",
    shorthand: "sopc",
    category: "section",
    description:
      "Marks the beginning of a pre-chorus section. Pair with {end_of_pre_chorus} or {eopc}. Accepts an optional name, repeat count, and performance flags. Custom extension. Add a 'transpose: N' token (signed semitones, e.g. transpose: 2 or transpose: -2) to shift only this section's chords; it adds to the global Transpose control.",
    example: "{sopc: Pre-Chorus}\n[Em]The Lord has [C]promised [G]good to [D]me\n{eopc}",
    variants: [
      { code: "{sopc: Pre-Chorus, transpose: 2}", note: "shift this section by semitones" }
    ]
  },

  // Box sections — custom extension
  {
    name: "start_of_box",
    shorthand: "sbox",
    category: "section",
    description:
      "Wraps multi-line content in a labeled teal box. The closing {end_of_box} / {ebox} is optional — if omitted the box captures everything to the end of the section. Add ', label' to render as a compact title chip instead of a full box (useful for headings with no body content). Custom extension.",
    example:
      "{sbox: Verse 1}\n[G]Amazing [G7]grace, how [C]sweet the [G]sound\nThat saved a wretch like [D]me\n{ebox}",
    variants: [{ code: "{sbox: SECTION TITLE, label}", note: "compact title, no body" }]
  },

  // Volta (iteration) sections — custom extension
  {
    name: "start_of_volta",
    shorthand: "sovt",
    category: "section",
    description:
      "Marks content that applies only on a specific pass through a repeated section (volta bracket). The label is free text — use '1st time', '2nd time', 'D.C.', etc. Pair with {end_of_volta} or {eovt}. Works inside any section block or at the top level. Custom extension.",
    example:
      "{sov: Verse}\nPart of the [D]lyric\n\n{sovt: 1st time}\nSecond [A]line\n{eovt}\n\n{sovt: 2nd time}\nThird [F]line\n{eovt}\n{eov}"
  },

  // Comments
  {
    name: "comment",
    shorthand: "c",
    category: "comment",
    description:
      "Renders a teal comment box with the annotation text. Add ', label' to switch to a compact title chip instead of the full box — useful when no body content is needed. At the top level the section name is also indexed for {repeat} references.",
    example: "{c: Key changes to A here}",
    variants: [{ code: "{c: VERSE 1, label}", note: "compact title chip" }]
  },
  {
    name: "comment_italic",
    category: "comment",
    description: "Like {comment} but rendered in italic.",
    example: "{comment_italic: ad lib}"
  },
  {
    name: "comment_box",
    category: "comment",
    description: "Like {comment} but rendered in a box.",
    example: "{comment_box: IMPORTANT: key change here}"
  },

  // Chord definitions
  {
    name: "define",
    category: "chord",
    description: "Defines a custom chord fingering using fret positions.",
    example: "{define: Asus2 base-fret 1 frets 0 0 2 2 0 0}"
  },
  {
    name: "chord",
    category: "chord",
    description: "Alias for {define}.",
    example: "{chord: Dm7 base-fret 1 frets x 0 0 2 1 1}"
  },
  {
    name: "textfont",
    category: "chord",
    description: "Sets the font for lyrics text.",
    example: "{textfont: Georgia}"
  },
  {
    name: "textsize",
    category: "chord",
    description: "Sets the size for lyrics text.",
    example: "{textsize: 14}"
  },
  {
    name: "textcolour",
    shorthand: "textcolor",
    category: "chord",
    description: "Sets the colour for lyrics text.",
    example: "{textcolour: #333333}"
  },
  {
    name: "chordfont",
    category: "chord",
    description: "Sets the font for chord names.",
    example: "{chordfont: Arial}"
  },
  {
    name: "chordsize",
    category: "chord",
    description: "Sets the size for chord names.",
    example: "{chordsize: 12}"
  },
  {
    name: "chordcolour",
    shorthand: "chordcolor",
    category: "chord",
    description: "Sets the colour for chord names.",
    example: "{chordcolour: #4a90d9}"
  },

  // Custom directives
  {
    name: "note",
    category: "comment",
    description:
      "Renders an inline performance badge at the current position. Use for real-time directions like 'stronger', 'louder', 'slow down', or 'key change here'. Must appear on its own line. Works anywhere — inside or outside a section. Custom extension.",
    example:
      "{sov: Verse}\n[G]Amazing [G7]grace, how [C]sweet the [G]sound\nThat saved a wretch like [D]me\n{note: louder here}\n{eov}",
    variants: [{ code: "{note: stronger}", note: "also works outside a section" }]
  },
  {
    name: "repeat",
    category: "formatting",
    description:
      "References a previously defined named section and renders its content inline. Supports an optional repeat count, the 'inline' flag to render chords side-by-side with lyrics instead of stacked, and a 'label:' token to override the header text. The section must be defined using {soc/sov/sob/soi: Name} or {comment: Name} earlier in the song. Accepts 'transpose: N' to shift the repeated chords by N semitones. A repeat clones the original section's content and does not inherit that section's own transpose; only its own 'transpose:' applies (plus the global Transpose control).",
    example:
      "{soc: Chorus}\n[G]Praise God, from [C]whom all [G]blessings flow\nPraise Him, all [C]creatures [D]here be[G]low\n{eoc}\n\n{repeat: Chorus, 2}",
    variants: [
      { code: "{repeat: Chorus, inline}", note: "chords beside the text" },
      { code: "{repeat: Intro, label: Strophe}", note: "custom header" },
      { code: "{repeat: Chorus, transpose: 2}", note: "shifted copy" }
    ]
  },
  {
    name: "start_of_extend",
    shorthand: "soex",
    category: "formatting",
    description:
      "Prepends a named section's content and then appends the block's own body, rendering the combined result as a single collapsible section. Accepts the same options as {repeat}: optional repeat count, 'inline' flag, and 'label:' token. The base section must be defined using {soc/sov/sob/soi: Name} or {comment: Name} earlier in the song. Pair with {end_of_extend} or {eoex}. Custom extension. Accepts 'transpose: N' to shift the combined chords by N semitones; like {repeat}, it clones the original section and does not inherit its transpose.",
    example:
      "{soi: Intro}\n[D][A]\n{eoi}\n\n{soex: Intro, label: Extended Intro, inline}\n[D][G][Bm]\n{eoex}",
    variants: [{ code: "{soex: Intro, transpose: 2}", note: "shifted copy" }]
  }
]

export const SECTION_FLAG_DOCS: {
  flag: string
  description: string
  example: string
  variants?: ExampleVariant[]
}[] = [
  {
    flag: "label",
    description:
      "Render as a compact title chip instead of a full box. Applies to {comment} and {start_of_box} / {sbox} directives. Useful when you want a styled heading with no body content — just the label text in a small rounded teal chip.",
    example: "{c: VERSE 1, label}\n[G]Amazing grace",
    variants: [{ code: "{sbox: NOTE, label}", note: "also on boxes" }]
  },
  {
    flag: "inline",
    description:
      "Render every line in the section with chords and lyrics side-by-side instead of the default stacked (chord above lyric) layout. Ideal for intro/outro sections that list instruments and their chord patterns on a single line.",
    example: "{soi: Intro, inline}\nBass: [Gm][Bb][Dm] x2\nGuitar: [Gm][Bb][Dm][F] x4\n{eoi}"
  },
  {
    flag: "attention",
    description: "Needs focus — easy section to fumble live.",
    example:
      "{sob: Bridge, attention}\n[Em]The [B]key changes here — stay [Am]focused\nCome [G]back to verse after\n{eob}"
  },
  {
    flag: "skip",
    description: "Optional section — can be omitted in shorter sets.",
    example: "{sov: Intro, skip}\n[G]Instrumental intro riff\n[G] / / / [C] / / /\n{eov}"
  },
  {
    flag: "forte",
    description: "Play loudly / with intensity.",
    example:
      "{soc: Chorus, forte}\n[G]Praise God, from [C]whom all [G]blessings flow\nPraise Him, all [C]creatures [D]here be[G]low\n{eoc}"
  },
  {
    flag: "piano",
    description: "Play softly / delicately.",
    example: "{sov: Verse 2, piano}\n[G]T'was [D]grace that taught my [Em]heart to fear\n{eov}"
  },
  {
    flag: "vamp",
    description: "Repeat freely until cue (common in jazz and gospel).",
    example: "{sov: Vamp, vamp}\n[G]Yeah [C]yeah [G]yeah\n[G] / [C] / [G] /\n{eov}"
  },
  {
    flag: "tag",
    description: "Tag ending — a short closing phrase played after the final chorus.",
    example: "{soc: Tag, tag}\n[C]Praise [D]God, a[G]men\n{eoc}"
  },
  {
    flag: "break",
    description: "Full-band rest or pause before continuing.",
    example: "{sob: Break, break}\n[G]Stop and let it ring\n{eob}"
  }
]

export const FULL_SONG_EXAMPLE =
  "{soi: Intro, inline}\n[G][C][G]\n{eoi}\n\n{sov: Verse 1}\n[G]Amazing [G7]grace, how [C]sweet the [G]sound\nThat saved a wretch like [D]me\n{eov}\n\n{soc: Chorus}\n[G]Praise God, from [C]whom all [G]blessings flow\nPraise Him, all [C]creatures [D]here be[G]low\n{eoc}\n\n{c: Key changes to A here}\n{repeat: Chorus, transpose: 2}"
