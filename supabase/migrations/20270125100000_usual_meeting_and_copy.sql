-- Armar la reunión, tanda 4 (design approved 12/12/2026).
-- * A usual meeting also keeps title, type, template and teams (all optional).
-- * A copy keeps the participating teams and the usual meeting.
-- * A weekly series accepts teams and a usual meeting.
-- Additive: no existing function changes its signature.

alter table public.meeting_bases
  add column title text check (title is null or length(btrim(title)) between 1 and 200),
  add column meeting_type_id uuid,
  add column template_id uuid,
  add foreign key (org_id, meeting_type_id) references public.meeting_types(org_id, id)
    on delete set null (meeting_type_id),
  add foreign key (org_id, template_id) references public.meeting_templates(org_id, id)
    on delete set null (template_id);

create table public.meeting_base_teams (
  org_id uuid not null,
  base_id uuid not null,
  team_id uuid not null,
  primary key (base_id, team_id),
  foreign key (org_id, base_id) references public.meeting_bases(org_id, id) on delete cascade,
  foreign key (org_id, team_id) references public.teams(org_id, id)
);
create index meeting_base_teams_team on public.meeting_base_teams(org_id, team_id);
alter table public.meeting_base_teams enable row level security;
revoke all on public.meeting_base_teams from public, anon, authenticated;
grant select on public.meeting_base_teams to authenticated;
-- Same audience as the usual meeting: the subquery runs under its read policy.
create policy read_rows on public.meeting_base_teams for select to authenticated
  using (exists (select 1 from public.meeting_bases b
    where b.id = meeting_base_teams.base_id and b.org_id = meeting_base_teams.org_id));

-- Every team must be an active team of the organization.
create function private.active_teams(p_org uuid, p_teams uuid[])
returns uuid[] language plpgsql stable security definer set search_path = '' as $$
declare wanted uuid[];
begin
  if p_teams is null or cardinality(p_teams) > 200 or exists (select 1 from unnest(p_teams) t where t is null) then
    raise exception 'Invalid team';
  end if;
  select coalesce(array_agg(distinct t), '{}') into wanted from unnest(p_teams) t;
  if (select count(*) from public.teams x where x.id = any(wanted) and x.org_id = p_org and x.active)
     <> cardinality(wanted) then
    raise exception 'Invalid team';
  end if;
  return wanted;
end $$;

