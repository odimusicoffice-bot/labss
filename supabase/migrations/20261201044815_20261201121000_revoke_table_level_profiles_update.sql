/*
# Revoke table-level UPDATE on profiles, keep column-scoped grant

1. Plain-English explanation
   The previous migration added a column-scoped UPDATE grant, but the older
   table-level UPDATE grant was still in place and overrode the restriction,
   leaving "role" and "roles" editable by any signed-in user. This migration
   revokes the table-level grant and re-issues only the column-scoped one.

2. Changed objects
   - public.profiles: authenticated users may now update ONLY
     username, bio, avatar_url, cover_url, bonuses.

3. Security changes
   - Role promotion via self-update is no longer possible.

4. Important notes
   - Idempotent: revoking and re-granting is safe to re-run.
*/

REVOKE UPDATE ON public.profiles FROM authenticated;

GRANT UPDATE (username, bio, avatar_url, cover_url, bonuses) ON public.profiles TO authenticated;
