"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { useQueryClient } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription
} from "@/components/ui/form"
import { IconPicker } from "@/components/ui/icon-picker"
import { Input } from "@/components/ui/input"
import { createTeamAction } from "../api/actions"
import { teamsKeys } from "../hooks/query-keys"
import { toast } from "sonner"
import { useUser } from "@/features/auth"
import { useTranslation } from "@/hooks/use-translation"
import type { TablesInsert } from "@/lib/supabase/database.types"

type TeamFormValues = {
  name: string
  icon?: string
}

export function CreateTeamForm() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { data: user } = useUser()
  const { t } = useTranslation()

  const teamFormSchema = z.object({
    name: z
      .string()
      .min(1, t.validation.required.replace("{field}", t.validation.teamName))
      .max(100, t.validation.tooLong.replace("{field}", t.validation.teamName))
      .trim(),
    icon: z.string().optional()
  })

  const form = useForm<TeamFormValues>({
    resolver: zodResolver(teamFormSchema),
    defaultValues: {
      name: "",
      icon: "Users"
    }
  })

  const onSubmit = async (values: TeamFormValues) => {
    if (!user?.id) {
      toast.error(t.toasts.teamCreatedAuthRequired)
      return
    }

    try {
      const teamData: TablesInsert<"teams"> = {
        name: values.name,
        is_public: false, // Teams are private by default until discovery feature is implemented
        icon: values.icon,
        created_by: user.id // DB function will override this with auth.uid()
      }

      const teamId = await createTeamAction(teamData)
      await queryClient.invalidateQueries({ queryKey: teamsKeys.list() })
      toast.success(t.toasts.teamCreated)
      // Redirect to teams page with query parameter to switch to the new team
      router.push(`/dashboard/teams?switchToTeamId=${teamId}`)
    } catch (error) {
      console.error("Error creating team:", error)
      toast.error(t.toasts.teamCreatedFailed)
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="mt-8">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem className="gap-3">
              <FormLabel htmlFor="team-name" className="text-muted-foreground">
                {t.teams.teamName}
              </FormLabel>
              {/* Set like the title it will become on the team page */}
              <div className="flex items-center gap-2 border-b border-input transition-colors focus-within:border-ring has-[[aria-invalid=true]]:border-destructive sm:gap-3">
                <FormField
                  control={form.control}
                  name="icon"
                  render={({ field: iconField }) => (
                    <IconPicker
                      value={iconField.value}
                      onChange={iconField.onChange}
                      iconClassName="size-7 sm:size-9"
                      triggerClassName="-ml-2 shrink-0 rounded-lg border-0 bg-transparent hover:bg-foreground/10"
                      idBase="create-team-form-icon-picker"
                    />
                  )}
                />
                <FormControl>
                  <Input
                    id="team-name"
                    placeholder={t.teams.teamNamePlaceholder}
                    className="h-14 border-0 bg-transparent px-0 text-2xl font-bold tracking-tight shadow-none placeholder:font-normal placeholder:text-muted-foreground/60 focus-visible:ring-0 sm:h-18 sm:text-4xl md:text-4xl dark:bg-transparent"
                    {...field}
                  />
                </FormControl>
              </div>
              <FormDescription>
                {t.teams.teamNameDescription}
                {t.teams.clickIconToChange}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="mt-8 flex items-center gap-2">
          <Button
            type="submit"
            size="lg"
            className="rounded-full"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting ? t.teams.creating : t.teams.createTeam}
          </Button>
          <Button type="button" size="lg" variant="ghost" className="rounded-full" asChild>
            <Link href="/dashboard/teams">{t.common.cancel}</Link>
          </Button>
        </div>
      </form>
    </Form>
  )
}
