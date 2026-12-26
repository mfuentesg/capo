import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { DEFAULT_REDIRECT_PATH } from "@/lib/supabase/constants"

const INVITATION_TOKEN_COOKIE = "_invitation_token"

/**
 * Validates redirect URL to prevent open redirects
 * Only allows same-origin URLs or relative paths
 */
function isValidRedirect(url: string | null, requestOrigin: string): boolean {
  if (!url) {
    return false
  }

  // Compare after parsing: browsers read "/\\evil.example" as another site
  try {
    return new URL(url, requestOrigin).origin === new URL(requestOrigin).origin
  } catch {
    return false
  }
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get("code")
  const next = requestUrl.searchParams.get("next")

  // Validate redirect URL to prevent open redirects
  const redirectTo = isValidRedirect(next, requestUrl.origin) && next ? next : DEFAULT_REDIRECT_PATH

  if (!code) {
    const loginUrl = new URL("/login", requestUrl.origin)
    loginUrl.searchParams.set("error", "missing_code")
    return NextResponse.redirect(loginUrl)
  }

  const supabase = await createClient()

  try {
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (error) {
      const loginUrl = new URL("/login", requestUrl.origin)
      loginUrl.searchParams.set("error", "auth_failed")

      console.error("Error exchanging code for session:", error)
      return NextResponse.redirect(loginUrl)
    }

    // Check if user was logging in to accept an invitation
    const invitationToken = request.cookies.get(INVITATION_TOKEN_COOKIE)?.value
    const response = NextResponse.redirect(new URL(redirectTo, requestUrl.origin))

    if (invitationToken) {
      // Redirect to invitation page with token and clear the cookie
      const invitationUrl = new URL("/teams/accept-invitation", requestUrl.origin)
      invitationUrl.searchParams.set("token", invitationToken)
      const invitationResponse = NextResponse.redirect(invitationUrl)
      invitationResponse.cookies.delete(INVITATION_TOKEN_COOKIE)
      return invitationResponse
    }

    return response
  } catch (error) {
    console.error("Unexpected error during auth callback:", error)
    // Redirect to login with error
    const loginUrl = new URL("/login", requestUrl.origin)
    loginUrl.searchParams.set("error", "auth_error")
    return NextResponse.redirect(loginUrl)
  }
}
