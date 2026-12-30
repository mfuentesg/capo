import { NextResponse, type NextRequest } from "next/server"
import { createServerClient, type CookieMethodsServer } from "@supabase/ssr"
import { DEFAULT_REDIRECT_PATH } from "@/lib/supabase/constants"

// The sign-in screen itself: "/" is the marketing page, which says nothing about why you are there
const SIGN_IN_PATH = "/login"

interface SupabaseEnvVars {
  supabaseUrl: string
  supabasePublishableKey: string
}

type CookieToSet = {
  name: string
  value: string
  options: Partial<{
    httpOnly?: boolean
    secure?: boolean
    sameSite?: boolean | "strict" | "lax" | "none"
    maxAge?: number
    path?: string
    domain?: string
    expires?: Date
  }>
}

function validateEnvVars(): SupabaseEnvVars | null {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!supabaseUrl || !supabasePublishableKey) {
    return null
  }

  return { supabaseUrl, supabasePublishableKey }
}

function createSupabaseClient(
  request: NextRequest,
  envVars: SupabaseEnvVars,
  cookiesToSet: CookieToSet[],
  headersToSet: Record<string, string>
) {
  const cookies: CookieMethodsServer = {
    getAll() {
      return request.cookies.getAll()
    },
    setAll(cookiesToSetFromSupabase, headersFromSupabase) {
      cookiesToSetFromSupabase.forEach(({ name, value, options }) => {
        request.cookies.set(name, value)
        cookiesToSet.push({ name, value, options })
      })
      // Cache-Control headers that keep a CDN from caching (and serving to
      // other users) a response that carries refreshed session cookies.
      Object.assign(headersToSet, headersFromSupabase)
    }
  }

  return createServerClient(envVars.supabaseUrl, envVars.supabasePublishableKey, {
    cookies
  })
}

function applyAuthHeadersToResponse(
  response: NextResponse,
  headersToSet: Record<string, string>
): void {
  Object.entries(headersToSet).forEach(([key, value]) => {
    response.headers.set(key, value)
  })
}

function applyCookiesToResponse(response: NextResponse, cookiesToSet: CookieToSet[]): void {
  cookiesToSet.forEach(({ name, value, options }) => {
    // Keep Supabase's own httpOnly setting: the browser client reads the session from
    // document.cookie, so forcing it on signed the client out after the first refresh
    response.cookies.set(name, value, {
      ...options,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax"
    })
  })
}

function shouldRedirectToDashboard(claims: unknown): boolean {
  return !!claims
}

function shouldRedirectToLogin(claims: unknown, error: unknown): boolean {
  return !!error || !claims
}

function extractInvitationToken(request: NextRequest): string | null {
  const url = new URL(request.url)
  return url.searchParams.get("token")
}

function isLegacyPublicSharePath(pathname: string): boolean {
  return /^\/dashboard\/playlists\/[^/]+\/?$/.test(pathname)
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const envVars = validateEnvVars()

  if (!envVars) {
    return NextResponse.next()
  }

  try {
    const cookiesToSet: CookieToSet[] = []
    const headersToSet: Record<string, string> = {}
    const supabase = createSupabaseClient(request, envVars, cookiesToSet, headersToSet)

    // getClaims verifies the JWT locally (against cached JWKS) instead of
    // calling the Supabase Auth server on every request like getUser does.
    // Expired sessions are still refreshed automatically before verification.
    const { data, error } = await supabase.auth.getClaims()
    const claims = data?.claims ?? null

    let response: NextResponse = NextResponse.next()

    if ((pathname === "/" || pathname === "/login") && shouldRedirectToDashboard(claims)) {
      response = NextResponse.redirect(new URL(DEFAULT_REDIRECT_PATH, request.url))
    } else if (
      pathname.startsWith("/dashboard") &&
      shouldRedirectToLogin(claims, error) &&
      !isLegacyPublicSharePath(pathname)
    ) {
      response = NextResponse.redirect(new URL(SIGN_IN_PATH, request.url))
    } else if (
      pathname.startsWith("/teams/accept-invitation") &&
      shouldRedirectToLogin(claims, error)
    ) {
      // Unauthenticated user accessing invitation link
      const token = extractInvitationToken(request)
      const redirectUrl = new URL(`${SIGN_IN_PATH}?invite=1`, request.url)

      if (token) {
        // Store invitation token for retrieval after authentication
        cookiesToSet.push({
          name: "_invitation_token",
          value: token,
          options: { path: "/", httpOnly: true }
        })
      }

      response = NextResponse.redirect(redirectUrl)
    }

    applyCookiesToResponse(response, cookiesToSet)
    applyAuthHeadersToResponse(response, headersToSet)
    return response
  } catch (error) {
    console.error("Error in proxy:", error)
    // Fail closed for protected routes: if the auth check itself blows up,
    // send the user to login instead of letting the request through.
    if (pathname.startsWith("/dashboard") && !isLegacyPublicSharePath(pathname)) {
      return NextResponse.redirect(new URL(SIGN_IN_PATH, request.url))
    }
    return NextResponse.next()
  }
}

export const config = {
  matcher: ["/", "/login", "/dashboard/:path*", "/teams/accept-invitation/:path*"]
}
