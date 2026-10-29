-- U5 · Program participants and reusable groups. A participant is a person plus
-- a function in a block (welcome, prayer, closing); a group (choir, quintet) is
-- created once by Producción, has an optional referent and occupies ONE position
-- whatever its size. Both are confirmable. One-time guests (block_guests) are a
-- different, unconfirmable model and are untouched.
-- Participants hang from (meeting, block client_key), not from a revision block,
-- so confirmations survive re-saving the draft exactly like assignments do.
-- All access goes through SECURITY DEFINER functions; the tables are closed.

-- Producción = special role Producción or Admin (U1) or the administer grant.
create function private.is_production(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_member(p_org) and (
    private.can(p_org, 'administer')
    or exists (select 1 from public.special_roles s
      where s.org_id = p_org and s.user_id = auth.uid() and s.role in ('production', 'admin')))
$$;
revoke all on function private.is_production(uuid) from public, anon;
grant execute on function private.is_production(uuid) to authenticated;

create table public.meeting_groups (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  name text not null check (length(btrim(name)) between 1 and 80),
  referent_person_id uuid,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, referent_person_id) references public.people(org_id, id)
);
create unique index meeting_groups_name on public.meeting_groups(org_id, lower(btrim(name)));
create index meeting_groups_referent on public.meeting_groups(org_id, referent_person_id) where referent_person_id is not null;

create table public.block_participants (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  meeting_id uuid not null,
  block_key uuid not null,
  person_id uuid,
  group_id uuid,
  function text not null default '' check (length(btrim(function)) <= 80),
  status public.confirmation_status not null default 'pending',
  responded_at timestamptz,
  confirmed_by uuid references auth.users(id),
  confirmed_by_kind text check (confirmed_by_kind in ('self', 'referent', 'production')),
  note text check (note is null or length(note) <= 200),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  check ((person_id is null) <> (group_id is null)),
  check (group_id is not null or length(btrim(function)) >= 1),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id),
  foreign key (org_id, person_id) references public.people(org_id, id),
  foreign key (org_id, group_id) references public.meeting_groups(org_id, id)
);
create unique index block_participants_person on public.block_participants(meeting_id, block_key, person_id) where person_id is not null;
create unique index block_participants_group on public.block_participants(meeting_id, block_key, group_id) where group_id is not null;
create index block_participants_meeting on public.block_participants(org_id, meeting_id);
create index block_participants_person_lookup on public.block_participants(org_id, person_id) where person_id is not null;
create index block_participants_confirmer on public.block_participants(confirmed_by) where confirmed_by is not null;
alter table public.meeting_groups enable row level security;
alter table public.block_participants enable row level security;
revoke all on public.meeting_groups, public.block_participants from public, anon, authenticated;

create function public.create_meeting_group(p_org uuid, p_name text, p_referent uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  if not private.is_production(p_org) then raise exception 'Forbidden'; end if;
  if p_referent is not null and not exists(select 1 from public.people where id = p_referent and org_id = p_org) then raise exception 'Invalid referent'; end if;
  insert into public.meeting_groups(org_id, name, referent_person_id, created_by) values(p_org, btrim(p_name), p_referent, auth.uid()) returning id into gid;
  return gid;
end $$;

create function public.list_meeting_groups(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_production(p_org) then raise exception 'Forbidden'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name,
      'referentName', (select concat(p.first_name, ' ', p.last_name) from public.people p where p.id = g.referent_person_id)) order by g.name)
    from public.meeting_groups g where g.org_id = p_org), '[]'::jsonb);
end $$;

