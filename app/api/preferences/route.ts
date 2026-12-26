import { NextResponse, type NextRequest } from "next/server"
import { cookies } from "next/headers"
import { createClient } from "@/lib/supabase/server"
import { isValidPalette } from "@/lib/palette"
import { isValidUIFont } from "@/lib/font"
import { SELECTED_TEAM_ID_KEY, VIEW_FILTER_KEY } from "@/features/app-context/constants"

/**
 * Saves display preferences as cookies.
 *
 * A route handler on purpose: a server action that sets a cookie makes Next re-render the whole
 * current page in its response, and makes the change wait in line behind other actions.
 */

type Preference = {
  cookie: string
  /** Also stored on the user's profile under this key */
  profileKey?: string
  isValid: (value: string) => boolean
}

const oneOf =
  (...values: string[]) =>
  (value: string) =>
    values.includes(value)

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const PREFERENCES: Record<string, Preference> = {
  theme: { cookie: "NEXT_THEME", profileKey: "theme", isValid: oneOf("light", "dark", "system") },
  palette: { cookie: "NEXT_PALETTE", profileKey: "palette", isValid: isValidPalette },
  uiFont: { cookie: "NEXT_UI_FONT", profileKey: "uiFont", isValid: isValidUIFont },
  chordHand: {
    cookie: "NEXT_CHORD_HAND",
    profileKey: "chordHand",
    isValid: oneOf("left", "right")
  },
  // "all" is the default, stored as no cookie
  viewFilter: { cookie: VIEW_FILTER_KEY, isValid: oneOf("personal", "team") },
  selectedTeamId: { cookie: SELECTED_TEAM_ID_KEY, isValid: (value) => UUID.test(value) }
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin")
  if (origin && new URL(origin).host !== request.headers.get("host")) {
    return new NextResponse(null, { status: 403 })
  }

  const body = (await request.json().catch(() => null)) as {
    key?: unknown
    value?: unknown
  } | null
  const key = typeof body?.key === "string" ? body.key : ""
  const preference = Object.hasOwn(PREFERENCES, key) ? PREFERENCES[key] : undefined
  const value = body?.value
  if (
    !preference ||
    (value !== null && (typeof value !== "string" || !preference.isValid(value)))
  ) {
    return new NextResponse(null, { status: 400 })
  }

  const cookieStore = await cookies()
  if (value === null) {
    cookieStore.delete(preference.cookie)
    return new NextResponse(null, { status: 204 })
  }

  cookieStore.set(preference.cookie, value, {
    path: "/",
    maxAge: 31536000,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production"
  })

  if (preference.profileKey) {
    try {
      const supabase = await createClient()
      const {
        data: { user }
      } = await supabase.auth.getUser()
      if (user) {
        await supabase.rpc("merge_user_preference", {
          p_user_id: user.id,
          p_key: preference.profileKey,
          p_value: value
        })
      }
    } catch {
      // cookie already set, the profile write is best-effort
    }
  }

  return new NextResponse(null, { status: 204 })
}
