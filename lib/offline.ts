/** Client side of public/offline-sw.js */

/** Stores the current page and the code it needs. Resolves true once it is on the device. */
export async function saveForOffline(): Promise<boolean> {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return false
  try {
    await navigator.serviceWorker.register("/offline-sw.js")
    const { active } = await navigator.serviceWorker.ready
    if (!active) return false

    const assetUrls = performance
      .getEntriesByType("resource")
      .map((entry) => entry.name)
      .filter((name) => name.startsWith(`${window.location.origin}/_next/static/`))

    return await new Promise((resolve) => {
      const channel = new MessageChannel()
      channel.port1.onmessage = () => resolve(true)
      active.postMessage({ type: "save", pageUrl: window.location.href, assetUrls }, [
        channel.port2
      ])
    })
  } catch {
    return false
  }
}

/** Saved pages can hold a signed-in user's view, so they leave with the account */
export async function clearOfflinePages(): Promise<void> {
  if (typeof caches === "undefined") return
  await caches.delete("capo-shared-pages").catch(() => {})
}
