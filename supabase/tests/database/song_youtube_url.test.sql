BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(5);

INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-0000-0000-0000000000aa', 'yt@example.test');
INSERT INTO api_tokens (user_id, name, token_hash) VALUES
  ('00000000-0000-0000-0000-0000000000aa', 't', encode(sha256('capo_yt'::bytea), 'hex'));
INSERT INTO songs (id, user_id, title, youtube_url, created_by) VALUES
  ('00000000-0000-0000-0000-000000000401', '00000000-0000-0000-0000-0000000000aa', 'with',
   'https://youtu.be/dQw4w9WgXcQ', '00000000-0000-0000-0000-0000000000aa');

SELECT is(
  (SELECT youtube_url FROM export_songs_for_token('capo_yt', NULL, NULL, NULL, 10)),
  'https://youtu.be/dQw4w9WgXcQ', 'the export carries the link');

SELECT is(
  (SELECT valid FROM export_songs_for_token('nope', NULL, NULL, NULL, 10)),
  false, 'an unknown token still gets the invalid row');

SELECT throws_ok(
  $$UPDATE songs SET youtube_url = 'https://youtube.com.evil.test/x'
    WHERE id = '00000000-0000-0000-0000-000000000401'$$,
  '23514', NULL, 'another host is refused');

SELECT throws_ok(
  $$UPDATE songs SET youtube_url = '' WHERE id = '00000000-0000-0000-0000-000000000401'$$,
  '23514', NULL, 'no link is NULL, not an empty string');

SELECT lives_ok(
  $$UPDATE songs SET youtube_url = NULL WHERE id = '00000000-0000-0000-0000-000000000401'$$,
  'the link can be removed');

SELECT * FROM finish();
ROLLBACK;
