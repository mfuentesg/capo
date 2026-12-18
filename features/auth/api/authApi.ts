import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/supabase/database.types"
import type { UserInfo } from "@/features/auth/types"

export async function getUser(supabase: SupabaseClient<Database>): Promise<UserInfo | null> {
  try {
    const {
      data: { user },
      error
    } = await supabase.auth.getUser()

    if (error) {
      // If it's an auth session missing error, return null instead of throwing
      if (error.message?.includes("session") || error.message?.includes("Auth")) {
        return null
      }
      throw error
    }

    if (!user) {
      return null
    }

    return {
      id: user?.id || "",
      email: user?.email,
      avatarUrl: (user?.user_metadata?.avatar_url as string | undefined) || undefined,
      fullName: (user?.user_metadata?.full_name as string | undefined) || undefined,
      displayName: (user?.user_metadata?.name as string | undefined) || undefined,
      provider: (user?.app_metadata?.provider as string | undefined) || undefined
    }
  } catch (error) {
    // Handle any auth-related errors gracefully
    console.debug("Auth error in getUser:", error)
    return null
  }
}

/**
 * Returns the verified JWT claims for the current session, or null.
 *
 * Unlike getUser(), this does not call the Auth server when the project signs
 * tokens with asymmetric keys: the JWT is verified locally against cached
 * JWKS (supabase-js falls back to a network check otherwise). Expired sessions
 * are refreshed first. Use it when only the identity is needed.
 */
async function getVerifiedClaims(supabase: SupabaseClient<Database>) {
  try {
    const { data, error } = await supabase.auth.getClaims()
    if (error || !data?.claims?.sub) return null
    return data.claims
  } catch (error) {
    console.debug("Auth error in getClaims:", error)
    return null
  }
}

/** Verified user id without a network round trip (see getVerifiedClaims). */
export async function getAuthUserId(supabase: SupabaseClient<Database>): Promise<string | null> {
  const claims = await getVerifiedClaims(supabase)
  return claims?.sub ?? null
}

/**
 * Builds UserInfo from the verified JWT claims. Profile fields (name, avatar)
 * reflect the token's issue time, so they can lag a profile edit until the
 * next token refresh; the client refetches the live user after hydration.
 */
export async function getUserFromClaims(
  supabase: SupabaseClient<Database>
): Promise<UserInfo | null> {
  const claims = await getVerifiedClaims(supabase)
  if (!claims) return null

  const userMetadata = (claims.user_metadata ?? {}) as Record<string, unknown>
  const appMetadata = (claims.app_metadata ?? {}) as Record<string, unknown>

  return {
    id: claims.sub,
    email: claims.email,
    avatarUrl: (userMetadata.avatar_url as string | undefined) || undefined,
    fullName: (userMetadata.full_name as string | undefined) || undefined,
    displayName: (userMetadata.name as string | undefined) || undefined,
    provider: (appMetadata.provider as string | undefined) || undefined
  }
}

export async function getSession(supabase: SupabaseClient<Database>) {
  try {
    const {
      data: { session },
      error
    } = await supabase.auth.getSession()

    if (error) {
      // If it's an auth session missing error, return null instead of throwing
      if (error.message?.includes("session") || error.message?.includes("Auth")) {
        return null
      }
      throw error
    }

    return session
  } catch (error) {
    // Handle any auth-related errors gracefully
    console.debug("Auth error in getSession:", error)
    return null
  }
}
