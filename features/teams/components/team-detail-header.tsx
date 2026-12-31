"use client"

import { useState, useRef, useEffect } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ArrowLeft, Pencil, Check } from "lucide-react"
import { cn, formatDate } from "@/lib/utils"
import { useAppContext } from "@/features/app-context"
import { useTranslation } from "@/hooks/use-translation"
import type { Tables, TablesUpdate } from "@/lib/supabase/database.types"
import { TeamIcon, IconPicker } from "@/components/ui/icon-picker"
import { RoleBadge } from "./role-badge"

interface TeamDetailHeaderProps {
  team: Tables<"teams">
  onUpdate?: (updates: TablesUpdate<"teams">) => void
  isOwner?: boolean
  currentUserRole?: Tables<"team_members">["role"]
}

function EditableField({
  value,
  onSave,
  className,
  inputClassName,
  multiline = false,
  allowEmpty = false,
  label
}: {
  value: string
  onSave: (value: string) => void
  className?: string
  inputClassName?: string
  multiline?: boolean
  allowEmpty?: boolean
  label?: string
}) {
  const { t } = useTranslation()
  const [isEditing, setIsEditing] = useState(false)
  const [editValue, setEditValue] = useState(value)
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null)

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus()
      if (!multiline) {
        ;(inputRef.current as HTMLInputElement).select()
      }
    }
  }, [isEditing, multiline])

  const handleSave = () => {
    const trimmed = editValue.trim()
    if (trimmed !== value && (trimmed || allowEmpty)) {
      onSave(trimmed)
    } else {
      setEditValue(value)
    }
    setIsEditing(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !multiline) {
      handleSave()
    } else if (e.key === "Escape") {
      setEditValue(value)
      setIsEditing(false)
    }
  }

  if (isEditing) {
    return (
      <div className="flex items-center gap-1.5">
        {multiline ? (
          <textarea
            ref={inputRef as React.RefObject<HTMLTextAreaElement>}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={handleSave}
            className={cn("min-h-20 resize-none rounded px-2 py-1", inputClassName)}
            rows={3}
          />
        ) : (
          <Input
            ref={inputRef as React.RefObject<HTMLInputElement>}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={handleSave}
            className={cn(
              "h-auto rounded-none border-0 border-b border-ring bg-transparent p-0 shadow-none focus-visible:ring-0 dark:bg-transparent",
              inputClassName
            )}
            aria-label={label}
          />
        )}
        <Button
          size="icon"
          variant="ghost"
          className="shrink-0"
          onClick={handleSave}
          aria-label={t.common.save}
        >
          <Check className="size-5 text-primary" />
        </Button>
      </div>
    )
  }

  return (
    <button
      onClick={() => setIsEditing(true)}
      className={cn(
        "group -mx-2 inline-flex max-w-full items-baseline gap-3 rounded-lg px-2 text-left transition-colors hover:bg-foreground/6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      <span className={multiline ? "whitespace-pre-wrap" : "min-w-0 wrap-anywhere"}>
        {value || label}
      </span>
      {/* Always visible: phones have no hover to reveal it */}
      <Pencil
        className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground"
        aria-hidden
      />
    </button>
  )
}

export function TeamDetailHeader({
  team,
  onUpdate,
  isOwner,
  currentUserRole
}: TeamDetailHeaderProps) {
  const { context } = useAppContext()
  const { t, locale } = useTranslation()
  const [editingIcon, setEditingIcon] = useState(team.icon || "")
  const isCurrentTeam = context?.type === "team" && context.teamId === team.id

  const handleIconChange = (newIcon: string) => {
    setEditingIcon(newIcon)
    if (onUpdate) {
      onUpdate({ icon: newIcon })
    }
  }

  return (
    <header>
      <Button variant="ghost" size="sm" asChild className="-ml-2.5 text-muted-foreground">
        <Link href="/dashboard/teams">
          <ArrowLeft />
          {t.invitations.backToTeams}
        </Link>
      </Button>

      <div className="mt-6 sm:mt-10">
        {isOwner ? (
          <IconPicker
            value={editingIcon}
            onChange={handleIconChange}
            iconClassName="size-9 sm:size-10"
            triggerClassName="-ml-2 rounded-lg border-0 bg-transparent p-2 text-primary hover:bg-foreground/10"
            idBase={`team-detail-${team.id}-icon-picker`}
          />
        ) : (
          <Avatar className="size-13 rounded-lg sm:size-14">
            {team.avatar_url && <AvatarImage src={team.avatar_url} alt="" />}
            <AvatarFallback className="justify-start rounded-lg bg-transparent text-primary">
              <TeamIcon icon={editingIcon} className="size-9 sm:size-10" />
            </AvatarFallback>
          </Avatar>
        )}

        <h1 className="mt-2 text-3xl leading-tight font-bold tracking-tight sm:text-5xl">
          {isOwner && onUpdate ? (
            <EditableField
              value={team.name}
              onSave={(value) => onUpdate({ name: value })}
              inputClassName="text-3xl leading-tight font-bold tracking-tight sm:text-5xl md:text-5xl"
              label={t.teams.teamName}
            />
          ) : (
            <span className="wrap-anywhere">{team.name}</span>
          )}
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
          {isCurrentTeam && (
            <span className="inline-flex items-center gap-1.5 font-medium text-primary">
              <Check className="size-3.5" aria-hidden />
              {t.teams.active}
            </span>
          )}
          {currentUserRole && <RoleBadge role={currentUserRole} />}
          {team.is_public && <span>{t.filters.public}</span>}
          <span>
            {t.teams.created} {formatDate(team.created_at, locale)}
          </span>
        </div>
      </div>
    </header>
  )
}
