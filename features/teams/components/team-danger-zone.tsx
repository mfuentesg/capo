"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { RoleBadge } from "./role-badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger
} from "@/components/ui/alert-dialog"
import { ArrowLeftRight, LogOut, Trash2 } from "lucide-react"
import { useTranslation } from "@/hooks/use-translation"
import type { Tables } from "@/lib/supabase/database.types"
import { createOverlayIds } from "@/lib/ui/stable-overlay-ids"

type TeamMemberWithName = Tables<"team_members"> & {
  user_full_name: string | null
  user_email: string | null
}

const DESTRUCTIVE_TRIGGER =
  "shrink-0 rounded-full bg-destructive/10 text-destructive hover:bg-destructive/20 hover:text-destructive dark:hover:bg-destructive/20"

function DangerRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
      {children}
    </div>
  )
}

function DangerText({ title, description }: { title: string; description: string }) {
  return (
    <div className="max-w-prose min-w-0">
      <h3 className="font-medium">{title}</h3>
      <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
    </div>
  )
}

interface OwnerDangerActionsProps {
  teamName: string
  otherMembers: TeamMemberWithName[]
  hasOtherMembers: boolean
  selectedNewOwnerId: string
  onSelectNewOwner: (value: string) => void
  onTransferOwnership: () => void
  onTransferAndLeave: () => void
  onDelete: () => void
  isDeleting?: boolean
  isTransferring?: boolean
  getMemberLabel: (member: TeamMemberWithName) => string
}

function OwnerDangerActions({
  teamName,
  otherMembers,
  hasOtherMembers,
  selectedNewOwnerId,
  onSelectNewOwner,
  onTransferOwnership,
  onTransferAndLeave,
  onDelete,
  isDeleting,
  isTransferring,
  getMemberLabel
}: OwnerDangerActionsProps) {
  const { t } = useTranslation()
  const deleteOnlyDialogIds = createOverlayIds(`team-danger-owner-delete-only-${teamName}`)
  const transferDialogIds = createOverlayIds(`team-danger-owner-transfer-${teamName}`)
  const deleteDialogIds = createOverlayIds(`team-danger-owner-delete-${teamName}`)

  if (!hasOtherMembers) {
    return (
      <DangerRow>
        <DangerText title={t.teams.deleteTeam} description={t.teams.deleteTeamDescription} />
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="ghost"
              disabled={isDeleting}
              className={DESTRUCTIVE_TRIGGER}
              id={deleteOnlyDialogIds.triggerId}
              aria-controls={deleteOnlyDialogIds.contentId}
            >
              <Trash2 />
              {t.common.delete}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent id={deleteOnlyDialogIds.contentId}>
            <AlertDialogHeader>
              <AlertDialogTitle>{t.teams.deleteTeamConfirmTitle}</AlertDialogTitle>
              <AlertDialogDescription>
                {t.teams.deleteTeamConfirmDescription.replace("{name}", teamName)}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t.common.cancel}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={onDelete}>
                {t.common.delete}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DangerRow>
    )
  }

  return (
    <>
      <DangerRow>
        <DangerText
          title={t.teams.transferOrLeave}
          description={t.teams.transferOrLeaveDescription}
        />
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="secondary"
              disabled={isTransferring}
              className="shrink-0 rounded-full"
              id={transferDialogIds.triggerId}
              aria-controls={transferDialogIds.contentId}
            >
              <ArrowLeftRight />
              {t.teams.transferOrLeave}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent id={transferDialogIds.contentId}>
            <AlertDialogHeader>
              <AlertDialogTitle>{t.teams.transferOrLeave}</AlertDialogTitle>
              <AlertDialogDescription>{t.teams.transferOrLeaveDescription}</AlertDialogDescription>
            </AlertDialogHeader>
            <div className="py-4">
              <label className="text-sm font-medium mb-2 block">{t.teams.selectNewOwner}</label>
              <Select value={selectedNewOwnerId} onValueChange={onSelectNewOwner}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={t.teams.selectNewOwner} />
                </SelectTrigger>
                <SelectContent>
                  {otherMembers.map((member) => (
                    <SelectItem key={member.user_id} value={member.user_id}>
                      <div className="flex items-center gap-2">
                        <span>{getMemberLabel(member)}</span>
                        {member.role && <RoleBadge role={member.role} className="text-xs" />}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel>{t.common.cancel}</AlertDialogCancel>
              <AlertDialogAction
                variant="outline"
                onClick={onTransferOwnership}
                disabled={!selectedNewOwnerId || isTransferring}
              >
                {isTransferring ? t.teams.transferring : t.teams.transferAndStay}
              </AlertDialogAction>
              <AlertDialogAction
                variant="destructive"
                onClick={onTransferAndLeave}
                disabled={!selectedNewOwnerId || isTransferring}
              >
                {isTransferring ? t.teams.transferring : t.teams.transferAndLeave}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DangerRow>
      <DangerRow>
        <DangerText title={t.teams.deleteTeam} description={t.teams.deleteTeamDescription} />
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="ghost"
              disabled={isDeleting}
              className={DESTRUCTIVE_TRIGGER}
              id={deleteDialogIds.triggerId}
              aria-controls={deleteDialogIds.contentId}
            >
              <Trash2 />
              {t.common.delete}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent id={deleteDialogIds.contentId}>
            <AlertDialogHeader>
              <AlertDialogTitle>{t.teams.deleteTeamConfirmTitle}</AlertDialogTitle>
              <AlertDialogDescription>
                {t.teams.deleteTeamConfirmDescription.replace("{name}", teamName)}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t.common.cancel}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={onDelete}>
                {t.common.delete}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DangerRow>
    </>
  )
}

interface MemberLeaveActionProps {
  teamName: string
  onLeave: () => void
  isLeaving?: boolean
}

function MemberLeaveAction({ teamName, onLeave, isLeaving }: MemberLeaveActionProps) {
  const { t } = useTranslation()
  const leaveDialogIds = createOverlayIds(`team-danger-member-leave-${teamName}`)

  return (
    <DangerRow>
      <DangerText title={t.teams.leaveTeam} description={t.teams.leaveTeamWarning} />
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            variant="ghost"
            disabled={isLeaving}
            className={DESTRUCTIVE_TRIGGER}
            id={leaveDialogIds.triggerId}
            aria-controls={leaveDialogIds.contentId}
          >
            <LogOut />
            {t.teams.leaveShort}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent id={leaveDialogIds.contentId}>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.teams.leaveTeam}</AlertDialogTitle>
            <AlertDialogDescription>
              {t.teams.leaveTeamConfirm.replace("{name}", teamName)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.common.cancel}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={onLeave}>
              {isLeaving ? t.teams.leaving : t.teams.leaveTeam}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DangerRow>
  )
}

