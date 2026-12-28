/**
 * Guards against client-bundle leaks through feature barrels.
 *
 * Layouts are shared by every route under them, so anything statically
 * reachable from a layout is downloaded on all of those routes. Heavy,
 * route-specific libraries must therefore be behind next/dynamic (a dynamic
 * import() is deliberately not followed here) or imported only by their own
 * route. A previous leak shipped CodeMirror, chordsheetjs and the chord
 * database (~290KB gzip) to /login and every dashboard page because a layout
 * client component imported a feature barrel that re-exported them eagerly.
 */
import fs from "node:fs"
import path from "node:path"

const ROOT = path.resolve(__dirname, "..")
const EXTENSIONS = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]

// Static `import ... from "x"` and `export ... from "x"` (type-only ones are erased).
const STATIC_IMPORT =
  /(?:^|\n)\s*(?:import|export)\s+(?!type\b)(?:[^"';]*?from\s+)?["']([^"']+)["']/g

const HEAVY_PACKAGES = [
  "chordsheetjs",
  "@codemirror/",
  "@uiw/react-codemirror",
  "@tombatossals/",
  "tone",
  // Page-specific UI: only some routes render these, so layouts must not reach them.
  "react-day-picker",
  "react-resizable-panels",
  "@dnd-kit/",
  "@hello-pangea/dnd"
]

const LAYOUTS = [
  // Entry points that are not layouts but must stay light: the single-song page imports the
  // songs barrel and must not pick up the list view's panes or the playlist calendar.
  "app/(app)/dashboard/songs/[id]/page.tsx",
  "app/(app)/dashboard/songs/[id]/lyrics-page-client.tsx",
  // Public share links are opened mostly by anonymous visitors: no drag-and-drop, panes or calendar.
  "app/(app)/shared/[shareCode]/page.tsx",
  "app/layout.tsx",
  "app/(public)/layout.tsx",
  "app/(app)/layout.tsx",
  "app/(app)/dashboard/layout.tsx",
  "app/(app)/dashboard/playlists/page.tsx"
]

// Packages a specific entry legitimately renders on its own route (everything else stays blocked).
const ALLOWED: Record<string, string[]> = {
  // The playlists page is a two-pane layout.
  "app/(app)/dashboard/playlists/page.tsx": ["react-resizable-panels"]
}

function resolveLocal(spec: string, from: string): string | null {
  let base: string
  if (spec.startsWith("@/")) base = path.join(ROOT, spec.slice(2))
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(from), spec)
  else return null
  for (const ext of EXTENSIONS) {
    const candidate = base + ext
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate
  }
  return null
}

// "use server" modules become RPC stubs when imported from client code, so their
// own dependencies never reach the client bundle.
function isServerActionModule(source: string): boolean {
  return /^\s*(?:\/\*[\s\S]*?\*\/\s*)?["']use server["']/.test(source.slice(0, 800))
}

function isHeavy(spec: string): boolean {
  return HEAVY_PACKAGES.some((pkg) => (pkg.endsWith("/") ? spec.startsWith(pkg) : spec === pkg))
}

function findImports(
  entry: string,
  isWanted: (spec: string) => boolean = isHeavy
): { chain: string[]; pkg: string }[] {
  const parent = new Map<string, string | null>([[entry, null]])
  const queue = [entry]
  const hits: { chain: string[]; pkg: string }[] = []

  while (queue.length > 0) {
    const file = queue.shift() as string
    const source = fs.readFileSync(file, "utf8")
    if (isServerActionModule(source)) continue

    for (const match of source.matchAll(STATIC_IMPORT)) {
      const spec = match[1]
      if (isWanted(spec)) {
        const chain = [file]
        for (let p = parent.get(file); p; p = parent.get(p)) chain.unshift(p)
        hits.push({ chain: chain.map((f) => path.relative(ROOT, f)), pkg: spec })
        continue
      }
      const resolved = resolveLocal(spec, file)
      if (resolved && !parent.has(resolved)) {
        parent.set(resolved, file)
        queue.push(resolved)
      }
    }
  }
  return hits
}

describe("client bundle boundaries", () => {
  it.each(LAYOUTS)("%s does not statically reach heavy route-specific libraries", (layout) => {
    const allowed = ALLOWED[layout] ?? []
    const hits = findImports(path.join(ROOT, layout)).filter((h) => !allowed.includes(h.pkg))
    const report = hits.map((h) => `${h.pkg} via ${h.chain.join(" -> ")}`).join("\n")

    expect(report).toBe("")
  })
})

// These pages show lists with no form: the validation and form libraries (~54KB gzip) stay out.
const FORM_PACKAGES = ["zod", "react-hook-form", "@hookform/resolvers/zod"]
const WITHOUT_FORMS = [
  "app/(app)/dashboard/invitations/page.tsx",
  "app/(app)/dashboard/invitations/pending-invitations-client.tsx",
  "features/songs/components/songs-client.tsx",
  "features/playlists/components/playlists-client.tsx"
]

describe("form libraries", () => {
  it.each(WITHOUT_FORMS)("%s does not statically reach them", (entry) => {
    const hits = findImports(path.join(ROOT, entry), (spec) => FORM_PACKAGES.includes(spec))
    const report = hits.map((h) => `${h.pkg} via ${h.chain.join(" -> ")}`).join("\n")

    expect(report).toBe("")
  })
})
