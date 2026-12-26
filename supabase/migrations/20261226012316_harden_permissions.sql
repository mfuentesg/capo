-- Permission fixes. Functions and policies only; no table or data changes.

-- 1. A non-member has a NULL role, and `NULL != 'owner'` is not true, so the old check let anyone
--    signed in transfer any team.
CREATE OR REPLACE FUNCTION transfer_team_ownership(target_team_id UUID, new_owner_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_id UUID := auth.uid();
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;

  IF get_team_role(target_team_id, caller_id) IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'Only team owner can transfer ownership' USING ERRCODE = '42501';
  END IF;

  IF NOT is_team_member(target_team_id, new_owner_id) THEN
    RAISE EXCEPTION 'New owner must be a team member';
  END IF;

  IF caller_id = new_owner_id THEN
    RAISE EXCEPTION 'Cannot transfer ownership to yourself';
  END IF;

  UPDATE team_members SET role = 'admin' WHERE team_id = target_team_id AND user_id = caller_id;
  UPDATE team_members SET role = 'owner' WHERE team_id = target_team_id AND user_id = new_owner_id;
  UPDATE teams SET created_by = new_owner_id WHERE id = target_team_id;

  INSERT INTO activity_log (user_id, team_id, action, entity_type, entity_id, metadata)
  VALUES (
    caller_id, target_team_id, 'team_ownership_transferred', 'team', target_team_id,
    jsonb_build_object('old_owner_id', caller_id, 'new_owner_id', new_owner_id)
  );
END;
$$;

-- 2. Preferences could be written for any user, signed in or not.
CREATE OR REPLACE FUNCTION merge_user_preference(p_user_id UUID, p_key TEXT, p_value TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  UPDATE profiles
  SET preferences = jsonb_set(
    COALESCE(preferences, '{}'::jsonb), ARRAY[p_key], to_jsonb(p_value), true
  )
  WHERE id = p_user_id;
END;
$$;
REVOKE ALL ON FUNCTION merge_user_preference(UUID, TEXT, TEXT) FROM PUBLIC, anon;

-- 3. Maintenance jobs run from cron, not from clients.
REVOKE ALL ON FUNCTION cleanup_expired_shares() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION delete_expired_team_invitations() FROM PUBLIC, anon, authenticated;

-- 4. An admin could insert an owner or admin invitation directly, bypassing invite_team_member.
DROP POLICY "Owners and admins can create invitations" ON team_invitations;
CREATE POLICY "Owners and admins can create invitations" ON team_invitations
FOR INSERT WITH CHECK (
  (SELECT auth.uid()) = invited_by
  AND (
    get_team_role(team_id, (SELECT auth.uid())) = 'owner'
    OR (get_team_role(team_id, (SELECT auth.uid())) = 'admin' AND role IN ('member', 'viewer'))
  )
);

-- 5. A removed member could rejoin with the invitation they had already used.
CREATE OR REPLACE FUNCTION delete_invitations_of_removed_member()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM team_invitations ti
  USING profiles p
  WHERE p.id = OLD.user_id AND ti.team_id = OLD.team_id AND lower(ti.email) = lower(p.email);
  RETURN OLD;
END;
$$;
CREATE TRIGGER delete_invitations_of_removed_member
AFTER DELETE ON team_members
FOR EACH ROW EXECUTE FUNCTION delete_invitations_of_removed_member();

-- 6. Any song id could be put into your own playlist, which then made it readable.
CREATE OR REPLACE FUNCTION can_access_song(p_song_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM songs s
    WHERE s.id = p_song_id
      AND (s.user_id = auth.uid() OR (s.team_id IS NOT NULL AND is_team_member(s.team_id, auth.uid())))
  );
$$;

CREATE POLICY "Playlist songs must be your own or your team's" ON playlist_songs
AS RESTRICTIVE FOR INSERT WITH CHECK (can_access_song(song_id));

CREATE OR REPLACE FUNCTION add_song_to_playlist(p_playlist_id UUID, p_song_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  next_position integer;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM playlists p
    WHERE p.id = p_playlist_id
      AND (
        p.user_id = auth.uid()
        OR (p.team_id IS NOT NULL AND has_team_permission(p.team_id, auth.uid(), 'member'))
      )
  ) OR NOT can_access_song(p_song_id) THEN
    RAISE EXCEPTION 'Not authorized to modify this playlist' USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(MAX(position) + 1, 0) INTO next_position
  FROM playlist_songs WHERE playlist_id = p_playlist_id;

  INSERT INTO playlist_songs (playlist_id, song_id, position)
  VALUES (p_playlist_id, p_song_id, next_position)
  ON CONFLICT (playlist_id, song_id) DO NOTHING;
END;
$$;

-- 7. Viewers could edit and delete team tags. They can still read them.
DROP POLICY "Team members manage team tags" ON song_tags;
CREATE POLICY "Team members read team tags" ON song_tags
FOR SELECT USING (team_id IS NOT NULL AND is_team_member(team_id, (SELECT auth.uid())));
CREATE POLICY "Team editors create team tags" ON song_tags
FOR INSERT WITH CHECK (
  team_id IS NOT NULL AND has_team_permission(team_id, (SELECT auth.uid()), 'member')
);
CREATE POLICY "Team editors update team tags" ON song_tags
FOR UPDATE USING (
  team_id IS NOT NULL AND has_team_permission(team_id, (SELECT auth.uid()), 'member')
);
CREATE POLICY "Team editors delete team tags" ON song_tags
FOR DELETE USING (
  team_id IS NOT NULL AND has_team_permission(team_id, (SELECT auth.uid()), 'member')
);

DROP POLICY "Users manage tag assignments for accessible songs" ON song_tag_assignments;
CREATE POLICY "Users read tag assignments for accessible songs" ON song_tag_assignments
FOR SELECT USING (can_access_song(song_id));
CREATE POLICY "Editors add tag assignments" ON song_tag_assignments
FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM songs s WHERE s.id = song_id AND (
      s.user_id = (SELECT auth.uid())
      OR (s.team_id IS NOT NULL AND has_team_permission(s.team_id, (SELECT auth.uid()), 'member'))
    )
  )
);
CREATE POLICY "Editors remove tag assignments" ON song_tag_assignments
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM songs s WHERE s.id = song_id AND (
      s.user_id = (SELECT auth.uid())
      OR (s.team_id IS NOT NULL AND has_team_permission(s.team_id, (SELECT auth.uid()), 'member'))
    )
  )
);
