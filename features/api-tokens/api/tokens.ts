// Called straight from the browser: one round trip instead of going through a server action.
// Row level security and column grants limit what a user can read or change.
import { createClient } from "@/lib/supabase/client"
import { generateToken } from "../lib/generate"

export interface ApiTokenRow {
  id: string
  name: string
  created_at: string
  last_used_at: string | null
  revoked_at: string | null
  include_personal: boolean
  /** null: every team (tokens created before scopes existed). */
  team_ids: string[] | null
}

export interface TokenScope {
  includePersonal: boolean
  teamIds: string[]
}

export interface IssuedToken {
  token: string
  row: ApiTokenRow
}

// token_hash is not readable and neither is user_id: never select or filter on them.
const COLUMNS = "id,name,created_at,last_used_at,revoked_at,include_personal,team_ids"

export async function listApiTokens(): Promise<ApiTokenRow[]> {
  const { data, error } = await createClient()
    .from("api_tokens")
    .select(COLUMNS)
    .order("created_at", { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function createApiToken(name: string, scope: TokenScope): Promise<IssuedToken> {
  const trimmed = name.trim()
  if (!trimmed) throw new Error("Name is required")
  if (!scope.includePersonal && scope.teamIds.length === 0) throw new Error("Scope is required")
  const supabase = createClient()
  const {
    data: { session }
  } = await supabase.auth.getSession()
  if (!session) throw new Error("Not authenticated")
  const { token, hash } = await generateToken()
  const { data, error } = await supabase
    .from("api_tokens")
    .insert({
      user_id: session.user.id,
      name: trimmed.slice(0, 80),
      token_hash: hash,
      include_personal: scope.includePersonal,
      team_ids: scope.teamIds
    })
    .select(COLUMNS)
    .single()
  if (error) throw error
  return { token, row: data }
}

export async function revokeApiToken(id: string): Promise<void> {
  const { error } = await createClient()
    .from("api_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    // Revocation is one-way in the database; repeating it must not be an error.
    .is("revoked_at", null)
  if (error) throw error
}

export async function regenerateApiToken(id: string): Promise<IssuedToken> {
  const { token, hash } = await generateToken()
  const { data, error } = await createClient().rpc("rotate_api_token", {
    p_id: id,
    p_token_hash: hash
  })
  if (error) throw error
  const row = data?.[0]
  if (!row) throw new Error("Token cannot be regenerated")
  return { token, row }
}

export async function deleteApiToken(id: string): Promise<void> {
  const { data, error } = await createClient().from("api_tokens").delete().eq("id", id).select("id")
  if (error) throw error
  if (!data?.length) throw new Error("Token was not deleted")
}
