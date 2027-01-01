// Offline setlists: shared playlist pages opened on this device can be reopened without signal.
// Only those pages and the app's immutable build files are stored.
const PAGES = "capo-shared-pages"
const ASSETS = "capo-assets"

const isSharedPage = (url) => url.pathname.startsWith("/shared/")
// The address also says which song is open; the page behind it is the same
const pageKey = (url) => {
  const { origin, pathname } = new URL(url)
  return origin + pathname
}
const isBuildFile = (url) => url.pathname.startsWith("/_next/static/")

self.addEventListener("install", () => self.skipWaiting())
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()))

// The page streams, so a missing or private playlist still answers 200: look for Next's marker
async function store(pageUrl, response) {
  const url = pageKey(pageUrl)
  const cache = await caches.open(PAGES)
  const isGone =
    response.status === 404 ||
    (response.ok && (await response.clone().text()).includes("NEXT_HTTP_ERROR_FALLBACK;404"))
  // Gone or made private: the saved copy goes too
  if (isGone) await cache.delete(url)
  else if (response.ok) await cache.put(url, response)
}

// Network first: an online visit always shows the current setlist
async function page(request, keepAlive) {
  try {
    const response = await fetch(request)
    // Stored in the background, so the page is not held back while it streams
    keepAlive(store(request.url, response.clone()).catch(() => {}))
    return response
  } catch (error) {
    const saved = await (await caches.open(PAGES)).match(pageKey(request.url))
    if (saved) return saved
    throw error
  }
}

// Build files are named by their content, so a stored one is never stale
async function asset(request) {
  const cache = await caches.open(ASSETS)
  const saved = await cache.match(request)
  if (saved) return saved
  const response = await fetch(request)
  if (response.ok) await cache.put(request, response.clone())
  return response
}

self.addEventListener("fetch", (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== "GET" || url.origin !== self.location.origin) return
  if (request.mode === "navigate" && isSharedPage(url)) {
    event.respondWith(page(request, (work) => event.waitUntil(work)))
  }
  else if (isBuildFile(url)) event.respondWith(asset(request))
})

// The first visit loads before this worker controls the page, so it asks for what it already has
self.addEventListener("message", (event) => {
  if (event.data?.type !== "save") return
  const { pageUrl, assetUrls } = event.data
  event.waitUntil(
    (async () => {
      await store(pageUrl, await fetch(pageUrl, { credentials: "same-origin" }))
      await Promise.all(assetUrls.map((url) => asset(new Request(url))))
      event.ports[0]?.postMessage("saved")
    })().catch(() => {})
  )
})
