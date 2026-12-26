/** Persists a display preference without re-rendering the page. Failures are not fatal. */
export async function savePreference(key: string, value: string | null): Promise<void> {
  try {
    await fetch("/api/preferences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value }),
      // Still sent if the page is closed right after the tap
      keepalive: true
    })
  } catch {
    // Offline: the choice still applies to this visit
  }
}
