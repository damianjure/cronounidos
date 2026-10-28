-- U4 · Indications per area and per block (max 140 chars, with who edited).
-- meeting_blocks.live_note stays the editor's field for the GENERAL indication
-- (the live console keeps reading it): nothing is dropped or reformatted. A
-- trigger mirrors it into block_indications with its author, and a backfill
-- copies the notes that already exist. Per-area indications live only in
-- block_indications, keyed by (meeting, block client_key) so they survive the
-- new revision written on every editor save.
create table public.block_indications (
  org_id uuid not null,
  meeting_id uuid not null,
  block_key uuid not null,
  team_id uuid,
  body text not null check (length(btrim(body)) between 1 and 140),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade,
  foreign key (org_id, team_id) references public.teams(org_id, id)
);
create unique index block_indications_general_idx on public.block_indications(meeting_id, block_key) where team_id is null;
create unique index block_indications_area_idx on public.block_indications(meeting_id, block_key, team_id) where team_id is not null;

create function private.sees_any_area(p_org uuid, p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.is_member(p_org) and (
    private.can(p_org, 'administer') or private.is_production(p_org)
    or exists(select 1 from public.teams t where t.org_id = p_org and t.active and private.can_see_area(p_org, p_meeting, t.id))), false)
$$;

alter table public.block_indications enable row level security;
revoke all on public.block_indications from anon, authenticated;
grant select on public.block_indications to authenticated;
create policy read_rows on public.block_indications for select to authenticated using (
  (team_id is null and private.sees_any_area(org_id, meeting_id))
  or (team_id is not null and private.can_see_area(org_id, meeting_id, team_id)));

-- Mirror of the general indication, with the editor's author.
create function private.mirror_general_indication() returns trigger
language plpgsql security definer set search_path = '' as $$
declare mid uuid;
begin
  select r.meeting_id into mid from public.meeting_revisions r where r.id = new.revision_id;
  if mid is null then return null; end if;
  if new.live_note is null then
    delete from public.block_indications where meeting_id = mid and block_key = new.client_key and team_id is null;
  else
    insert into public.block_indications(org_id, meeting_id, block_key, team_id, body, updated_by)
    values (new.org_id, mid, new.client_key, null, new.live_note, auth.uid())
    on conflict (meeting_id, block_key) where team_id is null do update
      set body = excluded.body, updated_by = excluded.updated_by, updated_at = now()
      where public.block_indications.body is distinct from excluded.body;
  end if;
  return null;
end $$;
create trigger mirror_general_indication after insert or update of live_note on public.meeting_blocks
  for each row execute function private.mirror_general_indication();

-- Existing notes (author unknown). Draft revision wins over the published one.
create function private.backfill_general_indications() returns void
language sql security definer set search_path = '' as $$
  insert into public.block_indications(org_id, meeting_id, block_key, team_id, body, updated_by)
  select distinct on (m.id, b.client_key) m.org_id, m.id, b.client_key, null, b.live_note, null
  from public.meetings m
  join public.meeting_blocks b on b.revision_id = coalesce(m.draft_revision_id, m.published_revision_id)
  where b.live_note is not null
  order by m.id, b.client_key
  on conflict (meeting_id, block_key) where team_id is null do nothing
$$;
select private.backfill_general_indications();

