-- Replace a song's tags in one transaction: a failed insert used to leave the song with none.
-- SECURITY INVOKER, so the table policies still decide who may do it.
CREATE OR REPLACE FUNCTION set_song_tags(p_song_id UUID, p_tag_ids UUID[])
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  DELETE FROM song_tag_assignments WHERE song_id = p_song_id;

  -- A tag deleted meanwhile is skipped instead of failing the whole save
  INSERT INTO song_tag_assignments (song_id, tag_id)
  SELECT p_song_id, id FROM song_tags WHERE id = ANY (p_tag_ids);
END;
$$;
REVOKE ALL ON FUNCTION set_song_tags(UUID, UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION set_song_tags(UUID, UUID[]) TO authenticated, service_role;
