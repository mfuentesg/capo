/**
 * Secondary text (`text-muted-foreground`) must stay readable in every palette, light and dark.
 * Several themes used to copy their editor's comment grey, which fell to 2:1.
 */
import fs from "node:fs"
import path from "node:path"

const CSS = fs.readFileSync(path.resolve(__dirname, "../../app/globals.css"), "utf8")

type Rgb = [number, number, number]

const encode = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)
const decode = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)

/** OKLCH to sRGB, clipped to the gamut as a screen would */
function toRgb([l, c, h]: Rgb): Rgb {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short
  ].map((v) => encode(Math.min(1, Math.max(0, v)))) as Rgb
}

const mix = (top: Rgb, bottom: Rgb, alpha: number) =>
  top.map((v, i) => v * alpha + bottom[i] * (1 - alpha)) as Rgb

const luminance = ([r, g, b]: Rgb) => 0.2126 * decode(r) + 0.7152 * decode(g) + 0.0722 * decode(b)

function contrast(a: Rgb, b: Rgb) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}

const themes = [
  ...CSS.matchAll(/^(:root|\.dark|html\[data-palette="[\w-]+"\](?:\.dark)?) \{([^}]*)\}/gm)
].map(([, selector, body]) => {
  const color = (name: string): Rgb => {
    const match = body.match(new RegExp(`--${name}: oklch\\(([\\d.]+) ([\\d.]+) ([\\d.]+)\\)`))
    if (!match) throw new Error(`${selector} has no --${name}`)
    return toRgb([Number(match[1]), Number(match[2]), Number(match[3])])
  }
  return { selector, color }
})

describe("muted text contrast", () => {
  it("reads every palette, light and dark", () => {
    expect(themes).toHaveLength(24)
  })

  it.each(themes.map((theme) => [theme.selector, theme] as const))("%s", (_, { color }) => {
    const text = color("muted-foreground")
    const surfaces = {
      background: color("background"),
      card: color("card"),
      popover: color("popover"),
      sidebar: color("sidebar"),
      // Inputs and quiet panels
      "muted/50": mix(color("muted"), color("background"), 0.5),
      // The highlighted search result
      selected: mix(color("accent-songs"), color("popover"), 0.1)
    }

    const unreadable = Object.entries(surfaces)
      .map(([name, surface]) => [name, Number(contrast(text, surface).toFixed(2))] as const)
      .filter(([, ratio]) => ratio < 4.5)

    expect(unreadable).toEqual([])
  })
})
