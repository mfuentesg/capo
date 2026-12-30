"use client"

import { Sparkles } from "lucide-react"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"
import { useLocale } from "@/features/settings"
import { usePalette } from "@/features/settings/contexts/palette-context"
import { useFont } from "@/features/settings/contexts/font-context"
import type { Palette } from "@/lib/palette"
import type { UIFont } from "@/lib/font"

interface PalettePreviewColors {
  bg: string
  primary: string
  accent1: string
  accent2: string
}

const PALETTES: Array<{
  id: Palette
  light: PalettePreviewColors
  dark: PalettePreviewColors
}> = [
  {
    id: "catppuccin",
    light: { bg: "#eff1f5", primary: "#fe640b", accent1: "#1e66f5", accent2: "#8839ef" },
    dark: { bg: "#1e1e2e", primary: "#fab387", accent1: "#89b4fa", accent2: "#cba6f7" }
  },
  {
    id: "aura",
    light: { bg: "#f5f3ff", primary: "#7c3aed", accent1: "#0099b8", accent2: "#5e0dac" },
    dark: { bg: "#15141b", primary: "#a277ff", accent1: "#82e2ff", accent2: "#61ffca" }
  },
  {
    id: "nord",
    light: { bg: "#eceff4", primary: "#5e81ac", accent1: "#81a1c1", accent2: "#a3be8c" },
    dark: { bg: "#2e3440", primary: "#88c0d0", accent1: "#81a1c1", accent2: "#a3be8c" }
  },
  {
    id: "rose-pine",
    light: { bg: "#faf4ed", primary: "#b4637a", accent1: "#56949f", accent2: "#907aa9" },
    dark: { bg: "#191724", primary: "#eb6f92", accent1: "#9ccfd8", accent2: "#c4a7e7" }
  },
  {
    id: "dracula",
    light: { bg: "#f8f8f2", primary: "#6d4cbf", accent1: "#2a91a0", accent2: "#3a8e55" },
    dark: { bg: "#282a36", primary: "#bd93f9", accent1: "#8be9fd", accent2: "#50fa7b" }
  },
  {
    id: "one-dark-pro",
    light: { bg: "#fafafa", primary: "#4078f2", accent1: "#56b6c2", accent2: "#98c379" },
    dark: { bg: "#282c34", primary: "#61afef", accent1: "#c678dd", accent2: "#98c379" }
  },
  {
    id: "tokyo-night",
    light: { bg: "#d5d6db", primary: "#2959aa", accent1: "#7dcfff", accent2: "#9ece6a" },
    dark: { bg: "#1a1b26", primary: "#7aa2f7", accent1: "#bb9af7", accent2: "#9ece6a" }
  },
  {
    id: "gruvbox",
    light: { bg: "#f9f5d7", primary: "#af3a03", accent1: "#427b58", accent2: "#79740e" },
    dark: { bg: "#282828", primary: "#fe8019", accent1: "#83a598", accent2: "#b8bb26" }
  },
  {
    id: "monokai",
    light: { bg: "#fafafa", primary: "#f92672", accent1: "#a6e22e", accent2: "#ae81ff" },
    dark: { bg: "#272822", primary: "#f92672", accent1: "#a6e22e", accent2: "#e6db74" }
  },
  {
    id: "night-owl",
    light: { bg: "#fbfbfb", primary: "#4876d6", accent1: "#0c969b", accent2: "#994cc3" },
    dark: { bg: "#011627", primary: "#addb67", accent1: "#82aaff", accent2: "#c792ea" }
  },
  {
    id: "horizon",
    light: { bg: "#fdf0ed", primary: "#e95678", accent1: "#fab795", accent2: "#b877db" },
    dark: { bg: "#1c1e26", primary: "#e95678", accent1: "#fab795", accent2: "#09f7a0" }
  },
  {
    id: "shades-of-purple",
    light: { bg: "#f2f0ff", primary: "#7c3aed", accent1: "#3ad9b1", accent2: "#ff628c" },
    dark: { bg: "#2d2b55", primary: "#fad000", accent1: "#b362ff", accent2: "#3ad9b1" }
  }
]

