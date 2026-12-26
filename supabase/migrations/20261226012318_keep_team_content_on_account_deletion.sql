-- Deleting an account no longer deletes the band's songs and playlists, and deleting a team or an
-- account with content no longer fails on the activity log. Changes constraints; no data changes.

-- created_by is history, not ownership: personal rows still cascade through user_id.
ALTER TABLE songs ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE songs DROP CONSTRAINT songs_created_by_fkey,
  ADD CONSTRAINT songs_created_by_fkey FOREIGN KEY (created_by)
    REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE playlists ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE playlists DROP CONSTRAINT playlists_created_by_fkey,
  ADD CONSTRAINT playlists_created_by_fkey FOREIGN KEY (created_by)
    REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE teams ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE teams DROP CONSTRAINT teams_created_by_fkey,
  ADD CONSTRAINT teams_created_by_fkey FOREIGN KEY (created_by)
    REFERENCES profiles(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION delete_user_account(p_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR auth.uid() != p_user_id THEN
    RAISE EXCEPTION 'Not authorized to delete this account' USING ERRCODE = '42501';
  END IF;

  -- A team with other people in it needs a new owner first
  IF EXISTS (
    SELECT 1 FROM team_members mine
    JOIN team_members other ON other.team_id = mine.team_id AND other.user_id <> mine.user_id
    WHERE mine.user_id = p_user_id AND mine.role = 'owner'
      AND NOT EXISTS (
        SELECT 1 FROM team_members co
        WHERE co.team_id = mine.team_id AND co.user_id <> p_user_id AND co.role = 'owner'
      )
  ) THEN
    RAISE EXCEPTION 'OWNS_SHARED_TEAM';
  END IF;

  -- Teams nobody else is in go with the account
  DELETE FROM teams t
  WHERE EXISTS (SELECT 1 FROM team_members m WHERE m.team_id = t.id AND m.user_id = p_user_id)
    AND NOT EXISTS (SELECT 1 FROM team_members m WHERE m.team_id = t.id AND m.user_id <> p_user_id);

  DELETE FROM auth.users WHERE id = p_user_id;
END;
$$;

-- Also stops copying whole lyrics into the log: only the names of changed fields are kept.
CREATE OR REPLACE FUNCTION log_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  row_data JSONB := to_jsonb(CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END);
  entity TEXT := CASE TG_TABLE_NAME WHEN 'songs' THEN 'song' WHEN 'playlists' THEN 'playlist' ELSE 'team' END;
  label TEXT := CASE TG_TABLE_NAME WHEN 'songs' THEN 'title' ELSE 'name' END;
  verb TEXT := CASE TG_OP WHEN 'INSERT' THEN 'created' WHEN 'UPDATE' THEN 'updated' ELSE 'deleted' END;
  actor UUID;
  team UUID;
  details JSONB;
  changed JSONB;
BEGIN
  IF TG_TABLE_NAME = 'teams' THEN
    actor := (row_data ->> 'created_by')::UUID;
    team := CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE (row_data ->> 'id')::UUID END;
  ELSE
    actor := (row_data ->> 'user_id')::UUID;
    team := (row_data ->> 'team_id')::UUID;
  END IF;

  details := jsonb_build_object(label, row_data -> label);

  IF TG_OP = 'UPDATE' THEN
    SELECT jsonb_agg(n.key ORDER BY n.key) INTO changed
    FROM jsonb_each(to_jsonb(NEW)) n
    WHERE n.value IS DISTINCT FROM to_jsonb(OLD) -> n.key
      AND n.key NOT IN ('updated_at', 'search_vector', 'created_by');
    -- Nothing a person did, such as created_by cleared by an account deletion
    IF changed IS NULL THEN
      RETURN NEW;
    END IF;
    IF TG_TABLE_NAME <> 'teams' THEN
      details := details || jsonb_build_object('changed_fields', changed);
    END IF;
  ELSIF TG_OP = 'DELETE' AND TG_TABLE_NAME = 'teams' THEN
    details := details || jsonb_build_object('team_id', OLD.id);
  END IF;

  -- While a team or account is being deleted its rows go one by one, and a log entry pointing
  -- at the missing parent would roll the whole deletion back.
  IF (team IS NOT NULL AND NOT EXISTS (SELECT 1 FROM teams WHERE id = team))
    OR (actor IS NOT NULL AND NOT EXISTS (SELECT 1 FROM profiles WHERE id = actor))
  THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  INSERT INTO activity_log (user_id, team_id, action, entity_type, entity_id, metadata)
  VALUES (actor, team, entity || '_' || verb, entity, (row_data ->> 'id')::UUID, details);

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;
