-- A public playlist used to be readable by anyone, so all of them could be listed, with lyrics and
-- private notes, without knowing any link. Share pages now read through a function that takes the
-- code, and the tables are readable only by the owner and the team. Policies and one function.

CREATE OR REPLACE FUNCTION get_shared_playlist(p_share_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  playlist_record playlists%ROWTYPE;
  is_insider BOOLEAN;
BEGIN
  SELECT * INTO playlist_record FROM playlists WHERE share_code = p_share_code;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  is_insider := COALESCE(
    playlist_record.user_id = auth.uid()
    OR (playlist_record.team_id IS NOT NULL AND is_team_member(playlist_record.team_id, auth.uid())),
    false
  );

  IF NOT is_insider AND NOT (
    playlist_record.is_public
    AND (playlist_record.share_expires_at IS NULL OR playlist_record.share_expires_at > now())
  ) THEN
    RETURN NULL;
  END IF;

  RETURN to_jsonb(playlist_record) || jsonb_build_object(
    'playlist_songs',
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'song_id', ps.song_id,
            'position', ps.position,
            'song', jsonb_build_object(
              'id', s.id, 'title', s.title, 'artist', s.artist, 'key', s.key, 'bpm', s.bpm,
              'lyrics', s.lyrics, 'transpose', s.transpose, 'capo', s.capo, 'status', s.status,
              -- Notes and tags belong to the band, not to whoever has the link
              'notes', CASE WHEN is_insider THEN s.notes END,
              'song_tag_assignments', CASE WHEN is_insider THEN COALESCE(
                (
                  SELECT jsonb_agg(jsonb_build_object(
                    'song_tags', jsonb_build_object('id', t.id, 'name', t.name, 'color', t.color)
                  ))
                  FROM song_tag_assignments a JOIN song_tags t ON t.id = a.tag_id
                  WHERE a.song_id = s.id
                ),
                '[]'::jsonb
              ) ELSE '[]'::jsonb END
            )
          ) ORDER BY ps.position
        )
        FROM playlist_songs ps JOIN songs s ON s.id = ps.song_id
        WHERE ps.playlist_id = playlist_record.id
      ),
      '[]'::jsonb
    )
  );
END;
$$;
REVOKE ALL ON FUNCTION get_shared_playlist(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_shared_playlist(TEXT) TO anon, authenticated, service_role;

DROP POLICY "Playlists readable by owner, team, or if public" ON playlists;
CREATE POLICY "Playlists readable by owner or team" ON playlists
FOR SELECT USING (
  user_id = (SELECT auth.uid())
  OR (team_id IS NOT NULL AND is_team_member(team_id, (SELECT auth.uid())))
);

DROP POLICY "Playlist songs readable by owner, team, or if public" ON playlist_songs;
CREATE POLICY "Playlist songs readable by owner or team" ON playlist_songs
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM playlists p
    WHERE p.id = playlist_songs.playlist_id
      AND (
        p.user_id = (SELECT auth.uid())
        OR (p.team_id IS NOT NULL AND is_team_member(p.team_id, (SELECT auth.uid())))
      )
  )
);

DROP POLICY "Users can read own, team, or public-playlist songs" ON songs;
CREATE POLICY "Users can read own or team songs" ON songs
FOR SELECT USING (
  user_id = (SELECT auth.uid())
  OR (team_id IS NOT NULL AND is_team_member(team_id, (SELECT auth.uid())))
  -- A teammate's own song in a shared team setlist stays visible to the team, as before
  OR EXISTS (
    SELECT 1 FROM playlist_songs ps JOIN playlists p ON p.id = ps.playlist_id
    WHERE ps.song_id = songs.id AND p.is_public
      AND p.team_id IS NOT NULL AND is_team_member(p.team_id, (SELECT auth.uid()))
  )
);
