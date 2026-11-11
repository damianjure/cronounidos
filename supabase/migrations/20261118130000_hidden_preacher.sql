-- V2 stage 9 · hidden preacher. ONE place stores who preaches: message_preachers
-- (deny-all; read only through message_preachers(org)). It takes over, without
-- loss, messages.preacher_person_id, which is dropped. The hidden flag lives
-- with it. Names of people added to a block as responsable/participant/guest are
-- generic lists and are not «the preacher».
create table public.message_preachers (
  message_id uuid primary key references public.messages(id) on delete cascade,
  org_id uuid not null,
  person_id uuid,
  hidden boolean not null default false,
  updated_at timestamptz not null default now(),
  foreign key (org_id, person_id) references public.people(org_id, id)
);
alter table public.message_preachers enable row level security;
revoke all on public.message_preachers from public, anon, authenticated;

insert into public.message_preachers(message_id, org_id, person_id)
select id, org_id, preacher_person_id from public.messages where preacher_person_id is not null;
alter table public.messages drop column preacher_person_id;

-- Administración, Responsable de Programa, Pastor and Responsable de Multimedia.
-- Any one of the caller's accesses is enough.
create function private.can_see_preacher(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and private.is_member(p_org) and (
    private.can(p_org, 'administer')
    or private.is_pastor(p_org, auth.uid())
    or exists(select 1 from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
              where a.org_id = p_org and a.user_id = auth.uid() and a.level = 'responsible' and t.active
                and t.area_key in ('program', 'multimedia')))
$$;
-- Who may change the hidden flag: Administración and Responsable de Programa.
create function private.can_hide_preacher(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and private.is_member(p_org) and (
    private.can(p_org, 'administer')
    or exists(select 1 from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
              where a.org_id = p_org and a.user_id = auth.uid() and a.level = 'responsible' and t.active and t.area_key = 'program'))
$$;
-- The read policy of messages (20261014035003), restated for a definer function.
create function private.message_readable(p_message uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.messages m where m.id = p_message and (
    private.can(m.org_id, 'read_content')
    or exists(select 1 from public.block_messages bm where bm.message_id = m.id and private.block_can(bm.block_id, 'read_content'))))
$$;

-- [{messageId, hidden, personId, name}] for the messages the caller may see.
-- Hidden and not authorized: no personId, no name (the page prints «Predicador»).
create function public.message_preachers(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare see boolean;
begin
  if auth.uid() is null or not private.is_member(p_org) then raise exception 'Forbidden'; end if;
  see := private.can_see_preacher(p_org);
  return coalesce((select jsonb_agg(jsonb_build_object(
      'messageId', p.message_id, 'hidden', p.hidden,
      'personId', case when see or not p.hidden then p.person_id end,
      'name', case when see or not p.hidden then
        (select btrim(pe.first_name || ' ' || coalesce(pe.last_name, '')) from public.people pe where pe.id = p.person_id and pe.org_id = p.org_id) end))
    from public.message_preachers p
    where p.org_id = p_org and (see or private.message_readable(p.message_id))), '[]'::jsonb);
end $$;

-- p_person null leaves the preacher unchanged (p_clear removes it); p_hidden
-- null leaves the flag unchanged. The preacher needs `plan`; the flag needs
-- Administración or Responsable de Programa.
create function public.set_message_preacher(p_message uuid, p_person uuid, p_hidden boolean, p_clear boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.messages; cur public.message_preachers;
begin
  select * into m from public.messages where id = p_message;
  if m.id is null or auth.uid() is null or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;
  if (p_person is not null or p_clear) and not private.can(m.org_id, 'plan') then raise exception 'Forbidden'; end if;
  if p_hidden is not null and not private.can_hide_preacher(m.org_id) then raise exception 'Forbidden'; end if;
  select * into cur from public.message_preachers where message_id = m.id for update;
  insert into public.message_preachers(message_id, org_id, person_id, hidden)
  values (m.id, m.org_id, case when p_clear then null else p_person end, coalesce(p_hidden, false))
  on conflict (message_id) do update set
    person_id = case when p_clear then null when p_person is not null then p_person else public.message_preachers.person_id end,
    hidden = coalesce(p_hidden, public.message_preachers.hidden), updated_at = now();
  delete from public.message_preachers where message_id = m.id and person_id is null and not hidden;
end $$;

revoke all on function private.can_see_preacher(uuid), private.can_hide_preacher(uuid), private.message_readable(uuid) from public, anon, authenticated;
revoke all on function public.message_preachers(uuid), public.set_message_preacher(uuid, uuid, boolean, boolean) from public, anon;
grant execute on function public.message_preachers(uuid), public.set_message_preacher(uuid, uuid, boolean, boolean) to authenticated;
