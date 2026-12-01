# Project memory

## Product intent & audience

- Music-industry web platform (ODI Music Labs) with a public-facing homepage and a private admin panel.
- Single-admin model: one super-admin (`odimusic.office@gmail.com`) manages homepage content, images, and user data.
- Project language for user communication: Russian.

## Brand personality & voice

- Admin-facing tone is concise and task-oriented (Russian).
- Public-facing content is editable via admin (texts + images on homepage).

## Visual design & UX direction

- Built with **Vite + React**.
- Admin panel gated by email check (not role-based).
- Homepage content (text, images) is dynamically editable by admin.
- Profile editing UI exists but is currently a stub — not yet wired to the database.

## Decisions, constraints & rationale

- **Backend: Supabase** (Auth, Postgres RLS policies, Storage buckets).
- **Access control:** Admin panel access is checked by admin email only (`odimusic.office@gmail.com`); the previous "role admin OR email" bypass was removed so a manually-set role no longer grants admin access.
- **RLS tightening applied (migration):**
  - Homepage content update restricted to admin account only (was open to any authenticated user).
  - Storage bucket for homepage images restricted to admin only (upload/delete).
  - Profile updates column-scoped: users can only update name, bio, photo, and bonuses — cannot self-assign admin role.
- **Column-level vs table-level grants:** Table-level UPDATE grant must be revoked before issuing column-level grants, otherwise the broader grant overrides the restriction.
- **Supabase Auth limitation:** Passwords cannot be set via database SQL; must use Supabase Dashboard → Authentication → Users → Reset Password, or a custom server function.
- Build passes after all changes.

## Open questions & assumptions

- **Remaining planned blocks not yet implemented:** New Release, Partners, AUDITION global — pending user confirmation to continue.
- Profile editing is still a mockup; needs DB integration in a future turn.
- No `.bolt/prompt` authoritative instructions exist yet; all context is inferred from current work.
- Old email `odimusic.labs@gmail.com` is fully deprecated; `odimusic.office@gmail.com` is the active admin account (confirmed in Auth).