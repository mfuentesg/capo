"use server"

import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"

/** Returns why the account could not be deleted; a thrown message is hidden in production */
export async function deleteAccountAction(): Promise<"OWNS_SHARED_TEAM" | "FAILED" | void> {
  const supabase = await createClient()
  const {
    data: { user }
  } = await supabase.auth.getUser()

  if (!user) {
    throw new Error("Not authenticated")
  }

  const { error } = await supabase.rpc("delete_user_account", { p_user_id: user.id })
  if (error) return error.message === "OWNS_SHARED_TEAM" ? "OWNS_SHARED_TEAM" : "FAILED"

  await supabase.auth.signOut()
  redirect("/login")
}