create function public.add_block_participant(p_meeting uuid, p_block_key uuid, p_person uuid, p_group uuid, p_function text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; pid uuid;
begin
  select * into m from public.meetings where id = p_meeting;
  if not found or not private.is_production(m.org_id) then raise exception 'Forbidden'; end if;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed'; end if;
  if (p_person is null) = (p_group is null) then raise exception 'Person or group required'; end if;
  if not exists(select 1 from public.meeting_blocks b join public.meeting_revisions r on r.id = b.revision_id
    where r.meeting_id = m.id and b.client_key = p_block_key) then raise exception 'Invalid block'; end if;
  if p_person is not null and not exists(select 1 from public.people where id = p_person and org_id = m.org_id) then raise exception 'Invalid person'; end if;
  if p_group is not null and not exists(select 1 from public.meeting_groups where id = p_group and org_id = m.org_id) then raise exception 'Invalid group'; end if;
  insert into public.block_participants(org_id, meeting_id, block_key, person_id, group_id, function, created_by)
    values(m.org_id, m.id, p_block_key, p_person, p_group, btrim(coalesce(p_function, '')), auth.uid()) returning id into pid;
  return pid;
end $$;

create function public.remove_block_participant(p_participant uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.block_participants;
begin
  select * into r from public.block_participants where id = p_participant for update;
  if not found or not private.is_production(r.org_id) then raise exception 'Forbidden'; end if;
  delete from public.block_participants where id = r.id;
end $$;

-- A person confirms themself; a group is confirmed by its referent; Producción
-- confirms anyone (the only way for people without an account). The kind of
-- confirmer is recorded together with the account.
create function public.confirm_participant(p_participant uuid, p_status public.confirmation_status, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.block_participants; kind text; ref uuid; instant timestamptz = clock_timestamp();
begin
  select * into r from public.block_participants where id = p_participant for update;
  if not found or not private.is_member(r.org_id) then raise exception 'Forbidden'; end if;
  if r.group_id is not null then select referent_person_id into ref from public.meeting_groups where id = r.group_id; end if;
  kind := case
    when r.person_id is not null and private.my_person(r.org_id, r.person_id) then 'self'
    when ref is not null and private.my_person(r.org_id, ref) then 'referent'
    when private.is_production(r.org_id) then 'production' end;
  if kind is null then raise exception 'Forbidden'; end if;
  if p_status = 'pending' and kind <> 'production' then raise exception 'Forbidden'; end if;
  if p_note is not null and length(p_note) > 200 then raise exception 'Note too long'; end if;
  update public.block_participants set status = p_status, responded_at = case when p_status = 'pending' then null else instant end,
    confirmed_by = case when p_status = 'pending' then null else auth.uid() end,
    confirmed_by_kind = case when p_status = 'pending' then null else kind end,
    note = nullif(btrim(coalesce(p_note, '')), '') where id = r.id;
end $$;

create function public.list_meeting_participants(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; result jsonb; broad boolean;
begin
  select * into m from public.meetings where id = p_meeting;
  if not found or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;
  broad := private.is_production(m.org_id) or private.can(m.org_id, 'plan') or private.can(m.org_id, 'read_people');
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'blockKey', x.block_key, 'kind', case when x.group_id is null then 'person' else 'group' end,
    'label', case when x.group_id is null then x.function else g.name end, 'function', x.function,
    'personId', case when broad or mine then x.person_id end,
    'personName', case when x.person_id is not null and (broad or mine) then concat(pe.first_name, ' ', pe.last_name) end,
    'hasAccount', case when x.person_id is not null and broad then exists(select 1 from public.profiles pr where pr.person_id = x.person_id and pr.org_id = x.org_id) end,
    'referentName', case when x.group_id is not null and (broad or referent) then (select concat(rp.first_name, ' ', rp.last_name) from public.people rp where rp.id = g.referent_person_id) end,
    'status', x.status, 'note', x.note,
    'confirmedBy', case x.confirmed_by_kind when 'self' then 'La propia persona' when 'referent' then 'El referente' when 'production' then 'Producción' end,
    'canConfirm', private.is_production(m.org_id) or mine or referent) order by x.created_at, x.id), '[]'::jsonb) into result
  from (select p.*, (p.person_id is not null and private.my_person(p.org_id, p.person_id)) mine,
      (p.group_id is not null and private.my_person(p.org_id, (select referent_person_id from public.meeting_groups where id = p.group_id))) referent
    from public.block_participants p where p.meeting_id = m.id) x
  left join public.people pe on pe.id = x.person_id
  left join public.meeting_groups g on g.id = x.group_id
  where broad or x.mine or x.referent;
  return result;
end $$;

-- One required row per participant or group, with no names: same audience as
-- the coverage matrix (Producción and Admin, U13). A group is a single row however many people.
create function public.participant_coverage(p_org uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (private.is_production(p_org) or private.can(p_org, 'plan')) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_to <= p_from or p_to - p_from > 42 then raise exception 'Invalid calendar range'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('meetingId', m.id, 'participantId', x.id,
      'label', case when x.group_id is null then x.function else g.name end, 'status', x.status) order by m.id, x.created_at, x.id)
    from public.meetings m
    join public.meeting_revisions rev on rev.id = coalesce(m.published_revision_id, m.draft_revision_id)
    join public.block_participants x on x.meeting_id = m.id
    left join public.meeting_groups g on g.id = x.group_id
    where m.org_id = p_org and m.status not in ('finished', 'cancelled')
      and (m.published_revision_id is not null or private.can(p_org, 'plan'))
      and coalesce(rev.local_date, m.date) >= p_from and coalesce(rev.local_date, m.date) < p_to
      and exists(select 1 from public.meeting_blocks b where b.client_key = x.block_key and b.revision_id = rev.id)), '[]'::jsonb);
end $$;

revoke all on function public.list_meeting_groups(uuid), public.create_meeting_group(uuid, text, uuid), public.add_block_participant(uuid, uuid, uuid, uuid, text),
  public.remove_block_participant(uuid), public.confirm_participant(uuid, public.confirmation_status, text),
  public.list_meeting_participants(uuid), public.participant_coverage(uuid, date, date) from public, anon;
grant execute on function public.list_meeting_groups(uuid), public.create_meeting_group(uuid, text, uuid), public.add_block_participant(uuid, uuid, uuid, uuid, text),
  public.remove_block_participant(uuid), public.confirm_participant(uuid, public.confirmation_status, text),
  public.list_meeting_participants(uuid), public.participant_coverage(uuid, date, date) to authenticated;