create function private.block_in_meeting(p_meeting uuid, p_block uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(
    select 1 from public.meetings m
    join public.meeting_blocks b on b.revision_id in (m.draft_revision_id, m.published_revision_id)
    where m.id = p_meeting and b.client_key = p_block)
$$;

-- Area indication: the area's Responsable or Admin. Producción writes the
-- general one through the editor (live_note), so team null is refused here.
create function public.save_block_indication(p_meeting uuid, p_block uuid, p_team uuid, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; clean text;
begin
  m := private.open_meeting(p_meeting);
  if p_team is null or p_body is null or length(btrim(p_body)) > 140 then raise exception 'Invalid indication'; end if;
  if not exists(select 1 from public.teams where id = p_team and org_id = m.org_id)
    or not private.can_manage_area(m.org_id, p_team) then raise exception 'Forbidden'; end if;
  if not private.block_in_meeting(m.id, p_block) then raise exception 'Invalid indication'; end if;
  clean := btrim(p_body);
  if clean = '' then
    delete from public.block_indications where meeting_id = m.id and block_key = p_block and team_id = p_team;
  else
    insert into public.block_indications(org_id, meeting_id, block_key, team_id, body, updated_by)
    values (m.org_id, m.id, p_block, p_team, clean, auth.uid())
    on conflict (meeting_id, block_key, team_id) where team_id is not null do update
      set body = excluded.body, updated_by = excluded.updated_by, updated_at = now();
  end if;
end $$;

create function public.list_block_indications(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('blockKey', i.block_key, 'teamId', i.team_id, 'body', i.body,
      'updatedByName', p.display_name, 'updatedAt', i.updated_at) order by i.block_key, i.team_id nulls first)
    from public.block_indications i
    left join public.profiles p on p.user_id = i.updated_by
    where i.meeting_id = m.id and private.block_in_meeting(m.id, i.block_key)
      and ((i.team_id is null and private.sees_any_area(m.org_id, m.id))
        or (i.team_id is not null and private.can_see_area(m.org_id, m.id, i.team_id)))), '[]'::jsonb);
end $$;

-- «Copiarlas» / «Empezar vacías»: replaces the T2 version with the indication half.
create or replace function public.copy_template_area_prep(p_meeting uuid, p_template uuid, p_copy_indications boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; defn jsonb; blk jsonb; idx integer := 0; target uuid; entry record;
begin
  m := private.open_meeting(p_meeting);
  if not private.can(m.org_id, 'plan') then raise exception 'Forbidden'; end if;
  select definition_json into defn from public.meeting_templates where id = p_template and org_id = m.org_id;
  if defn is null then raise exception 'Invalid template'; end if;
  if m.version <> 1 or exists(select 1 from public.area_tasks where meeting_id = m.id) then raise exception 'Already prepared'; end if;
  insert into public.area_tasks(org_id, meeting_id, team_id, title, note, required, created_by)
  select m.org_id, m.id, x.team_id, x.title, x.note, x.required, auth.uid()
  from public.template_area_tasks x
  join public.teams t on t.id = x.team_id and t.org_id = m.org_id and t.active
  where x.template_id = p_template and x.org_id = m.org_id;
  if p_copy_indications is null then raise exception 'Invalid template'; end if;
  if not p_copy_indications then
    -- The trigger removes the mirrored general rows as the notes are cleared.
    update public.meeting_blocks set live_note = null where revision_id = m.draft_revision_id and live_note is not null;
  elsif jsonb_typeof(defn->'blocks') = 'array' then
    for blk in select value from jsonb_array_elements(defn->'blocks') loop
      select b.client_key into target from public.meeting_blocks b where b.revision_id = m.draft_revision_id and b.sort_order = idx;
      if target is not null and jsonb_typeof(blk->'areaIndications') = 'object' then
        for entry in select key, value #>> '{}' as body from jsonb_each(blk->'areaIndications') loop
          if entry.body is not null and length(btrim(entry.body)) between 1 and 140
            and exists(select 1 from public.teams t where t.id::text = entry.key and t.org_id = m.org_id and t.active) then
            insert into public.block_indications(org_id, meeting_id, block_key, team_id, body, updated_by)
            values (m.org_id, m.id, target, entry.key::uuid, btrim(entry.body), auth.uid())
            on conflict (meeting_id, block_key, team_id) where team_id is not null do nothing;
          end if;
        end loop;
      end if;
      idx := idx + 1;
    end loop;
  end if;
end $$;

revoke all on function private.sees_any_area(uuid, uuid), private.mirror_general_indication(),
  private.backfill_general_indications(), private.block_in_meeting(uuid, uuid) from public, anon, authenticated;
grant execute on function private.sees_any_area(uuid, uuid) to authenticated;
revoke all on function public.save_block_indication(uuid, uuid, uuid, text), public.list_block_indications(uuid),
  public.copy_template_area_prep(uuid, uuid, boolean) from public, anon;
grant execute on function public.save_block_indication(uuid, uuid, uuid, text), public.list_block_indications(uuid),
  public.copy_template_area_prep(uuid, uuid, boolean) to authenticated;
