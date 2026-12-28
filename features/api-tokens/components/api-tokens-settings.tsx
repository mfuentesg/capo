"use client"

import { useEffect, useState } from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useLocale } from "@/features/settings"
import { useTeams } from "@/features/teams/lite"
import {
  createApiToken,
  deleteApiToken,
  listApiTokens,
  regenerateApiToken,
  revokeApiToken,
  type ApiTokenRow
} from "../api/tokens"

type Action = "revoke" | "regenerate" | "delete"

function formatDate(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(locale)
}

export function ApiTokensSettings() {
  const { t, locale } = useLocale()
  const s = t.settings.apiTokens
  // null while the first load is running.
  const [tokens, setTokens] = useState<ApiTokenRow[] | null>(null)
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set())
  const [asking, setAsking] = useState<{ action: Action; token: ApiTokenRow } | null>(null)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const { data: teams = [] } = useTeams()
  // Scope of the next token. Nothing but the user's own songs unless they add teams.
  const [includePersonal, setIncludePersonal] = useState(true)
  const [teamIds, setTeamIds] = useState<string[]>([])
  const nothingShared = !includePersonal && teamIds.length === 0
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Plaintext token: transient state, shown once, never persisted or logged.
  const [revealed, setRevealed] = useState<{ id: string; token: string } | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    listApiTokens().then(setTokens, () => {
      setTokens([])
      setError(s.loadError)
    })
  }, [s.loadError])

  const replace = (row: ApiTokenRow) =>
    setTokens((list) => (list ?? []).map((tok) => (tok.id === row.id ? row : tok)))

  const setBusy = (id: string, busy: boolean) =>
    setPending((ids) => {
      const next = new Set(ids)
      if (busy) next.add(id)
      else next.delete(id)
      return next
    })

  function reveal(id: string, token: string) {
    setRevealed({ id, token })
    setCopied(false)
  }

  const hideSecretOf = (id: string) =>
    setRevealed((current) => (current?.id === id ? null : current))

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim() || creating || nothingShared) return
    setCreating(true)
    setError(null)
    try {
      const { token, row } = await createApiToken(name, { includePersonal, teamIds })
      setTokens((list) => [row, ...(list ?? [])])
      reveal(row.id, token)
      setName("")
    } catch {
      setError(s.createError)
    } finally {
      setCreating(false)
    }
  }

  async function revoke(token: ApiTokenRow) {
    replace({ ...token, revoked_at: new Date().toISOString() })
    try {
      await revokeApiToken(token.id)
      hideSecretOf(token.id)
    } catch {
      replace(token)
      setError(s.revokeError)
    }
  }

  async function regenerate(token: ApiTokenRow) {
    try {
      const issued = await regenerateApiToken(token.id)
      replace(issued.row)
      reveal(token.id, issued.token)
    } catch {
      setError(s.regenerateError)
    }
  }

  async function remove(token: ApiTokenRow) {
    const index = (tokens ?? []).findIndex((tok) => tok.id === token.id)
    setTokens((list) => (list ?? []).filter((tok) => tok.id !== token.id))
    try {
      await deleteApiToken(token.id)
      hideSecretOf(token.id)
    } catch {
      setTokens((list) => (list ?? []).toSpliced(index, 0, token))
      setError(s.deleteError)
    }
  }

  const toggleTeam = (id: string, on: boolean) =>
    setTeamIds((ids) => (on ? [...ids, id] : ids.filter((other) => other !== id)))

  function scopeOf(token: ApiTokenRow) {
    if (token.team_ids === null) return s.scopeAll
    const names = token.team_ids.map(
      (id) => teams.find((team) => team.id === id)?.name ?? s.scopeGone
    )
    return (token.include_personal ? [s.scopeMine, ...names] : names).join(", ")
  }

  const scopeSwitch = (
    id: string,
    label: string,
    checked: boolean,
    onChange: (on: boolean) => void
  ) => (
    <div key={id} className="flex items-center justify-between gap-3">
      <Label htmlFor={id} className="font-normal">
        {label}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )

  async function handleConfirm() {
    if (!asking) return
    const { action, token } = asking
    setError(null)
    setBusy(token.id, true)
    await { revoke, regenerate, delete: remove }[action](token)
    setBusy(token.id, false)
  }

  async function handleCopy() {
    if (!revealed) return
    try {
      await navigator.clipboard.writeText(revealed.token)
      setCopied(true)
    } catch {
      // Clipboard unavailable; the user can select the field manually.
    }
  }

  function ask(action: Action, token: ApiTokenRow) {
    setAsking({ action, token })
    setOpen(true)
  }

  const copy = {
    revoke: { button: s.revoke, title: s.revokeTitle, body: s.revokeBody, aria: s.revokeAria },
    regenerate: {
      button: s.regenerate,
      title: s.regenerateTitle,
      body: s.regenerateBody,
      aria: s.regenerateAria
    },
    delete: { button: s.delete, title: s.deleteTitle, body: s.deleteBody, aria: s.deleteAria }
  }

  const actionButton = (action: Action, token: ApiTokenRow) => (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending.has(token.id)}
      aria-label={copy[action].aria.replace("{name}", token.name)}
      onClick={() => ask(action, token)}
    >
      {copy[action].button}
    </Button>
  )

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-base font-semibold tracking-tight">{s.title}</h2>
        <p className="text-sm text-muted-foreground mt-0.5">{s.description}</p>
      </div>

      <form onSubmit={handleCreate} className="space-y-4 max-w-md">
        <div className="flex items-end gap-2">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="api-token-name">{s.nameLabel}</Label>
            <Input
              id="api-token-name"
              value={name}
              maxLength={80}
              placeholder={s.namePlaceholder}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <Button
            type="submit"
            disabled={creating || tokens === null || !name.trim() || nothingShared}
          >
            {creating ? s.creating : s.create}
          </Button>
        </div>
        <fieldset className="space-y-3">
          <legend className="mb-3 text-sm font-medium">{s.scopeLabel}</legend>
          {scopeSwitch("api-scope-mine", s.scopeMine, includePersonal, setIncludePersonal)}
          {teams.map((team) =>
            scopeSwitch(`api-scope-${team.id}`, team.name, teamIds.includes(team.id), (on) =>
              toggleTeam(team.id, on)
            )
          )}
        </fieldset>
      </form>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {revealed && (
        <div className="space-y-2 rounded-lg border bg-muted/40 p-4 max-w-xl">
          <p className="text-sm font-medium">{s.revealTitle}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              readOnly
              value={revealed.token}
              aria-label={s.revealTitle}
              className="font-mono text-xs"
              onFocus={(e) => e.target.select()}
            />
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={handleCopy}>
                {copied ? s.copied : s.copy}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setRevealed(null)}>
                {s.close}
              </Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">{s.revealWarning}</p>
        </div>
      )}

      {tokens === null ? (
        <p className="text-sm text-muted-foreground">{s.loading}</p>
      ) : tokens.length === 0 ? (
        <p className="text-sm text-muted-foreground">{s.empty}</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {tokens.map((tok) => (
            <li
              key={tok.id}
              className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="truncate text-sm font-medium">{tok.name}</p>
                <p className="text-xs text-muted-foreground">
                  {s.createdOn.replace("{date}", formatDate(tok.created_at, locale))}
                  {" · "}
                  {tok.last_used_at
                    ? s.lastUsed.replace("{date}", formatDate(tok.last_used_at, locale))
                    : s.neverUsed}
                </p>
                <p className="text-xs text-muted-foreground">
                  {s.reads.replace("{scope}", scopeOf(tok))}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {tok.revoked_at ? (
                  <>
                    <Badge variant="secondary">{s.revoked}</Badge>
                    {actionButton("delete", tok)}
                  </>
                ) : (
                  <>
                    {actionButton("regenerate", tok)}
                    {actionButton("revoke", tok)}
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <AlertDialog open={open} onOpenChange={setOpen}>
        {asking && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {copy[asking.action].title.replace("{name}", asking.token.name)}
              </AlertDialogTitle>
              <AlertDialogDescription>{copy[asking.action].body}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{s.cancel}</AlertDialogCancel>
              <AlertDialogAction onClick={handleConfirm}>
                {copy[asking.action].button}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </section>
  )
}
