/*
# Homepage content tables: releases, partners, audition settings + storage buckets

1. Plain-English explanation
   Adds real database-backed management for three homepage/Audition features:
   - "New Release" block: music releases (audio file uploaded from device,
     title, artist) shown on the homepage.
   - "Partners" block: partner cards (logo uploaded from device, name,
     location, and TikTok/Website/Telegram links) shown on the homepage.
     Clicking a partner opens a menu with those links.
   - "AUDITION global" block: editable title, location and attached files.

2. New Tables
   - public.releases
     - id (uuid, primary key)
     - title (text, not null) — release name
     - artist (text, not null) — performer name
     - file_url (text, not null) — public URL of the uploaded audio (mp3/wav)
     - file_name (text) — original file name, for the admin UI
     - created_at (timestamptz)
   - public.partners
     - id (uuid, primary key)
     - name (text, not null) — partner name
     - location (text, not null) — partner location
     - logo_url (text) — public URL of the uploaded logo image
     - tiktok_url, website_url, telegram_url (text) — contact links
     - sort_order (integer) — display order on the homepage
     - created_at (timestamptz)
   - public.audition_settings
     - id (integer, primary key, must be 1) — single row
     - title (text) — global audition title
     - location (text) — global audition location
     - updated_at (timestamptz)

3. New Storage Buckets
   - releases: audio files (audio/mpeg, audio/wav, audio/x-wav), 50 MB limit, public read
   - partners: logo images (jpeg/png/webp), 5 MB limit, public read
   - auditions: audition media (audio + video), 50 MB limit, public read

4. Security
   - RLS enabled on all three tables.
   - Public read (anon + authenticated) so homepage renders without sign-in.
   - Write policies restricted to the Super Admin email
     (auth.jwt() ->> 'email' = 'odimusic.office@gmail.com').
   - Storage: public read on all three buckets; INSERT/UPDATE/DELETE only for
     the Super Admin email.
   - Grants: SELECT for anon + authenticated; INSERT/UPDATE/DELETE for
     authenticated (RLS still limits to the admin).

5. Important notes
   - Idempotent: IF NOT EXISTS for tables/buckets, DROP POLICY IF EXISTS for
     policies. Safe to re-run.
*/

-- ─── Tables ─────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.releases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  artist text NOT NULL,
  file_url text NOT NULL,
  file_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  location text NOT NULL,
  logo_url text,
  tiktok_url text,
  website_url text,
  telegram_url text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audition_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  title text,
  location text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.releases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audition_settings ENABLE ROW LEVEL SECURITY;

-- ─── Grants ─────────────────────────────────────────────

GRANT SELECT ON public.releases TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.releases TO authenticated;

GRANT SELECT ON public.partners TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.partners TO authenticated;

GRANT SELECT ON public.audition_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.audition_settings TO authenticated;

-- ─── RLS Policies ───────────────────────────────────────

-- releases
DROP POLICY IF EXISTS "releases_public_read" ON public.releases;
CREATE POLICY "releases_public_read"
ON public.releases FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "releases_admin_insert" ON public.releases;
CREATE POLICY "releases_admin_insert"
ON public.releases FOR INSERT
TO authenticated
WITH CHECK (auth.jwt() ->> 'email' = 'odimusic.office@gmail.com');

DROP POLICY IF EXISTS "releases_admin_update" ON public.releases;
CREATE POLICY "releases_admin_update"
ON public.releases FOR UPDATE
TO authenticated
USING (auth.jwt() ->> 'email' = 'odimusic.office@gmail.com')
WITH CHECK (auth.jwt() ->> 'email' = 'odimusic.office@gmail.com');

DROP POLICY IF EXISTS "releases_admin_delete" ON public.releases;
CREATE POLICY "releases_admin_delete"
ON public.releases FOR DELETE
TO authenticated
USING (auth.jwt() ->> 'email' = 'odimusic.office@gmail.com');

-- partners
DROP POLICY IF EXISTS "partners_public_read" ON public.partners;
CREATE POLICY "partners_public_read"
ON public.partners FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "partners_admin_insert" ON public.partners;
CREATE POLICY "partners_admin_insert"
ON public.partners FOR INSERT
TO authenticated
WITH CHECK (auth.jwt() ->> 'email' = 'odimusic.office@gmail.com');

DROP POLICY IF EXISTS "partners_admin_update" ON public.partners;
CREATE POLICY "partners_admin_update"
ON public.partners FOR UPDATE
TO authenticated
USING (auth.jwt() ->> 'email' = 'odimusic.office@gmail.com')
WITH CHECK (auth.jwt() ->> 'email' = 'odimusic.office@gmail.com');

