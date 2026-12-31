// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts"

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY")
const SITE_URL = Deno.env.get("SITE_URL") || "https://capo.mfuentesg.dev"

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")

// Local development: deliver to Resend's test inbox instead of the invited address
const RESEND_SIMULATE = Deno.env.get("RESEND_SIMULATE") === "true"

/** Keeps `@resend.dev` addresses (bounced@, complained@…) so each event can still be triggered. */
const simulatedRecipient = (email: string) =>
  email.endsWith("@resend.dev")
    ? email
    : `delivered+${email.split("@")[0].replace(/[^a-z0-9._-]/gi, "-")}@resend.dev`

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

interface Invitation {
  email: string
  role: string
  teams: { name: string }
  profiles: { full_name: string | null; email: string | null } | null
}

/**
 * The endpoint takes no credentials, so only the token is read from the request: recipient and
 * names come from a pending invitation in the database, never from the caller.
 */
const findInvitation = async (token: string): Promise<Invitation | null> => {
  const query = new URLSearchParams({
    select: "email,role,teams(name),profiles!team_invitations_invited_by_fkey(full_name,email)",
    token: `eq.${token}`,
    accepted_at: "is.null",
    expires_at: `gt.${new Date().toISOString()}`
  })
  const res = await fetch(`${SUPABASE_URL}/rest/v1/team_invitations?${query}`, {
    headers: { apikey: SERVICE_ROLE_KEY!, Authorization: `Bearer ${SERVICE_ROLE_KEY}` }
  })
  if (!res.ok) throw new Error(`Invitation lookup failed: ${res.status}`)
  const [invitation] = await res.json()
  return invitation ?? null
}

const createInvitationEmail = (
  teamName: string,
  inviterName: string,
  acceptUrl: string,
  role: string
): string => {
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Team Invitation</title>
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background-color: #f8f9fa; border-radius: 8px; padding: 30px; margin-bottom: 20px;">
          <h1 style="color: #1a1a1a; margin-top: 0; font-size: 24px;">You've been invited to join a team! 🎵</h1>
          <p style="font-size: 16px; color: #4a5568; margin-bottom: 20px;">
            <strong>${inviterName}</strong> has invited you to join <strong>${teamName}</strong> on Capo as a <strong>${role}</strong>.
          </p>
          <p style="font-size: 16px; color: #4a5568; margin-bottom: 30px;">
            Capo helps teams collaborate on music projects, manage playlists, and share songs together.
          </p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${acceptUrl}"
               style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 14px 32px; border-radius: 6px; font-weight: 600; font-size: 16px;">
              Accept Invitation
            </a>
          </div>
          <p style="font-size: 14px; color: #718096; margin-top: 30px;">
            This invitation will expire in 7 days. If you didn't expect this invitation, you can safely ignore this email.
          </p>
        </div>
        <div style="text-align: center; padding: 20px; color: #a0aec0; font-size: 12px;">
          <p>Capo - Collaborative Music Management</p>
          <p style="margin-top: 10px;">
            If the button doesn't work, copy and paste this link into your browser:<br>
            <a href="${acceptUrl}" style="color: #2563eb; word-break: break-all;">${acceptUrl}</a>
          </p>
        </div>
      </body>
    </html>
  `
}

const handler = async (request: Request): Promise<Response> => {
  try {
    // Validate API key
    if (!RESEND_API_KEY) {
      return new Response(JSON.stringify({ error: "RESEND_API_KEY not configured" }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      })
    }

    const { token } = (await request.json()) as { token?: string }
    const invitation = token ? await findInvitation(token) : null
    if (!token || !invitation) {
      return new Response(JSON.stringify({ error: "No pending invitation" }), {
        status: 404,
        headers: { "Content-Type": "application/json" }
      })
    }

    const to = RESEND_SIMULATE ? simulatedRecipient(invitation.email) : invitation.email
    if (RESEND_SIMULATE) console.log(`Simulated email: ${invitation.email} -> ${to}`)
    const teamName = invitation.teams.name
    const inviterName =
      invitation.profiles?.full_name ?? invitation.profiles?.email ?? "A team member"

    const acceptUrl = `${SITE_URL}/teams/accept-invitation?token=${encodeURIComponent(token)}`
    const html = createInvitationEmail(
      escapeHtml(teamName),
      escapeHtml(inviterName),
      acceptUrl,
      escapeHtml(invitation.role)
    )

    // Send email via Resend
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`
      },
      body: JSON.stringify({
        from: "capo@mfuentesg.dev",
        to,
        subject: `You've been invited to join ${teamName} on Capo`,
        html
      })
    })

    const data = await res.json()

    // Check if email was sent successfully
    if (!res.ok) {
      console.error("Resend rejected the invitation:", data)
      return new Response(JSON.stringify({ error: "Failed to send email" }), {
        status: res.status,
        headers: { "Content-Type": "application/json" }
      })
    }

    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    })
  } catch (error) {
    console.error("Error sending invitation email:", error)
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    })
  }
}

Deno.serve(handler)
