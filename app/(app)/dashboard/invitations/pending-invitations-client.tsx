"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useUser } from "@/features/auth"
import {
  useAcceptTeamInvitation,
  useDeclineTeamInvitation,
  usePendingInvitations,
  mapInvitationAcceptError,
  roleLabel
} from "@/features/teams/lite"
import type { PendingInvitation } from "@/features/teams"
import type { Translations } from "@/lib/i18n/translations"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { AlertCircle, ArrowLeft } from "lucide-react"
import { formatDate } from "@/lib/utils"
import { useTranslation } from "@/hooks/use-translation"
import InvitationsLoading from "./loading"

function getExpiryMeta(
  expiresAt: string,
  locale: string
): {
  label: string
  className: string
  isExpired: boolean
} {
  const now = new Date()
  const expires = new Date(expiresAt)
  const isExpired = expires < now
  if (isExpired) return { label: "", className: "text-destructive", isExpired: true }
  const daysLeft = Math.ceil((expires.getTime() - now.getTime()) / 86400000)
  const className = daysLeft <= 2 ? "text-destructive" : daysLeft <= 5 ? "text-foreground" : ""
  return { label: formatDate(expires, locale), className, isExpired: false }
}

export function PendingInvitationsClient({
  t,
  initialInvitations = []
}: {
  t: Translations
  initialInvitations?: PendingInvitation[]
}) {
  const router = useRouter()
  const { locale } = useTranslation()
  const { isLoading: userLoading } = useUser()
  const {
    data: invitations = initialInvitations,
    isLoading: invitationsLoading,
    error: fetchError
  } = usePendingInvitations(initialInvitations)
  const acceptInvitationMutation = useAcceptTeamInvitation()
  const declineInvitationMutation = useDeclineTeamInvitation()
  const [error, setError] = useState<string>("")
  const [acceptingId, setAcceptingId] = useState<string | null>(null)

  const handleAcceptInvitation = async (token: string, invitationId: string) => {
    try {
      setAcceptingId(invitationId)
      await acceptInvitationMutation.mutateAsync({ token })
    } catch (err) {
      setError(mapInvitationAcceptError(err, t))
      setAcceptingId(null)
    }
  }

  const handleDeclineInvitation = async (token: string, invitationId: string) => {
    try {
      setAcceptingId(invitationId)
      await declineInvitationMutation.mutateAsync({ token })
    } catch (err) {
      setError(err instanceof Error ? err.message : t.invitations.loadFailed)
    } finally {
      setAcceptingId(null)
    }
  }

  const isLoading = userLoading || invitationsLoading
  const hasError = !!error || !!fetchError

  if (isLoading) return <InvitationsLoading />

  return (
    <div className="min-h-screen bg-background px-4 pt-4 pb-16 sm:px-6 sm:pt-8 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <Button variant="ghost" size="sm" asChild className="-ml-2.5 text-muted-foreground">
          <Link href="/dashboard/teams">
            <ArrowLeft />
            {t.invitations.backToTeams}
          </Link>
        </Button>

        <h1 className="mt-6 text-xl font-bold tracking-tight sm:mt-10 lg:text-2xl">
          {t.invitations.pendingTitle}
          {invitations.length > 0 && (
            <span className="font-normal text-muted-foreground tabular-nums">
              {" "}
              {invitations.length}
            </span>
          )}
        </h1>

        {hasError && (
          <p role="alert" className="mt-4 flex items-start gap-2 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            {error || (fetchError instanceof Error ? fetchError.message : t.invitations.loadFailed)}
          </p>
        )}

        {invitations.length === 0 ? (
          <p className="mt-2 max-w-prose text-muted-foreground">{t.invitations.emptyDescription}</p>
        ) : (
          <ul className="mt-8 space-y-12">
            {invitations.map((invitation) => {
              const expiry = getExpiryMeta(invitation.expires_at, locale)
              const isBusy = acceptingId === invitation.id
              return (
                <li key={invitation.id}>
                  <h2 className="text-2xl font-bold tracking-tight wrap-anywhere sm:text-4xl">
                    {invitation.teamName}
                  </h2>
                  {invitation.inviterName && (
                    <p className="mt-1.5">
                      {t.invitations.invitationFrom.replace("{name}", invitation.inviterName)}
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
                    <span>{roleLabel(t, invitation.role)}</span>
                    <span className="wrap-anywhere">{invitation.email}</span>
                    <span className={expiry.className}>
                      {expiry.isExpired
                        ? t.invitations.expired
                        : t.invitations.expires.replace("{date}", expiry.label)}
                    </span>
                  </div>

                  {!expiry.isExpired && (
                    <div className="mt-5 flex flex-wrap items-center gap-1 sm:gap-2">
                      <Button
                        size="lg"
                        className="rounded-full"
                        onClick={() => handleAcceptInvitation(invitation.token, invitation.id)}
                        disabled={isBusy}
                      >
                        {isBusy && <Spinner className="size-4" />}
                        {isBusy ? t.invitations.accepting : t.invitations.accept}
                      </Button>
                      <Button
                        variant="ghost"
                        size="lg"
                        className="rounded-full px-4"
                        onClick={() =>
                          router.push(`/teams/accept-invitation?token=${invitation.token}`)
                        }
                        disabled={isBusy}
                      >
                        {t.invitations.view}
                      </Button>
                      <Button
                        variant="ghost"
                        size="lg"
                        className="rounded-full px-4 text-muted-foreground hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/10"
                        onClick={() => handleDeclineInvitation(invitation.token, invitation.id)}
                        disabled={isBusy}
                      >
                        {t.invitations.decline}
                      </Button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
