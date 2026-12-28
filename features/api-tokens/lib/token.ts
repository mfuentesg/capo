import { createHash } from "node:crypto"

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex")
}

export function parseBearer(header: string | null): string | null {
  if (!header) return null
  const match = /^Bearer ([^\s]+)$/i.exec(header.trim())
  return match ? match[1] : null
}