DROP POLICY IF EXISTS "partners_admin_delete" ON public.partners;
CREATE POLICY "partners_admin_delete"
ON public.partners FOR DELETE
TO authenticated
USING (auth.jwt() ->> 'email' = 'odimusic.office@gmail.com');

-- audition_settings
DROP POLICY IF EXISTS "audition_settings_public_read" ON public.audition_settings;
CREATE POLICY "audition_settings_public_read"
ON public.audition_settings FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "audition_settings_admin_insert" ON public.audition_settings;
CREATE POLICY "audition_settings_admin_insert"
ON public.audition_settings FOR INSERT
TO authenticated
WITH CHECK (auth.jwt() ->> 'email' = 'odimusic.office@gmail.com');

DROP POLICY IF EXISTS "audition_settings_admin_update" ON public.audition_settings;
CREATE POLICY "audition_settings_admin_update"
ON public.audition_settings FOR UPDATE
TO authenticated
USING (auth.jwt() ->> 'email' = 'odimusic.office@gmail.com')
WITH CHECK (auth.jwt() ->> 'email' = 'odimusic.office@gmail.com');

-- ─── Storage Buckets ────────────────────────────────────

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('releases', 'releases', true, 52428800, ARRAY['audio/mpeg','audio/wav','audio/x-wav','audio/mp4','audio/aac'])
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('partners', 'partners', true, 5242880, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('auditions', 'auditions', true, 52428800, ARRAY['audio/mpeg','audio/wav','audio/x-wav','audio/mp4','audio/aac','video/mp4','video/quicktime','video/webm'])
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ─── Storage Policies ───────────────────────────────────

-- Public read on all three buckets
DROP POLICY IF EXISTS "releases_public_read" ON storage.objects;
CREATE POLICY "releases_public_read"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'releases');

DROP POLICY IF EXISTS "partners_public_read" ON storage.objects;
CREATE POLICY "partners_public_read"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'partners');

DROP POLICY IF EXISTS "auditions_public_read" ON storage.objects;
CREATE POLICY "auditions_public_read"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'auditions');

-- Admin-only writes
DROP POLICY IF EXISTS "releases_admin_insert" ON storage.objects;
CREATE POLICY "releases_admin_insert"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'releases' AND auth.jwt() ->> 'email' = 'odimusic.office@gmail.com');

DROP POLICY IF EXISTS "releases_admin_update" ON storage.objects;
CREATE POLICY "releases_admin_update"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'releases' AND auth.jwt() ->> 'email' = 'odimusic.office@gmail.com')
WITH CHECK (bucket_id = 'releases' AND auth.jwt() ->> 'email' = 'odimusic.office@gmail.com');

DROP POLICY IF EXISTS "releases_admin_delete" ON storage.objects;
CREATE POLICY "releases_admin_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'releases' AND auth.jwt() ->> 'email' = 'odimusic.office@gmail.com');

DROP POLICY IF EXISTS "partners_admin_insert" ON storage.objects;
CREATE POLICY "partners_admin_insert"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'partners' AND auth.jwt() ->> 'email' = 'odimusic.office@gmail.com');

DROP POLICY IF EXISTS "partners_admin_update" ON storage.objects;
CREATE POLICY "partners_admin_update"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'partners' AND auth.jwt() ->> 'email' = 'odimusic.office@gmail.com')
WITH CHECK (bucket_id = 'partners' AND auth.jwt() ->> 'email' = 'odimusic.office@gmail.com');

DROP POLICY IF EXISTS "partners_admin_delete" ON storage.objects;
CREATE POLICY "partners_admin_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'partners' AND auth.jwt() ->> 'email' = 'odimusic.office@gmail.com');

DROP POLICY IF EXISTS "auditions_admin_insert" ON storage.objects;
CREATE POLICY "auditions_admin_insert"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'auditions' AND auth.jwt() ->> 'email' = 'odimusic.office@gmail.com');

DROP POLICY IF EXISTS "auditions_admin_update" ON storage.objects;
CREATE POLICY "auditions_admin_update"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'auditions' AND auth.jwt() ->> 'email' = 'odimusic.office@gmail.com')
WITH CHECK (bucket_id = 'auditions' AND auth.jwt() ->> 'email' = 'odimusic.office@gmail.com');

DROP POLICY IF EXISTS "auditions_admin_delete" ON storage.objects;
CREATE POLICY "auditions_admin_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'auditions' AND auth.jwt() ->> 'email' = 'odimusic.office@gmail.com');
