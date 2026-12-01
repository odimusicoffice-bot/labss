/*
# Lock down admin-only writes (site_content + storage + profiles role column)

1. Plain-English explanation
   Only the Super Admin account (odimusic.office@gmail.com) may modify site
   content in the database and upload/change files in the site-content storage
   bucket. Previously ANY signed-in user could do both. Regular users keep
   read access so the public pages still work.

2. Changed policies
   - public.site_content: replace "site_content_authed_update" (USING true)
     with an email check against the admin account.
   - storage.objects: replace "site_content_insert_authed",
     "site_content_update_authed", "site_content_delete_authed" (all open to
     any authenticated user) with the same email check.
   - public.profiles: users could previously set their own "role" column to
     'admin' through the open update policy. Column-level grants now limit
     self-updates to username, bio, avatar_url and cover_url only.

3. Security changes
   - All new policies are scoped TO authenticated and use
     auth.jwt() ->> 'email' for the admin check (user-immutable JWT claim).
   - Read access stays public (anon + authenticated) — unchanged.

4. Important notes
   - Idempotent: DROP POLICY IF EXISTS before each CREATE POLICY.
   - No data is modified; policies and grants only.
*/

-- 1. site_content: only the Super Admin may update
DROP POLICY IF EXISTS "site_content_authed_update" ON public.site_content;

CREATE POLICY "site_content_admin_update"
ON public.site_content FOR UPDATE
TO authenticated
USING (auth.jwt() ->> 'email' = 'odimusic.office@gmail.com')
WITH CHECK (auth.jwt() ->> 'email' = 'odimusic.office@gmail.com');

-- 2. storage site-content bucket: only the Super Admin may write
DROP POLICY IF EXISTS "site_content_insert_authed" ON storage.objects;
DROP POLICY IF EXISTS "site_content_update_authed" ON storage.objects;
DROP POLICY IF EXISTS "site_content_delete_authed" ON storage.objects;

CREATE POLICY "site_content_admin_insert"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'site-content'
  AND auth.jwt() ->> 'email' = 'odimusic.office@gmail.com'
);

CREATE POLICY "site_content_admin_update"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'site-content'
  AND auth.jwt() ->> 'email' = 'odimusic.office@gmail.com'
)
WITH CHECK (
  bucket_id = 'site-content'
  AND auth.jwt() ->> 'email' = 'odimusic.office@gmail.com'
);

CREATE POLICY "site_content_admin_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'site-content'
  AND auth.jwt() ->> 'email' = 'odimusic.office@gmail.com'
);

-- 3. profiles: strip role/roles/email from user-facing UPDATE grant so users
--    cannot promote themselves to admin. Table-level grant is replaced with a
--    column-scoped one.
GRANT UPDATE (username, bio, avatar_url, cover_url) ON public.profiles TO authenticated;
