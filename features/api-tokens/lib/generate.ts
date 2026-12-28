// Web Crypto, so it runs in the browser: the plaintext token never leaves the user's device.
export const TOKEN_PREFIX = "capo_"

export async function generateToken(): Promise<{ token: string; hash: string }> {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  const secret = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")
  const token = TOKEN_PREFIX + secret
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))
  const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("")
  return { token, hash }
}
