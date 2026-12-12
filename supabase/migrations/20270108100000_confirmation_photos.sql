-- Profile photo shared with the team, only if the person allows it.
-- Until now the photo (private «avatars» bucket) was readable only by the account
-- itself and by administrators. A person can now tick «Que mis compañeros vean mi
-- foto» (profiles.photo_shared, off for everyone who already has a photo); when it
-- is on, every account that belongs to the same organization can see it, and the
-- meeting confirmations (get_meeting_confirmations) return its path next to the
-- person's name. Nobody gains write access and anon still reads nothing.

alter table public.profiles add column photo_shared boolean not null default false;

-- The single way a person writes their own data: now also the consent. NULL keeps
-- the current choice (callers that do not know about it do not change it).
drop function public.complete_my_profile(text, text, text, date, text, boolean);
create function public.complete_my_profile(
  p_first text, p_last text, p_phone text default null, p_birth date default null,
  p_avatar_path text default null, p_clear_avatar boolean default false,
  p_photo_shared boolean default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  f text := btrim(coalesce(p_first, ''));
  l text := btrim(coalesce(p_last, ''));
  ph text := nullif(btrim(coalesce(p_phone, '')), '');
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if char_length(f) not between 1 and 60 or char_length(l) not between 1 and 60 then raise exception 'Invalid name'; end if;
  if ph is not null and not (length(ph) between 7 and 30 and ph ~ '^\+?[0-9 ().-]+$' and length(regexp_replace(ph, '[^0-9]', '', 'g')) between 7 and 15) then
    raise exception 'Invalid phone';
  end if;
  if p_birth is not null and (p_birth < date '1900-01-01' or p_birth > current_date) then raise exception 'Invalid birth date'; end if;
  if p_avatar_path is not null and p_avatar_path !~ ('^' || auth.uid()::text || '/avatar\.(jpg|png|webp)$') then raise exception 'Invalid avatar path'; end if;
  update public.profiles
     set first_name = f, last_name = l, phone = ph, birth_date = p_birth,
         avatar_path = case when p_clear_avatar then null else coalesce(p_avatar_path, avatar_path) end,
         -- Consent only means something with a photo: no photo, never shared.
         photo_shared = case
           when (case when p_clear_avatar then null else coalesce(p_avatar_path, avatar_path) end) is null then false
           else coalesce(p_photo_shared, photo_shared) end,
         display_name = left(f || ' ' || l, 100),
         profile_completed_at = coalesce(profile_completed_at, now())
   where user_id = auth.uid();
  if not found then raise exception 'Profile unavailable'; end if;
end $$;
revoke all on function public.complete_my_profile(text, text, text, date, text, boolean, boolean) from public, anon;
grant execute on function public.complete_my_profile(text, text, text, date, text, boolean, boolean) to authenticated;

-- Who may read an avatar object: its owner, an administrator, or (when the owner
-- allowed it) any member of an organization the owner belongs to.
create or replace function private.avatar_readable(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then split_part(p_name, '/', 1)::uuid = auth.uid()
        or private.shared_profile(split_part(p_name, '/', 1)::uuid)
        or (auth.uid() is not null and exists (
          select 1 from public.profiles pr
          where pr.user_id = split_part(p_name, '/', 1)::uuid
            and pr.photo_shared
            and private.is_member(pr.org_id)
            and exists (select 1 from public.memberships om
              where om.user_id = pr.user_id and om.org_id = pr.org_id and om.status = 'approved')))
    else false end
$$;
revoke all on function private.avatar_readable(text) from public, anon;
grant execute on function private.avatar_readable(text) to authenticated;

-- get_meeting_confirmations also returns `avatarPath`, only for a person who
-- shared the photo and only when the caller may already see that person's name
-- (the condition that unmasks `personName`). Redefined from the CURRENT text,
-- like the note migrations: every replacement must apply or this fails, so the
-- note fields are never lost.
do $do$
declare fid oid; def text; patched text;
begin
  select p.oid into fid from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'get_meeting_confirmations';
  if fid is null then raise exception 'get_meeting_confirmations: function not found'; end if;
  def := pg_catalog.pg_get_functiondef(fid);
  -- Already patched (a reapplied migration): nothing to do.
  if position($q$'avatarPath'$q$ in def) > 0 then return; end if;
  patched := replace(def,
    $a$'teamName',t.name,'roleName',r.name,$a$,
    $a$'avatarPath',case when private.my_person(a.org_id,a.person_id) or private.can(a.org_id,'read_people',coalesce(p.team_id,a.team_id,b.team_id))
      then (select pr.avatar_path from public.profiles pr where pr.person_id=a.person_id and pr.org_id=a.org_id and pr.avatar_path is not null and pr.photo_shared limit 1) end,
    'teamName',t.name,'roleName',r.name,$a$);
  if patched = def then raise exception 'get_meeting_confirmations: anchor not found'; end if;
  execute patched;
end
$do$;
