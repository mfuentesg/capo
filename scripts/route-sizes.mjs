#!/usr/bin/env node
/**
 * Prints the first-load client JavaScript (gzip) of every App Router route.
 *
 * Run after a build:  pnpm build && pnpm bundle:sizes
 *
 * It reads each route's client-reference manifest, so it reports what the browser
 * downloads for that route, including chunks pulled in through shared layouts.
 * Pass a number to flag routes above that many KB:  pnpm bundle:sizes 300
 */
import fs from "node:fs"
import path from "node:path"
import zlib from "node:zlib"

const NEXT_DIR = ".next"
const APP_DIR = path.join(NEXT_DIR, "server", "app")
const budgetKb = Number(process.argv[2]) || null

if (!fs.existsSync(APP_DIR)) {
  console.error("No build found. Run `pnpm build` first.")
  process.exit(1)
}

const gzipSize = (file) => {
  try {
    return zlib.gzipSync(fs.readFileSync(path.join(NEXT_DIR, file))).length
  } catch {
    return 0
  }
}

const manifests = []
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full)
    else if (entry.name === "page_client-reference-manifest.js") manifests.push(full)
  }
}
walk(APP_DIR)

const rows = manifests.map((file) => {
  const sandbox = {}
  new Function("globalThis", fs.readFileSync(file, "utf8"))(sandbox)
  const manifest = Object.values(sandbox.__RSC_MANIFEST)[0]
  const chunks = new Set()
  for (const mod of Object.values(manifest.clientModules)) {
    for (const chunk of mod.chunks ?? []) {
      const rel = String(chunk).split("static/")[1] ?? String(chunk)
      chunks.add(`static/${rel.replace(/^static\//, "")}`)
    }
  }
  for (const list of Object.values(manifest.entryJSFiles ?? {})) for (const c of list) chunks.add(c)

  const scripts = [...chunks].map((c) => c.replace(/\?.*$/, "")).filter((c) => c.endsWith(".js"))
  const bytes = [...new Set(scripts)].reduce((sum, c) => sum + gzipSize(c), 0)
  const route = path
    .relative(APP_DIR, path.dirname(file))
    .replace(/\\/g, "/")
  return { route: route || "/", kb: Math.round(bytes / 1024), files: new Set(scripts).size }
})

rows.sort((a, b) => b.kb - a.kb)
let over = 0
for (const { route, kb, files } of rows) {
  const flag = budgetKb && kb > budgetKb ? "  <-- over budget" : ""
  if (flag) over++
  console.log(`${String(kb).padStart(5)} KB  ${String(files).padStart(3)} files  ${route}${flag}`)
}
if (over) process.exitCode = 1
