"use server"

import { createClient } from "@/lib/supabase/server"
import type { AppContext } from "@/features/app-context"
import { getActivities as getActivitiesApi, type Activity } from "./activityApi"

// Read through the server session: the browser client can silently return zero rows under RLS
// with a stale session, which the dashboard would show as "no recent activity".
export async function getActivitiesAction(context: AppContext, limit = 10): Promise<Activity[]> {
  const supabase = await createClient()
  return getActivitiesApi(supabase, context, limit)
}