const PALETTE_LABELS: Record<Palette, { name: string }> = {
  catppuccin: { name: "Catppuccin" },
  aura: { name: "Aura" },
  nord: { name: "Nord" },
  "rose-pine": { name: "Rosé Pine" },
  dracula: { name: "Dracula" },
  "one-dark-pro": { name: "One Dark Pro" },
  "tokyo-night": { name: "Tokyo Night" },
  gruvbox: { name: "Gruvbox" },
  monokai: { name: "Monokai" },
  "night-owl": { name: "Night Owl" },
  horizon: { name: "Horizon" },
  "shades-of-purple": { name: "Shades of Purple" }
}

interface FontEntry {
  id: UIFont
  name: string
  cssVar: string
}

const FONTS: FontEntry[] = [
  { id: "geist", name: "Geist", cssVar: "var(--font-geist-sans)" },
  { id: "inter", name: "Inter", cssVar: "var(--font-inter)" },
  { id: "roboto", name: "Roboto", cssVar: "var(--font-roboto)" },
  { id: "poppins", name: "Poppins", cssVar: "var(--font-poppins)" },
  { id: "nunito", name: "Nunito", cssVar: "var(--font-nunito)" },
  { id: "outfit", name: "Outfit", cssVar: "var(--font-outfit)" },
  { id: "dm-sans", name: "DM Sans", cssVar: "var(--font-dm-sans)" },
  {
    id: "plus-jakarta-sans",
    name: "Plus Jakarta Sans",
    cssVar: "var(--font-plus-jakarta-sans)"
  },
  {
    id: "montserrat",
    name: "Montserrat",
    cssVar: "var(--font-montserrat)"
  },
  { id: "lato", name: "Lato", cssVar: "var(--font-lato)" },
  {
    id: "space-grotesk",
    name: "Space Grotesk",
    cssVar: "var(--font-space-grotesk)"
  },
  { id: "manrope", name: "Manrope", cssVar: "var(--font-manrope)" }
]

function PaletteCard({
  palette,
  isActive,
  onSelect
}: {
  palette: (typeof PALETTES)[number]
  isActive: boolean
  onSelect: () => void
}) {
  const { t } = useLocale()
  const { name } = PALETTE_LABELS[palette.id]
  const desc = t.settings.styleDescriptions[palette.id]
  const { light, dark } = palette

  return (
    <label
      className={cn(
        "relative flex flex-col rounded-xl border overflow-hidden cursor-pointer select-none transition",
        "active:scale-[0.97] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
        isActive
          ? "border-primary/60 shadow-sm ring-1 ring-primary/40"
          : "border-border hover:border-primary/30"
      )}
    >
      <input
        type="radio"
        name="palette"
        value={palette.id}
        checked={isActive}
        onChange={onSelect}
        className="sr-only"
      />
      {/* Split light/dark preview */}
      <div className="flex h-12">
        <div
          className="flex-1 flex items-center justify-center gap-1.5"
          style={{ background: light.bg }}
        >
          <div
            className="h-3.5 w-3.5 rounded-full shadow-sm"
            style={{ background: light.primary }}
          />
          <div className="h-2 w-2 rounded-full opacity-75" style={{ background: light.accent1 }} />
          <div className="h-2 w-2 rounded-full opacity-60" style={{ background: light.accent2 }} />
        </div>
        <div className="w-px" style={{ background: "rgba(128,128,128,0.2)" }} />
        <div
          className="flex-1 flex items-center justify-center gap-1.5"
          style={{ background: dark.bg }}
        >
          <div
            className="h-3.5 w-3.5 rounded-full shadow-sm"
            style={{ background: dark.primary }}
          />
          <div className="h-2 w-2 rounded-full opacity-75" style={{ background: dark.accent1 }} />
          <div className="h-2 w-2 rounded-full opacity-60" style={{ background: dark.accent2 }} />
        </div>
      </div>
      {/* Label */}
      <div className="flex-1 bg-card px-2.5 pt-2.5 pb-4 text-center">
        <p className="text-sm font-semibold leading-none text-foreground">{name}</p>
        <p className="mt-1 text-xs leading-tight text-muted-foreground">{desc}</p>
      </div>
      {isActive && (
        <span className="absolute bottom-1.5 left-1/2 h-1 w-4 -translate-x-1/2 rounded-full bg-primary" />
      )}
    </label>
  )
}

