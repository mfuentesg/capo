BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(31);

-- Fixtures: ana owns a team with a viewer (vic) and a member (mel); oz is an outsider
INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'vic@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'mel@example.test'),
  ('00000000-0000-0000-0000-00000000000d', 'oz@example.test');

CREATE FUNCTION pg_temp.act_as(who TEXT) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', CASE
    WHEN who IS NULL THEN '{"role":"anon"}'
    ELSE json_build_object('role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || who)::text
  END, true);
$$;

INSERT INTO teams (id, name, created_by) VALUES
  ('00000000-0000-0000-0000-000000000100', 'band', '00000000-0000-0000-0000-00000000000a');
INSERT INTO team_members (team_id, user_id, role) VALUES
  ('00000000-0000-0000-0000-000000000100', '00000000-0000-0000-0000-00000000000b', 'viewer'),
  ('00000000-0000-0000-0000-000000000100', '00000000-0000-0000-0000-00000000000c', 'member');
INSERT INTO songs (id, team_id, title, lyrics, notes, created_by) VALUES
  ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-000000000100',
   'Corazón', 'you are the one running', 'private note', '00000000-0000-0000-0000-00000000000c');
INSERT INTO songs (id, user_id, title, created_by) VALUES
  ('00000000-0000-0000-0000-000000000202', '00000000-0000-0000-0000-00000000000a', 'You',
   '00000000-0000-0000-0000-00000000000a');
INSERT INTO playlists (id, team_id, name, share_code, is_public, created_by) VALUES
  ('00000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000100', 'set',
   'CODE1', true, '00000000-0000-0000-0000-00000000000c');
INSERT INTO playlists (id, user_id, name, share_code, created_by) VALUES
  ('00000000-0000-0000-0000-000000000302', '00000000-0000-0000-0000-00000000000d', 'oz',
   'CODE2', '00000000-0000-0000-0000-00000000000d');
INSERT INTO playlist_songs (playlist_id, song_id, position) VALUES
  ('00000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000201', 0);

-- Anonymous visitors: only through the code
SELECT pg_temp.act_as(NULL);
SET LOCAL ROLE anon;
SELECT is((SELECT count(*) FROM playlists), 0::bigint, 'public playlists cannot be listed');
SELECT is((SELECT count(*) FROM songs), 0::bigint, 'nor their songs');
SELECT is(get_shared_playlist('CODE1') -> 'playlist_songs' -> 0 -> 'song' ->> 'title', 'Corazón',
  'the link still works');
SELECT is(get_shared_playlist('CODE1') -> 'playlist_songs' -> 0 -> 'song' ->> 'notes', NULL,
  'without private notes');
SELECT is(get_shared_playlist('CODE2'), NULL, 'a private playlist stays private');
SELECT throws_ok(
  $$SELECT merge_user_preference('00000000-0000-0000-0000-00000000000a', 'theme', 'dark')$$,
  '42501', NULL, 'anon cannot write preferences');
RESET ROLE;

-- An outsider
SELECT pg_temp.act_as('d');
SET LOCAL ROLE authenticated;
SELECT throws_ok(
  $$SELECT transfer_team_ownership('00000000-0000-0000-0000-000000000100', '00000000-0000-0000-0000-00000000000b')$$,
  '42501', NULL, 'an outsider cannot transfer a team');
SELECT throws_ok(
  $$SELECT merge_user_preference('00000000-0000-0000-0000-00000000000a', 'theme', 'dark')$$,
  '42501', NULL, 'nor write another user''s preferences');
SELECT throws_ok(
  $$SELECT add_song_to_playlist('00000000-0000-0000-0000-000000000302', '00000000-0000-0000-0000-000000000202')$$,
  '42501', NULL, 'nor borrow a song by id');
SELECT throws_ok(
  $$INSERT INTO playlist_songs (playlist_id, song_id, position) VALUES ('00000000-0000-0000-0000-000000000302', '00000000-0000-0000-0000-000000000202', 0)$$,
  '42501', NULL, 'not even directly');
RESET ROLE;

-- A viewer
SELECT pg_temp.act_as('b');
SET LOCAL ROLE authenticated;
SELECT throws_ok(
  $$SELECT set_song_tags('00000000-0000-0000-0000-000000000201', ARRAY[]::uuid[]);
    INSERT INTO song_tags (name, team_id) VALUES ('x', '00000000-0000-0000-0000-000000000100')$$,
  '42501', NULL, 'viewers cannot create team tags');
SELECT is(get_shared_playlist('CODE1') -> 'playlist_songs' -> 0 -> 'song' ->> 'notes', 'private note',
  'team members see notes');
RESET ROLE;

-- Only what a signed-out visitor needs can be called without a session
SELECT is(
  (SELECT string_agg(p.proname, ',' ORDER BY p.proname::text COLLATE "C") FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace AND p.prosecdef
      AND has_function_privilege('anon', p.oid, 'execute')),
  'export_songs_for_token,get_shared_playlist,reorder_playlist_songs',
  'anon can call only the public entry points');
