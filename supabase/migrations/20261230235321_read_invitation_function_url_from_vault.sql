-- Let local development point invitation emails at its own Edge Function.

CREATE OR REPLACE FUNCTION send_invitation_email()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  team_name_var TEXT;
  inviter_name_var TEXT;
  role_str TEXT;
  function_url TEXT;
  request_id BIGINT;
BEGIN
  -- Get team name
  SELECT teams.name INTO team_name_var
  FROM teams
  WHERE teams.id = NEW.team_id;

  -- Get inviter name
  SELECT COALESCE(profiles.full_name, profiles.email, 'A team member') INTO inviter_name_var
  FROM profiles
  WHERE profiles.id = NEW.invited_by;

  -- Convert role enum to string
  role_str := NEW.role::TEXT;

  -- Resolve Edge Function URL:
  -- 1. The `edge_function_url` Vault secret (local development: supabase/seed.sql)
  -- 2. Otherwise the production Edge Function
  -- (hosted Supabase does not allow custom database settings, hence Vault)
  SELECT decrypted_secret INTO function_url
  FROM vault.decrypted_secrets
  WHERE name = 'edge_function_url';

  IF function_url IS NULL OR function_url = '' THEN
    function_url := 'https://nkovbbyvehbyzxdhbckn.supabase.co/functions/v1/user-team-invite';
  END IF;

  -- Make async HTTP request to Edge Function using pg_net
  -- pg_net runs async, so this won't block the invitation creation
  SELECT INTO request_id
    net.http_post(
      url := function_url,
      headers := jsonb_build_object(
        'Content-Type', 'application/json'
      ),
      body := jsonb_build_object(
        'to', NEW.email,
        'teamName', team_name_var,
        'inviterName', inviter_name_var,
        'token', NEW.token,
        'role', role_str
      )
    );

  -- Log the request (optional, for debugging)
  RAISE LOG 'Invitation email queued for % (team: %, token: %): request_id=%',
    NEW.email, team_name_var, NEW.token, request_id;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Don't fail the invitation creation if email sending fails
  RAISE WARNING 'Failed to queue invitation email for %: %', NEW.email, SQLERRM;
  RETURN NEW;
END;
$$;
