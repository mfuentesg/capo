"use client"

import { useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useViewFilter } from "@/features/app-context"
import { useUser } from "@/features/auth"
import { useAcceptTeamInvitation } from "@/features/teams"
import { Spinner } from "@/components/ui/spinner"
import { Button } from "@/components/ui/button"
import { Check } from "lucide-react"
import { useTranslation } from "@/hooks/use-translation"
import { mapInvitationAcceptError } from "@/features/teams"

type InvitationStatus = "loading" | "success" | "error" | "invalid"

const TITLE = "mt-5 text-3xl font-bold tracking-tight text-balance first:mt-0 sm:text-4xl"

const AUTH_ERROR_MESSAGES = [
  "not authenticated",
  "different email address",
  "user email not available"
]

function isAuthRelatedError(message: string): boolean {
  const lower = message.toLowerCase()
  return AUTH_ERROR_MESSAGES.some((m) => lower.includes(m))
}

export function AcceptInvitationClient() {
  const router = useRouter()
  const { setViewFilter } = useViewFilter()
  const searchParams = useSearchParams()
  const { t } = useTranslation()
  const { data: user, isLoading: userLoading } = useUser()
  const { mutateAsync: acceptInvitation } = useAcceptTeamInvitation()
  const token = searchParams.get("token")
  const [status, setStatus] = useState<InvitationStatus>("loading")
  const [error, setError] = useState<string>("")
  const [isAuthError, setIsAuthError] = useState(false)

  useEffect(() => {
    if (status !== "loading") return

    const doAccept = async () => {
      if (userLoading) return

      if (!token) {
        setStatus("invalid")
        setError(t.invitations.missingToken)
        return
      }

      if (!user) {
        setStatus("error")
        setIsAuthError(true)
        setError(t.invitations.signInRequiredDescription)
        return
      }

      try {
        const teamId = await acceptInvitation({ token })
        // Land on what the invitation was for: the team's songs
        setViewFilter({ type: "team", teamId })
        setStatus("success")

        setTimeout(() => {
          router.push("/dashboard/songs")
        }, 2000)
      } catch (err) {
        const rawMessage = err instanceof Error ? err.message : ""
        setStatus("error")
        setIsAuthError(isAuthRelatedError(rawMessage))
        console.error("Accept invitation error:", err)
        setError(mapInvitationAcceptError(err, t))
      }
    }

    doAccept()
  }, [token, user, userLoading, router, t, acceptInvitation, status, setViewFilter])

  return (
    <main className="flex min-h-screen flex-col justify-center bg-background px-6 py-16">
      <div className="mx-auto w-full max-w-md">
        {status === "loading" && (
          <div role="status">
            <Spinner className="size-7 text-primary" />
            <h1 className={TITLE}>{t.invitations.title}</h1>
            <p className="mt-3 text-muted-foreground">{t.invitations.acceptingDescription}</p>
          </div>
        )}

        {status === "success" && (
          <div role="status">
            <Check className="size-8 text-primary" aria-hidden />
            <h1 className={TITLE}>{t.invitations.acceptedTitle}</h1>
            <p className="mt-3">{t.invitations.welcome}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t.invitations.redirecting}</p>
          </div>
        )}

        {status === "error" && (
          <>
            <h1 className={TITLE}>{t.invitations.unableToAccept}</h1>
            <p className="mt-3 text-muted-foreground">{error}</p>
            <div className="mt-8 flex flex-wrap items-center gap-2">
              {isAuthError ? (
                <Button
                  size="lg"
                  className="rounded-full"
                  onClick={() => {
                    if (token) {
                      const secure = window.location.protocol === "https:" ? "; Secure" : ""
                      document.cookie = `_invitation_token=${encodeURIComponent(token)}; path=/; max-age=3600; SameSite=Lax${secure}`
                    }
                    router.push("/")
                  }}
                >
                  {t.invitations.signIn}
                </Button>
              ) : (
                <Button
                  size="lg"
                  className="rounded-full"
                  onClick={() => router.push("/dashboard/teams")}
                >
                  {t.invitations.goToTeams}
                </Button>
              )}
              <Button
                size="lg"
                variant="ghost"
                className="rounded-full"
                onClick={() => router.push("/dashboard/songs")}
              >
                {t.invitations.goToSongs}
              </Button>
            </div>
          </>
        )}

        {status === "invalid" && (
          <>
            <h1 className={TITLE}>{t.invitations.invalid}</h1>
            <p className="mt-3 font-medium">{t.invitations.invalidLinkTitle}</p>
            <p className="mt-1 text-muted-foreground">{t.invitations.invalidLinkDescription}</p>
            <div className="mt-8 flex flex-wrap items-center gap-2">
              <Button
                size="lg"
                className="rounded-full"
                onClick={() => router.push("/dashboard/teams")}
              >
                {t.invitations.goToTeams}
              </Button>
              <Button
                size="lg"
                variant="ghost"
                className="rounded-full"
                onClick={() => router.push("/dashboard/songs")}
              >
                {t.invitations.goToSongs}
              </Button>
            </div>
          </>
        )}
      </div>
    </main>
  )
}
