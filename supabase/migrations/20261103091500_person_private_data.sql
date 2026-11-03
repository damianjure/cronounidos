-- Slice 8 · S10. Birthday and internal note of a person, in their own tables.
-- Audience (read AND write): Admin, the Responsable de Programa and the
-- Responsable of a team the person belongs to. A person without team is seen
-- only by Admin and the Responsable de Programa. Colabora, Solo ve, plain
-- members, Consulta and anon never read them, whatever switches are on.
-- RLS filters rows, not columns, so these cannot live in person_contacts.
-- person_contacts reads move to the same audience: the old policy let a Colabora
-- with the area switches `assign` and `read_people` read contacts (S4 says
-- contacts are "solo Responsable"). Contact writes (manage_contacts) are unchanged.

create or replace function private.can_read_person_private(p_org uuid, p_person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and coalesce(
    private.can(p_org, 'administer')
    or private.is_program_responsible(p_org)
    or exists(
      select 1 from public.team_memberships tm
      join public.teams t on t.org_id = tm.org_id and t.id = tm.team_id and t.active
      join public.area_roles a on a.org_id = tm.org_id and a.team_id = tm.team_id
      where tm.org_id = p_org and tm.person_id = p_person
        and a.user_id = auth.uid() and a.level = 'responsible'
        and private.is_member(p_org)
    ), false)
$$;
revoke all on function private.can_read_person_private(uuid, uuid) from public, anon;
grant execute on function private.can_read_person_private(uuid, uuid) to authenticated;

create table if not exists public.person_birthdays (
  org_id uuid not null,
  person_id uuid not null,
  day smallint not null check (day between 1 and 31),
  month smallint not null check (month between 1 and 12),
  year smallint check (year between 1900 and 2100),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (org_id, person_id),
  foreign key (org_id, person_id) references public.people(org_id, id) on delete cascade,
  check (day <= case month when 2 then 29 when 4 then 30 when 6 then 30 when 9 then 30 when 11 then 30 else 31 end),
  check (year is null or month <> 2 or day < 29 or (year % 4 = 0 and (year % 100 <> 0 or year % 400 = 0)))
);
create table if not exists public.person_notes (
  org_id uuid not null,
  person_id uuid not null,
  note varchar(280) not null check (note = btrim(note) and length(note) between 1 and 280),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (org_id, person_id),
  foreign key (org_id, person_id) references public.people(org_id, id) on delete cascade
);
alter table public.person_birthdays enable row level security;
alter table public.person_notes enable row level security;
revoke all on public.person_birthdays, public.person_notes from public, anon, authenticated;
grant select on public.person_birthdays, public.person_notes to authenticated;
drop policy if exists birthday_read on public.person_birthdays;
create policy birthday_read on public.person_birthdays for select to authenticated
  using (private.can_read_person_private(org_id, person_id));
drop policy if exists note_read on public.person_notes;
create policy note_read on public.person_notes for select to authenticated
  using (private.can_read_person_private(org_id, person_id));
-- No insert/update/delete policy: writes go through the functions below.

create or replace function private.save_person_birthday(p_org uuid, p_person uuid, p_day integer, p_month integer, p_year integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_read_person_private(p_org, p_person) then raise exception 'Forbidden'; end if;
  if p_day is null and p_month is null and p_year is null then
    delete from public.person_birthdays where org_id = p_org and person_id = p_person;
    return;
  end if;
  begin
    insert into public.person_birthdays(org_id, person_id, day, month, year, updated_by)
    values(p_org, p_person, p_day, p_month, p_year, auth.uid())
    on conflict (org_id, person_id) do update
      set day = excluded.day, month = excluded.month, year = excluded.year, updated_by = excluded.updated_by, updated_at = now();
  exception when check_violation or not_null_violation or numeric_value_out_of_range then
    raise exception 'Invalid birthday';
  end;
end $$;
revoke all on function private.save_person_birthday(uuid, uuid, integer, integer, integer) from public, anon;
grant execute on function private.save_person_birthday(uuid, uuid, integer, integer, integer) to authenticated;

create or replace function private.save_person_note(p_org uuid, p_person uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare trimmed text := btrim(coalesce(p_note, ''));
begin
  if not private.can_read_person_private(p_org, p_person) then raise exception 'Forbidden'; end if;
  if trimmed = '' then
    delete from public.person_notes where org_id = p_org and person_id = p_person;
    return;
  end if;
  if length(trimmed) > 280 then raise exception 'Invalid note'; end if;
  insert into public.person_notes(org_id, person_id, note, updated_by)
  values(p_org, p_person, trimmed, auth.uid())
  on conflict (org_id, person_id) do update set note = excluded.note, updated_by = excluded.updated_by, updated_at = now();
end $$;
revoke all on function private.save_person_note(uuid, uuid, text) from public, anon;
grant execute on function private.save_person_note(uuid, uuid, text) to authenticated;

create or replace function public.set_person_birthday(p_org uuid, p_person uuid, p_day integer, p_month integer, p_year integer default null) returns void
language sql security invoker set search_path = '' as $$
  select private.save_person_birthday(p_org, p_person, p_day, p_month, p_year)
$$;
revoke all on function public.set_person_birthday(uuid, uuid, integer, integer, integer) from public, anon;
grant execute on function public.set_person_birthday(uuid, uuid, integer, integer, integer) to authenticated;

create or replace function public.set_person_note(p_org uuid, p_person uuid, p_note text) returns void
language sql security invoker set search_path = '' as $$
  select private.save_person_note(p_org, p_person, p_note)
$$;
revoke all on function public.set_person_note(uuid, uuid, text) from public, anon;
grant execute on function public.set_person_note(uuid, uuid, text) to authenticated;

-- Contacts: same audience as birthday and note. Writes keep manage_contacts.
drop policy if exists contact_read on public.person_contacts;
create policy contact_read on public.person_contacts for select to authenticated
  using (private.can_read_person_private(org_id, person_id));

-- create_directory_person: optional birthday {day,month,year?} and note. Saved
-- after the teams so a Responsable who adds the person to their own team may
-- set them; an actor who could not see the new person gets 'Forbidden private data'.
do $$
declare definition text; anchor text := E' if access_data is not null then\n   if jsonb_typeof(access_data)<>''object'' then raise exception ''Invalid access'';end if;';
begin
  definition = pg_catalog.pg_get_functiondef('public.create_directory_person(uuid,uuid,jsonb)'::regprocedure);
  if position('save_person_birthday' in definition) = 0 then
    if position(anchor in definition) = 0 then raise exception 'Expected access block not found in create_directory_person'; end if;
    execute replace(definition, anchor, E' if (p_data ? ''birthday'' and jsonb_typeof(p_data->''birthday'')<>''null'') or nullif(btrim(coalesce(p_data->>''note'','''')),'''') is not null then\n   if not private.can_read_person_private(p_org,person) then raise exception ''Forbidden private data'';end if;\n   if p_data ? ''birthday'' and jsonb_typeof(p_data->''birthday'')=''object'' then\n     begin\n       perform private.save_person_birthday(p_org,person,(p_data#>>''{birthday,day}'')::integer,(p_data#>>''{birthday,month}'')::integer,nullif(p_data#>>''{birthday,year}'','''')::integer);\n     exception when invalid_text_representation then raise exception ''Invalid birthday'';end;\n   elsif p_data ? ''birthday'' and jsonb_typeof(p_data->''birthday'')<>''null'' then raise exception ''Invalid birthday'';\n   end if;\n   if p_data ? ''note'' and jsonb_typeof(p_data->''note'') not in (''string'',''null'') then raise exception ''Invalid note'';end if;\n   perform private.save_person_note(p_org,person,p_data->>''note'');\n end if;\n' || anchor);
  end if;
end $$;