-- save_meeting_base decides who may write; a refusal of the defaults rolls
-- back the whole save.
create function public.save_usual_meeting(
  p_org uuid, p_id uuid, p_team uuid, p_name text, p_weekdays smallint[], p_start time,
  p_title text default null, p_type uuid default null, p_template uuid default null,
  p_teams uuid[] default '{}'
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  saved uuid;
  wanted uuid[];
  new_title text := nullif(btrim(coalesce(p_title, '')), '');
begin
  saved := public.save_meeting_base(p_org, p_id, p_team, p_name, p_weekdays, p_start);
  begin
    wanted := private.active_teams(p_org, p_teams);
  exception when raise_exception then
    raise exception 'Invalid base';
  end;
  if length(new_title) > 200
    or (p_type is not null and not exists (
      select 1 from public.meeting_types t where t.id = p_type and t.org_id = p_org))
    or (p_template is not null and not exists (
      select 1 from public.meeting_templates t where t.id = p_template and t.org_id = p_org)) then
    raise exception 'Invalid base';
  end if;
  update public.meeting_bases
     set title = new_title, meeting_type_id = p_type, template_id = p_template
   where id = saved;
  delete from public.meeting_base_teams where base_id = saved and team_id <> all (wanted);
  insert into public.meeting_base_teams(org_id, base_id, team_id)
    select p_org, saved, t from unnest(wanted) t on conflict do nothing;
  return saved;
end $$;

-- A copy keeps the active participating teams and the usual meeting. Answers
-- asked from that usual meeting for the new day go to its first meeting only,
-- like create_meeting_from_base.
create function private.copy_meeting_origin(p_source uuid, p_target uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  base uuid;
  day date;
begin
  insert into public.meeting_teams(org_id, meeting_id, team_id)
    select x.org_id, p_target, x.team_id from public.meeting_teams x
    join public.teams t on t.id = x.team_id and t.org_id = x.org_id and t.active
    where x.meeting_id = p_source
    on conflict do nothing;
  -- An archived usual meeting is not linked again.
  select m.base_id into base from public.meetings m
    join public.meeting_bases b on b.id = m.base_id and b.archived_at is null
    where m.id = p_source;
  if base is null then return; end if;
  select date into day from public.meetings where id = p_target;
  perform pg_advisory_xact_lock(hashtextextended(base::text || day::text, 0));
  update public.meetings set base_id = base where id = p_target;
  if not exists (select 1 from public.meetings m
      where m.base_id = base and m.date = day and m.id <> p_target and m.status <> 'cancelled') then
    update private.availability_requests set meeting_id = p_target
     where base_id = base and date = day and meeting_id is null;
  end if;
end $$;

-- Effective definition of duplicate_editor_meeting: 20261014042412 patched up to
-- 20270122110000.
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.duplicate_editor_meeting(uuid,jsonb,jsonb)'::regprocedure);
  n := replace(d, 'update public.meetings set draft_revision_id=revision where id=target;',
    'update public.meetings set draft_revision_id=revision where id=target;
 perform private.copy_meeting_origin(m.id,target);');
  if n = d then raise exception 'duplicate_editor_meeting origin patch did not apply'; end if;
  execute n;
end $$;

create function public.create_usual_meeting_series(
  p_org uuid, p_metadata jsonb, p_template uuid, p_dates date[],
  p_copy_indications boolean default true, p_base uuid default null, p_teams uuid[] default '{}'
) returns uuid[] language plpgsql security definer set search_path = '' as $$
declare
  b public.meeting_bases;
  wanted uuid[];
  created uuid[];
  mid uuid;
  day date;
begin
  if auth.uid() is null or not private.editor_allowed(p_org) then raise exception 'Forbidden'; end if;
  wanted := private.active_teams(p_org, p_teams);
  if p_base is not null then
    select * into b from public.meeting_bases where id = p_base and org_id = p_org;
    if b.id is null or b.archived_at is not null then raise exception 'Invalid base'; end if;
    if not private.can_see_base(b.org_id, b.team_id) then raise exception 'Forbidden'; end if;
  end if;
  created := public.create_meeting_series(p_org, p_metadata, p_template, p_dates, p_copy_indications);
  foreach mid in array created loop
    insert into public.meeting_teams(org_id, meeting_id, team_id)
      select p_org, mid, t from unnest(wanted) t on conflict do nothing;
    if p_base is not null then
      select date into day from public.meetings where id = mid;
      perform pg_advisory_xact_lock(hashtextextended(p_base::text || day::text, 0));
      update public.meetings set base_id = p_base where id = mid;
      if not exists (select 1 from public.meetings m
          where m.base_id = p_base and m.date = day and m.id <> mid and m.status <> 'cancelled') then
        update private.availability_requests set meeting_id = mid
         where base_id = p_base and date = day and meeting_id is null;
      end if;
    end if;
  end loop;
  return created;
end $$;

revoke all on function private.active_teams(uuid, uuid[]), private.copy_meeting_origin(uuid, uuid)
  from public, anon, authenticated;
revoke all on function
  public.save_usual_meeting(uuid, uuid, uuid, text, smallint[], time, text, uuid, uuid, uuid[]),
  public.create_usual_meeting_series(uuid, jsonb, uuid, date[], boolean, uuid, uuid[])
  from public, anon, authenticated;
grant execute on function
  public.save_usual_meeting(uuid, uuid, uuid, text, smallint[], time, text, uuid, uuid, uuid[]),
  public.create_usual_meeting_series(uuid, jsonb, uuid, date[], boolean, uuid, uuid[])
  to authenticated;