interface TeamDangerZoneProps {
  teamName: string
  members: TeamMemberWithName[]
  currentUserId: string
  isOwner: boolean
  onLeave: () => void
  onDelete: () => void
  onTransferOwnership: (newOwnerId: string) => void
  onTransferAndLeave: (newOwnerId: string) => void
  isDeleting?: boolean
  isTransferring?: boolean
  isLeaving?: boolean
}

export function TeamDangerZone({
  teamName,
  members,
  currentUserId,
  isOwner,
  onLeave,
  onDelete,
  onTransferOwnership,
  onTransferAndLeave,
  isDeleting,
  isTransferring,
  isLeaving
}: TeamDangerZoneProps) {
  const { t } = useTranslation()
  const [selectedNewOwnerId, setSelectedNewOwnerId] = useState("")

  // Get other members (excluding current user)
  const otherMembers = members.filter((m) => m.user_id !== currentUserId)
  const hasOtherMembers = otherMembers.length > 0

  const handleTransferOwnership = () => {
    if (selectedNewOwnerId) {
      onTransferOwnership(selectedNewOwnerId)
    }
  }

  const handleTransferAndLeave = () => {
    if (selectedNewOwnerId) {
      onTransferAndLeave(selectedNewOwnerId)
    }
  }

  const getMemberLabel = (member: TeamMemberWithName) =>
    member.user_full_name || member.user_email || member.user_id.slice(0, 8)

  return (
    // The one rule on the page: everything below it changes who has access
    <section className="border-t border-border/60 pt-8">
      <h2 className="text-lg font-bold tracking-tight">{t.account.dangerZone}</h2>
      <div className="mt-6 space-y-8">
        {isOwner ? (
          <OwnerDangerActions
            teamName={teamName}
            otherMembers={otherMembers}
            hasOtherMembers={hasOtherMembers}
            selectedNewOwnerId={selectedNewOwnerId}
            onSelectNewOwner={setSelectedNewOwnerId}
            onTransferOwnership={handleTransferOwnership}
            onTransferAndLeave={handleTransferAndLeave}
            onDelete={onDelete}
            isDeleting={isDeleting}
            isTransferring={isTransferring}
            getMemberLabel={getMemberLabel}
          />
        ) : (
          <MemberLeaveAction teamName={teamName} onLeave={onLeave} isLeaving={isLeaving} />
        )}
      </div>
    </section>
  )
}