SELECT is(
  (SELECT count(*) FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace AND p.prosecdef
      AND p.prorettype = 'trigger'::regtype
      AND has_function_privilege('authenticated', p.oid, 'execute')),
  0::bigint, 'trigger functions are not callable by users');

UPDATE teams SET is_public = true WHERE id = '00000000-0000-0000-0000-000000000100';
UPDATE playlists SET allow_guest_editing = true WHERE id = '00000000-0000-0000-0000-000000000301';
INSERT INTO api_tokens (user_id, name, token_hash) VALUES
  ('00000000-0000-0000-0000-00000000000a', 'test',
   encode(sha256(convert_to('capo_test_token', 'UTF8')), 'hex'));

SELECT pg_temp.act_as(NULL);
SET LOCAL ROLE anon;
SELECT throws_ok(
  $$SELECT is_team_member('00000000-0000-0000-0000-000000000100', '00000000-0000-0000-0000-00000000000c')$$,
  '42501', NULL, 'anon cannot probe who is in a team');
SELECT is((SELECT count(*) FROM teams), 1::bigint, 'public teams are still readable');
SELECT lives_ok(
  $$SELECT count(*) FROM team_members, team_invitations, song_tags, song_tag_assignments,
    playlist_songs, activity_log$$,
  'signed-out reads return nothing instead of failing');
SELECT ok((SELECT count(*) > 0 FROM export_songs_for_token('capo_test_token', NULL, NULL, NULL, 10)
  WHERE valid AND id IS NOT NULL), 'an API token still exports songs');
SELECT lives_ok(
  $$SELECT reorder_playlist_songs('00000000-0000-0000-0000-000000000301',
    ARRAY['00000000-0000-0000-0000-000000000201']::uuid[])$$,
  'guests can still reorder a list that allows it');
RESET ROLE;

-- Search
SELECT ok((SELECT search_vector @@ to_tsquery('public.capo_search', 'corazon:*') FROM songs
  WHERE id = '00000000-0000-0000-0000-000000000201'), 'search ignores accents');
SELECT ok((SELECT search_vector @@ to_tsquery('public.capo_search', 'you:* & runni:*') FROM songs
  WHERE id = '00000000-0000-0000-0000-000000000201'), 'finds common and unfinished words');

-- The log keeps field names, not lyrics
UPDATE songs SET lyrics = 'new words' WHERE id = '00000000-0000-0000-0000-000000000201';
SELECT is((SELECT metadata -> 'changed_fields' FROM activity_log WHERE action = 'song_updated'
  ORDER BY created_at DESC LIMIT 1), '["lyrics"]'::jsonb, 'no lyrics copy in the log');

-- Removed members cannot come back with an old invitation
INSERT INTO team_invitations (team_id, email, token, role, invited_by, expires_at, accepted_at)
VALUES ('00000000-0000-0000-0000-000000000100', 'vic@example.test', 'tok', 'viewer',
  '00000000-0000-0000-0000-00000000000a', now() + interval '1 day', now());
DELETE FROM team_members WHERE user_id = '00000000-0000-0000-0000-00000000000b';
SELECT is((SELECT count(*) FROM team_invitations WHERE token = 'tok'), 0::bigint,
  'the invitation goes with the member');

-- Account and team deletion
SELECT pg_temp.act_as('a');
SELECT throws_ok($$SELECT delete_user_account('00000000-0000-0000-0000-00000000000a')$$,
  'P0001', 'OWNS_SHARED_TEAM', 'an owner must hand the team over first');
SELECT pg_temp.act_as('c');
SELECT lives_ok($$SELECT delete_user_account('00000000-0000-0000-0000-00000000000c')$$,
  'a member can delete their account');
SELECT is((SELECT count(*) FROM songs WHERE team_id = '00000000-0000-0000-0000-000000000100'),
  1::bigint, 'the band keeps the song');
SELECT is((SELECT count(*) FROM playlists WHERE team_id = '00000000-0000-0000-0000-000000000100'),
  1::bigint, 'and the setlist');
SELECT pg_temp.act_as('a');
SELECT lives_ok($$DELETE FROM teams WHERE id = '00000000-0000-0000-0000-000000000100'$$,
  'a team with songs can be deleted');
SELECT is((SELECT count(*) FROM songs WHERE id = '00000000-0000-0000-0000-000000000201'),
  0::bigint, 'with its songs');
SELECT lives_ok($$SELECT delete_user_account('00000000-0000-0000-0000-00000000000a')$$,
  'and so can an account with personal songs');
SELECT is((SELECT count(*) FROM profiles WHERE id = '00000000-0000-0000-0000-00000000000a'),
  0::bigint, 'leaving nothing behind');

SELECT * FROM finish();
ROLLBACK;
