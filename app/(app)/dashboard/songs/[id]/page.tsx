import { cache } from "react"
import type { Metadata } from "next"
import { api as songsApi, getUserProfileData as getUserProfileDataApi, getSongTagsAction } from "@/features/songs"
import { createClient } from "@/lib/supabase/server"
import { getAuthUserId } from "@/features/auth/server"
import { notFound } from "next/navigation"
import { LyricsPageClient } from "./lyrics-page-client"

// Deduplicates the fetch between generateMetadata and the page render
const getSong = cache((id: string) => songsApi.getSong(id))

export async function generateMetadata({
  params
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const song = await getSong(id)

  if (!song) {
    return { title: "Song Not Found", robots: { index: false, follow: false } }
  }

  return {
    title: `${song.title} — ${song.artist}`,
    robots: { index: false, follow: false }
  }
}

export default async function SongLyricsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  // Verified identity comes from the JWT claims (no network call), so the
  // profile lookup can run in parallel with the song and tag fetches.
  const [song, profileData, songTags] = await Promise.all([
    getSong(id),
    getAuthUserId(supabase).then((userId) =>
      userId ? getUserProfileDataApi(supabase, userId).catch(() => null) : null
    ),
    getSongTagsAction(id).catch(() => [])
  ])

  if (!song) {
    notFound()
  }

  const initialUserSettings = profileData?.songSettings.find((s) => s.songId === id) ?? null

  return (
    <LyricsPageClient
      // Another song is another screen: nothing typed or chosen on the last one carries over
      key={song.id}
      song={{ ...song, tags: songTags }}
      initialUserSettings={initialUserSettings}
      initialLyricsColumns={profileData?.preferences.lyricsColumns ?? 2}
    />
  )
}
