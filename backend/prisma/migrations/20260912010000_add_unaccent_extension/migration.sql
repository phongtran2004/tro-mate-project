-- Enable unaccent extension for Vietnamese diacritics-insensitive search
CREATE EXTENSION IF NOT EXISTS unaccent;

-- Create an immutable wrapper so it can be used in indexes
CREATE OR REPLACE FUNCTION immutable_unaccent(text)
RETURNS text AS $$
  SELECT public.unaccent('public.unaccent', $1)
$$ LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT;
