-- Reorder a playlist in one atomic call. Replaces 2N client-side updates, and makes the
-- "guest editing" setting work: the playlist_songs UPDATE policy only covers the owner and team,
-- so a guest's reorder matched no rows and was silently lost.
--
-- Allowed: the owner, a team member with the 'member' permission, service_role, or anyone while
-- the playlist is public, unexpired and has guest editing on. It can only change positions.
CREATE OR REPLACE FUNCTION reorder_playlist_songs(p_playlist_id UUID, p_song_ids UUID[])
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  playlist_record playlists%ROWTYPE;
BEGIN
  -- Locks the playlist so two reorders cannot interleave
  SELECT * INTO playlist_record FROM playlists WHERE id = p_playlist_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Playlist not found';
  END IF;

  IF auth.role() IS DISTINCT FROM 'service_role'
    AND NOT COALESCE(
      playlist_record.user_id = auth.uid()
      OR (
        playlist_record.team_id IS NOT NULL
        AND has_team_permission(playlist_record.team_id, auth.uid(), 'member')
      )
      OR (
        playlist_record.is_public
        AND playlist_record.allow_guest_editing
        AND (playlist_record.share_expires_at IS NULL OR playlist_record.share_expires_at > now())
      ),
      false
    )
  THEN
    RAISE EXCEPTION 'Not allowed to reorder this playlist' USING ERRCODE = '42501';
  END IF;

  -- Move out of the way first: (playlist_id, position) is unique
  UPDATE playlist_songs SET position = position + 10000 WHERE playlist_id = p_playlist_id;

  -- Songs follow p_song_ids. Any the caller did not know about (added meanwhile) keep their
  -- relative order at the end; ids no longer in the playlist are ignored.
  UPDATE playlist_songs AS ps
  SET position = ordered.new_position
  FROM (
    SELECT
      song_id,
      row_number() OVER (ORDER BY array_position(p_song_ids, song_id) NULLS LAST, position) - 1
        AS new_position
    FROM playlist_songs
    WHERE playlist_id = p_playlist_id
  ) AS ordered
  WHERE ps.playlist_id = p_playlist_id AND ps.song_id = ordered.song_id;
END;
$$;

REVOKE ALL ON FUNCTION reorder_playlist_songs(UUID, UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION reorder_playlist_songs(UUID, UUID[]) TO anon, authenticated, service_role;
