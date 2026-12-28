-- Delete: only a revoked token, only by its owner.
GRANT DELETE ON api_tokens TO authenticated;
CREATE POLICY "Users delete own revoked api tokens" ON api_tokens FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND revoked_at IS NOT NULL);

-- Regenerate: swap the secret of a live token. A function rather than an UPDATE grant on
-- token_hash, so nothing else can be rewritten.
CREATE OR REPLACE FUNCTION rotate_api_token(p_id UUID, p_token_hash TEXT)
RETURNS TABLE (
  id UUID, name TEXT, created_at TIMESTAMPTZ, last_used_at TIMESTAMPTZ, revoked_at TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  UPDATE api_tokens t SET token_hash = p_token_hash, last_used_at = NULL
   WHERE t.id = p_id AND t.user_id = auth.uid() AND t.revoked_at IS NULL
  RETURNING t.id, t.name, t.created_at, t.last_used_at, t.revoked_at;
$$;

REVOKE ALL ON FUNCTION rotate_api_token(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION rotate_api_token(UUID, TEXT) TO authenticated;

-- Narrow the export to the song list and lyrics. Enforced here because anyone holding a token
-- can call this function directly. The return type changes, so it has to be dropped first.
DROP FUNCTION export_songs_for_token(TEXT, TIMESTAMPTZ, TIMESTAMPTZ, UUID, INT);

CREATE FUNCTION export_songs_for_token(
  p_token TEXT,
  p_since TIMESTAMPTZ,
  p_after_updated TIMESTAMPTZ,
  p_after_id UUID,
  p_limit INT
)
RETURNS TABLE (
  id UUID, title TEXT, artist TEXT, lyrics TEXT, updated_at TIMESTAMPTZ, valid BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user UUID;
  v_limit INT := LEAST(GREATEST(COALESCE(p_limit, 200), 1), 500);
BEGIN
  UPDATE api_tokens t SET last_used_at = now()
   WHERE t.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
     AND t.revoked_at IS NULL
  RETURNING t.user_id INTO v_user;

  IF v_user IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::TIMESTAMPTZ, FALSE;
    RETURN;
  END IF;

  RETURN QUERY
  SELECT s.id, s.title::TEXT, s.artist::TEXT, s.lyrics, s.updated_at, TRUE
    FROM songs s
   WHERE (s.user_id = v_user
          OR (s.team_id IS NOT NULL AND is_team_member(s.team_id, v_user)))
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
