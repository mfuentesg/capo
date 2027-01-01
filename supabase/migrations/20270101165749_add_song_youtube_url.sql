-- The recording of the song, so nobody has to look for it again. HollyShow reads it from the export.
-- The app validates that the link points to a video; the check keeps other hosts out of the export
-- even when a row is written straight through the API.
ALTER TABLE songs
  ADD COLUMN youtube_url TEXT
  CONSTRAINT songs_youtube_url_is_youtube CHECK (
    char_length(youtube_url) <= 500
    AND youtube_url ~ '^https://((www|m|music)\.)?(youtube\.com|youtube-nocookie\.com|youtu\.be)/[^[:space:]]+$'
  );

-- A function's result columns cannot be replaced in place.
DROP FUNCTION export_songs_for_token(TEXT, TIMESTAMPTZ, TIMESTAMPTZ, UUID, INT);

CREATE FUNCTION export_songs_for_token(
  p_token TEXT,
  p_since TIMESTAMPTZ,
  p_after_updated TIMESTAMPTZ,
  p_after_id UUID,
  p_limit INT
)
RETURNS TABLE (
  id UUID, title TEXT, artist TEXT, lyrics TEXT, youtube_url TEXT, updated_at TIMESTAMPTZ,
  valid BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user UUID;
  v_personal BOOLEAN;
  v_teams UUID[];
  v_limit INT := LEAST(GREATEST(COALESCE(p_limit, 200), 1), 500);
BEGIN
  UPDATE api_tokens t SET last_used_at = now()
   WHERE t.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
     AND t.revoked_at IS NULL
  RETURNING t.user_id, t.include_personal, t.team_ids INTO v_user, v_personal, v_teams;

  IF v_user IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::TEXT,
      NULL::TIMESTAMPTZ, FALSE;
    RETURN;
  END IF;

  RETURN QUERY
  SELECT s.id, s.title::TEXT, s.artist::TEXT, s.lyrics, s.youtube_url, s.updated_at, TRUE
    FROM songs s
   -- Membership is checked on every call: a chosen team the owner has left yields nothing.
   WHERE ((v_personal AND s.team_id IS NULL AND s.user_id = v_user)
          OR (s.team_id IS NOT NULL
              AND (v_teams IS NULL OR s.team_id = ANY (v_teams))
              AND is_team_member(s.team_id, v_user)))
     AND (p_since IS NULL OR s.updated_at >= p_since)
     AND (p_after_updated IS NULL
          OR (s.updated_at, s.id) > (p_after_updated, p_after_id))
   ORDER BY s.updated_at, s.id
   LIMIT v_limit;
END;
$$;

REVOKE ALL ON FUNCTION export_songs_for_token(TEXT, TIMESTAMPTZ, TIMESTAMPTZ, UUID, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION export_songs_for_token(TEXT, TIMESTAMPTZ, TIMESTAMPTZ, UUID, INT)
  TO anon, authenticated;
