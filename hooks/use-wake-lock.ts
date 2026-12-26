"use client"

import { useEffect } from "react"

/** Keeps the screen on while mounted: a phone that sleeps mid-song is no use on a stand */
export function useWakeLock() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) return

    let lock: WakeLockSentinel | undefined
    let isMounted = true

    // The browser drops the lock whenever the page is hidden, so ask again on return
    const request = async () => {
      if (document.visibilityState !== "visible") return
      try {
        const next = await navigator.wakeLock.request("screen")
        if (!isMounted) return void next.release()
        lock = next
      } catch {
        // Refused, for instance on low battery
      }
    }

    void request()
    document.addEventListener("visibilitychange", request)

    return () => {
      isMounted = false
      document.removeEventListener("visibilitychange", request)
      void lock?.release()
    }
  }, [])
}
