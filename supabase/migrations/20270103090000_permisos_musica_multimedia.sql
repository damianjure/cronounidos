-- Audit of Música and Multimedia permissions (10/12/2026), findings 3, 4 and 6.
-- Additive: every function keeps its signature, so grants are preserved.
--
-- 3. The «assign» faculty now also brings «read_people» in that team, because
--    staff_meeting_position and can_staff_meeting need both and nothing else gave
--    the second one: the faculty was granted but could not assign.
-- 4. save_advance_repertoire, choose_advance_meeting and retry_advance_repertoire
--    end up sharing the repertoire, so they need the same role as share_repertoire
--    (Responsable de Música or Administración), not any member.
-- 6. public.roles.role_code selects who receives the worship notice: only
--    Administración may set or change it, whoever may edit functions.
--
-- Reversion: re-create the functions from 20261126150000_advance_repertoire.sql and
-- 20261112130000_facultades_individuales.sql;
-- drop trigger roles_guard_role_code on public.roles; drop function private.guard_role_code().

-- ---- 3. «assign» faculty brings read_people in that team ----
create or replace function private.collaborator_team_grants(p_org uuid, p_user uuid)
returns table(team_id uuid, permission public.permission_action)
language sql stable security definer set search_path = '' as $$
  select f.team_id, g.p::public.permission_action
  from public.member_faculties f
  join public.area_roles a on a.org_id = f.org_id and a.user_id = f.user_id and a.team_id = f.team_id and a.level = 'collaborator'
  join public.teams t on t.org_id = f.org_id and t.id = f.team_id
  cross join lateral unnest(case when f.faculty = 'assign' then array['assign', 'read_people'] else array[f.faculty] end) g(p)
  where f.org_id = p_org and f.user_id = p_user and f.faculty in ('assign', 'confirm', 'edit_roles')
    and t.area_key is distinct from 'program'
$$;

do $$
declare r record;
begin
  for r in select distinct org_id, user_id from public.member_faculties where faculty = 'assign' loop
    perform private.sync_org_derived_grants(r.org_id, r.user_id);
  end loop;
end $$;

-- ---- 4. advance repertoire: whoever shares it ----
create or replace function public.save_advance_repertoire(p_org uuid, p_kind text, p_date date, p_type uuid, p_items jsonb, p_playlist text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare it jsonb; seen uuid[] := array[]::uuid[]; sid uuid; k text; clean jsonb := '[]'::jsonb; nid uuid;
begin
  if not private.is_music_lead(p_org) then raise exception 'Forbidden'; end if;
  if p_kind is null or p_kind not in ('date', 'type') or (p_kind = 'date' and (p_date is null or p_type is not null))
    or (p_kind = 'type' and (p_type is null or p_date is not null)
      or (p_kind = 'type' and not exists (select 1 from public.meeting_types where id = p_type and org_id = p_org))) then
    raise exception 'Invalid target';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 60 then raise exception 'Invalid items'; end if;
  if p_playlist is not null and p_playlist !~ '^https://(open[.]spotify[.]com/playlist/[A-Za-z0-9]{22}|www[.]youtube[.]com/playlist[?]list=[-A-Za-z0-9_]{10,64})$' then raise exception 'Invalid playlist'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    begin sid := (it ->> 'songId')::uuid; exception when others then raise exception 'Invalid song'; end;
    k := nullif(btrim(coalesce(it ->> 'key', '')), '');
    if not exists (select 1 from public.songs where id = sid and org_id = p_org and active) then raise exception 'Invalid song'; end if;
    if k is not null and length(k) > 12 then raise exception 'Invalid key'; end if;
    if sid = any(seen) then raise exception 'Duplicate song'; end if;
    seen := seen || sid;
    clean := clean || jsonb_build_array(jsonb_build_object('songId', sid, 'key', k));
  end loop;
  insert into public.advance_repertoires(org_id, kind, target_date, meeting_type_id, playlist_url, items, created_by)
  values (p_org, p_kind, p_date, p_type, p_playlist, clean, auth.uid()) returning id into nid;
  perform private.resolve_advance(nid);
  return nid;
end $$;

create or replace function public.choose_advance_meeting(p_adv uuid, p_meeting uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.advance_repertoires;
begin
  select * into a from public.advance_repertoires where id = p_adv for update;
  if a.id is null or not private.is_music_lead(a.org_id) then raise exception 'Forbidden'; end if;
  if a.status <> 'choose' then raise exception 'Nothing to choose'; end if;
  if not exists (select 1 from private.advance_candidates(a.id) c where c = p_meeting) then raise exception 'Invalid meeting'; end if;
  perform private.link_advance(a.id, p_meeting);
end $$;

create or replace function public.retry_advance_repertoire(p_adv uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.advance_repertoires;
begin
  select * into a from public.advance_repertoires where id = p_adv for update;
  if a.id is null or not private.is_music_lead(a.org_id) then raise exception 'Forbidden'; end if;
  if a.status <> 'partial' or a.meeting_id is null then return; end if;
  perform private.share_advance(a.meeting_id, auth.uid());
  update public.advance_repertoires set status = 'linked', error = null, linked_at = clock_timestamp() where id = a.id;
end $$;

-- ---- 6. role_code only by Administración ----
create function private.guard_role_code() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.can(new.org_id, 'administer')
    and (tg_op = 'INSERT' and new.role_code is not null or tg_op = 'UPDATE' and new.role_code is distinct from old.role_code) then
    raise exception 'Forbidden';
  end if;
  return new;
end $$;
revoke all on function private.guard_role_code() from public, anon, authenticated;
create trigger roles_guard_role_code before insert or update on public.roles
  for each row execute function private.guard_role_code();