function FontCard({
  font,
  isActive,
  onSelect
}: {
  font: FontEntry
  isActive: boolean
  onSelect: () => void
}) {
  const { t } = useLocale()

  return (
    <label
      className={cn(
        "relative flex flex-col items-center gap-1.5 rounded-xl border px-2 pt-3.5 pb-4 text-center cursor-pointer select-none transition",
        "active:scale-[0.97] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
        isActive
          ? "border-primary/60 bg-primary/8 shadow-sm ring-1 ring-primary/40"
          : "border-border bg-muted/40 hover:bg-muted hover:border-primary/30"
      )}
    >
      <input
        type="radio"
        name="font"
        value={font.id}
        checked={isActive}
        onChange={onSelect}
        className="sr-only"
      />
      <span
        className="text-2xl font-semibold leading-none text-foreground"
        style={{ fontFamily: font.cssVar }}
        aria-hidden
      >
        Aa
      </span>
      <span
        className="text-sm font-medium leading-tight text-foreground"
        style={{ fontFamily: font.cssVar }}
      >
        {font.name}
      </span>
      <span className="text-xs leading-tight text-muted-foreground">
        {t.settings.styleDescriptions[font.id]}
      </span>
      {isActive && (
        <span className="absolute bottom-1.5 left-1/2 h-1 w-4 -translate-x-1/2 rounded-full bg-primary" />
      )}
    </label>
  )
}

export function PaletteSettings() {
  const { t } = useLocale()
  const { palette, setPalette } = usePalette()
  const { font, setFont } = useFont()

  const surpriseMe = () => {
    const otherPalettes = PALETTES.filter((p) => p.id !== palette)
    const otherFonts = FONTS.filter((f) => f.id !== font)
    setPalette(otherPalettes[Math.floor(Math.random() * otherPalettes.length)].id)
    setFont(otherFonts[Math.floor(Math.random() * otherFonts.length)].id)
  }

  return (
    <>
      <section className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold tracking-tight">{t.settings.palette}</h2>
            <p className="text-sm text-muted-foreground mt-0.5">{t.settings.paletteDescription}</p>
          </div>
          <button
            type="button"
            onClick={surpriseMe}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground active:scale-[0.97]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {t.settings.surpriseMe}
          </button>
        </div>
        <div
          className="grid grid-cols-2 lg:grid-cols-3 gap-2"
          role="radiogroup"
          aria-label={t.settings.palette}
        >
          {PALETTES.map((p) => (
            <PaletteCard
              key={p.id}
              palette={p}
              isActive={palette === p.id}
              onSelect={() => setPalette(p.id)}
            />
          ))}
        </div>
      </section>

      <Separator />

      <section className="space-y-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight">{t.settings.font}</h2>
          <p className="text-sm text-muted-foreground mt-0.5">{t.settings.fontDescription}</p>
        </div>
        <div
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2"
          role="radiogroup"
          aria-label={t.settings.font}
        >
          {FONTS.map((f) => (
            <FontCard key={f.id} font={f} isActive={font === f.id} onSelect={() => setFont(f.id)} />
          ))}
        </div>
      </section>
    </>
  )
}
