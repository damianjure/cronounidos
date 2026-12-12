# Migración sin usar: shared_avatars_lookup

Archivada el 12/12/2026. **Nunca se aplicó ni se usa**; no copiarla a `supabase/migrations/` sin revisarla y renumerarla.

```sql
-- Shared profile photos by person, for screens that show a name next to a face.
-- Additive: one read function, no table or policy changes. It returns the storage
-- path only when the person allowed it (profiles.photo_shared) and has a photo, and
-- only to an approved member of that organization, the same audience that
-- private.avatar_readable already lets read the object itself.
create or replace function public.get_shared_avatars(p_org uuid, p_person_ids uuid[])
returns table (person_id uuid, avatar_path text)
language sql stable security definer set search_path = '' as $$
  select pr.person_id, pr.avatar_path
  from public.profiles pr
  where p_person_ids is not null
    and cardinality(p_person_ids) <= 500
    and auth.uid() is not null
    and private.is_member(p_org)
    and pr.org_id = p_org
    and pr.person_id = any (p_person_ids)
    and pr.photo_shared
    and pr.avatar_path is not null
    and exists (select 1 from public.memberships om
      where om.user_id = pr.user_id and om.org_id = pr.org_id and om.status = 'approved')
$$;
revoke all on function public.get_shared_avatars(uuid, uuid[]) from public, anon;
grant execute on function public.get_shared_avatars(uuid, uuid[]) to authenticated;

```
