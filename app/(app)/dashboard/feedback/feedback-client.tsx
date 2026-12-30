"use client"

import { useUser } from "@/features/auth"
import { FeedbackForm } from "@/features/feedback"
import { useLocale } from "@/features/settings"

export function FeedbackClient() {
  const { t } = useLocale()
  const { data: user } = useUser()

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold tracking-tight">{t.nav.feedback}</h1>
      {/* The key fills the address in once the signed-in user has loaded */}
      <FeedbackForm key={user?.email} defaultEmail={user?.email} />
    </div>
  )
}
