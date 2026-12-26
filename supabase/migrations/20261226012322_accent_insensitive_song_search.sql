-- Search used English stemming: "you" or "the" found nothing, and "corazon" missed "corazón".
-- Rebuilds the generated search column and its index; song data is untouched.
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;

CREATE TEXT SEARCH CONFIGURATION public.capo_search (COPY = pg_catalog.simple);
ALTER TEXT SEARCH CONFIGURATION public.capo_search
  ALTER MAPPING FOR asciiword, asciihword, hword_asciipart, word, hword, hword_part
  WITH extensions.unaccent, simple;

DROP INDEX IF EXISTS songs_search_vector_idx;
ALTER TABLE public.songs DROP COLUMN search_vector;
ALTER TABLE public.songs ADD COLUMN search_vector tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('public.capo_search'::regconfig, coalesce(title, '')), 'A') ||
    setweight(to_tsvector('public.capo_search'::regconfig, coalesce(artist, '')), 'B') ||
    setweight(to_tsvector('public.capo_search'::regconfig, coalesce(notes, '')), 'C') ||
    setweight(to_tsvector('public.capo_search'::regconfig, coalesce(lyrics, '')), 'D')
  ) STORED;
CREATE INDEX songs_search_vector_idx ON public.songs USING GIN (search_vector);
