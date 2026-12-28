-- SECURITY DEFINER functions were executable by everyone, signed in or not. Leave anonymous
-- callers only the public entry points: get_shared_playlist, export_songs_for_token and
-- reorder_playlist_songs (guest editing).

-- The membership helpers are used inside RLS policies, which applied to every role. Scope those
-- policies to signed-in users first (their expressions are unchanged and matched nothing without
-- a session), so anonymous reads keep returning no rows instead of "permission denied".
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname FROM pg_policies
    WHERE schemaname = 'public'
      AND roles = '{public}'
      AND (coalesce(qual, '') || coalesce(with_check, ''))
          ~ '\m(is_team_member|has_team_permission|get_team_role|can_access_song)\('
  LOOP
    EXECUTE format('ALTER POLICY %I ON %I.%I TO authenticated',
      pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END $$;

-- The one thing those policies did give anonymous visitors
CREATE POLICY "Public teams are readable without signing in" ON teams FOR SELECT TO anon
  USING (is_public = true);

REVOKE EXECUTE ON FUNCTION
  accept_team_invitation(text),
  add_song_to_playlist(uuid, uuid),
  can_access_song(uuid),
  change_team_member_role(uuid, uuid, team_role_enum),
  create_team_with_owner(text, boolean, text),
  decline_team_invitation(text),
  delete_user_account(uuid),
  ensure_share_code(uuid),
  get_my_pending_invitations(),
  get_team_role(uuid, uuid),
  has_team_permission(uuid, uuid, team_role_enum),
  invite_team_member(uuid, text, team_role_enum),
  is_team_member(uuid, uuid),
  leave_team(uuid),
  merge_user_preferences(jsonb),
  remove_team_member(uuid, uuid),
  resend_team_invitation(uuid),
  transfer_team_ownership(uuid, uuid)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
  accept_team_invitation(text),
  add_song_to_playlist(uuid, uuid),
  can_access_song(uuid),
  change_team_member_role(uuid, uuid, team_role_enum),
  create_team_with_owner(text, boolean, text),
  decline_team_invitation(text),
  delete_user_account(uuid),
  ensure_share_code(uuid),
  get_my_pending_invitations(),
  get_team_role(uuid, uuid),
  has_team_permission(uuid, uuid, team_role_enum),
  invite_team_member(uuid, text, team_role_enum),
  is_team_member(uuid, uuid),
  leave_team(uuid),
  merge_user_preferences(jsonb),
  remove_team_member(uuid, uuid),
  resend_team_invitation(uuid),
  transfer_team_ownership(uuid, uuid)
TO authenticated, service_role;

-- Trigger functions are run by their triggers, never called directly
REVOKE EXECUTE ON FUNCTION
  add_owner_as_member(),
  auto_ensure_share_code(),
  delete_invitations_of_removed_member(),
  handle_new_user(),
  log_activity(),
  send_invitation_email()
FROM PUBLIC, anon, authenticated;

ALTER FUNCTION api_tokens_revocation_is_one_way() SET search_path = public;
