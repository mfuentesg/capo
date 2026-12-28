-- Which songs a token reads: the owner's personal songs and/or some of their teams'.
-- team_ids NULL means every team, which is what tokens created before this keep.
ALTER TABLE api_tokens
  ADD COLUMN include_personal BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN team_ids UUID[],
  ADD CONSTRAINT api_tokens_scope_not_empty
    CHECK (include_personal OR team_ids IS NULL OR cardinality(team_ids) > 0);

-- Set on creation only: there is deliberately no UPDATE grant, so a token cannot be widened.
GRANT SELECT (include_personal, team_ids) ON api_tokens TO authenticated;
GRANT INSERT (include_personal, team_ids) ON api_tokens TO authenticated;

-- Regenerating returns the row, which now carries the scope.
DROP FUNCTION rotate_api_token(UUID, TEXT);

CREATE FUNCTION rotate_api_token(p_id UUID, p_token_hash TEXT)
RETURNS TABLE (
  id UUID, name TEXT, created_at TIMESTAMPTZ, last_used_at TIMESTAMPTZ, revoked_at TIMESTAMPTZ,
  include_personal BOOLEAN, team_ids UUID[]
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  UPDATE api_tokens t SET token_hash = p_token_hash, last_used_at = NULL
   WHERE t.id = p_id AND t.user_id = auth.uid() AND t.revoked_at IS NULL
  RETURNING t.id, t.name, t.created_at, t.last_used_at, t.revoked_at,
            t.include_personal, t.team_ids;
$$;

REVOKE ALL ON FUNCTION rotate_api_token(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION rotate_api_token(UUID, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION export_songs_for_token(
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
  v_personal BOOLEAN;
  v_teams UUID[];
  v_limit INT := LEAST(GREATEST(COALESCE(p_limit, 200), 1), 500);
BEGIN
  UPDATE api_tokens t SET last_used_at = now()
   WHERE t.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
     AND t.revoked_at IS NULL
  RETURNING t.user_id, t.include_personal, t.team_ids INTO v_user, v_personal, v_teams;

  IF v_user IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT, NULL::TIMESTAMPTZ, FALSE;
    RETURN;
  END IF;

  RETURN QUERY
  SELECT s.id, s.title::TEXT, s.artist::TEXT, s.lyrics, s.updated_at, TRUE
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
