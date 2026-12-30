"use client"

import { useState, useLayoutEffect, useRef } from "react"
import { useSearchParams } from "next/navigation"
import { OptimizedLogo } from "@/components/optimized-logo"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { useLocale } from "@/features/settings"
import { useSignInWithGoogle } from "@/features/auth/hooks"

interface LoginFormProps extends React.ComponentProps<"div"> {
  showLogo?: boolean
}

function getErrorMessage(
  error: string | null,
  t: ReturnType<typeof useLocale>["t"]
): string | null {
  if (!error) return null
  switch (error) {
    case "auth_failed":
      return t.auth.errorAuthFailed
    case "auth_error":
      return t.auth.errorAuthError
    case "missing_code":
      return t.auth.errorMissingCode
    default:
      return t.auth.errorGeneric
  }
}

export function LoginForm({ className, showLogo = true, ...props }: LoginFormProps) {
  const { t } = useLocale()
  const searchParams = useSearchParams()
  const signInWithGoogle = useSignInWithGoogle()
  const [isLoading, setIsLoading] = useState(false)
  const errorRef = useRef<string | null>(null)

  useLayoutEffect(() => {
    const error = searchParams.get("error")
    const previousError = errorRef.current

    if (error && error !== previousError && isLoading) {
      setIsLoading(false)
    }

    errorRef.current = error
  }, [searchParams, isLoading])

  const handleGoogleSignIn = async () => {
    setIsLoading(true)
    try {
      await signInWithGoogle.mutateAsync()
    } catch {
      setIsLoading(false)
    }
  }

  const errorMessage = getErrorMessage(searchParams.get("error"), t)

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      {showLogo && (
        <div className="flex items-center justify-center">
          <OptimizedLogo
            name="capo"
            alt={t.common.capoApp}
            width={56}
            height={56}
            priority
            className="dark:invert"
          />
        </div>
      )}

      {searchParams.get("invite") && (
        <p role="status" className="rounded-lg border bg-muted px-4 py-3 text-center text-sm">
          {t.auth.invitedToTeam}
        </p>
      )}

      <div className="flex flex-col items-center gap-1 text-center">
        <h1 className="text-xl font-bold">{t.auth.welcomeToCapo}</h1>
        <p className="text-sm text-muted-foreground">{t.auth.signInDescription}</p>
      </div>

      {errorMessage && (
        <div className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm text-destructive">
          <span className="mt-0.5 shrink-0 text-base leading-none">⚠</span>
          {errorMessage}
        </div>
      )}

      {/* Social providers */}
      <div className="flex flex-col gap-3">
        <Button
          variant="outline"
          type="button"
          className="h-11 w-full gap-3 font-medium"
          onClick={handleGoogleSignIn}
          disabled={isLoading}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            className={cn("h-4 w-4 shrink-0", isLoading && "animate-spin")}
          >
            <path
              d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
              fill="currentColor"
            />
          </svg>
          {isLoading ? t.auth.loggingIn : t.auth.loginWith.replace("{provider}", t.common.google)}
        </Button>
      </div>
    </div>
  )
}
