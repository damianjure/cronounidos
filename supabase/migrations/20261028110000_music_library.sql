-- U15 · One song library for Coro and Música. Additive: the existing songs
-- policies (read_content / plan) are untouched. Música Responsable and Colabora
-- add songs only through add_library_song, which records who added it. Chords
-- and internal notes live in song_private, readable only by Música and Admin.

create function private.normalize_text(p text) returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(translate(lower(coalesce(p, '')), 'áéíóúüñ', 'aeiouun'), '\s+', ' ', 'g'))
$$;
revoke all on function private.normalize_text(text) from public, anon;
grant execute on function private.normalize_text(text) to authenticated;

-- Areas are found by a stable key instead of their display name. Names are
-- matched without accents, capitals or stray spaces; a key is never given
-- twice in one organization (the unique index would reject it).
alter table public.teams add column if not exists area_key text
  check (area_key is null or area_key in ('music','sound','stream','multimedia'));
create function private.area_key_for(p_name text) returns text language sql immutable set search_path = '' as $$
  select case private.normalize_text(p_name) when 'musica' then 'music' when 'sonido' then 'sound'
    when 'stream' then 'stream' when 'multimedia' then 'multimedia' end
$$;
update public.teams t set area_key = k.key
from (select id, private.area_key_for(name) as key,
        row_number() over (partition by org_id, private.area_key_for(name) order by id) as n
      from public.teams where area_key is null) k
where t.id = k.id and k.key is not null and k.n = 1
  and not exists(select 1 from public.teams x where x.org_id = t.org_id and x.area_key = k.key);
-- New teams with a standard name get their key too (no-op when already set or taken).
create function private.default_area_key() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.area_key is null then
    new.area_key := private.area_key_for(new.name);
    if exists(select 1 from public.teams x where x.org_id = new.org_id and x.area_key = new.area_key) then new.area_key := null; end if;
  end if;
  return new;
end $$;
create trigger default_area_key before insert on public.teams for each row execute function private.default_area_key();
create unique index if not exists teams_area_key_idx on public.teams(org_id, area_key) where area_key is not null;

-- Role helpers (same bodies as the area-preparation migration of the Multimedia
-- branch, so both stacks can be merged in any order).
create or replace function private.is_production(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_member(p_org) and exists(
    select 1 from public.special_roles s
    where s.org_id = p_org and s.user_id = auth.uid() and s.role = 'production')
$$;
create or replace function private.area_level(p_org uuid, p_team uuid) returns text
language sql stable security definer set search_path = '' as $$
  select a.level from public.area_roles a
  where private.is_member(p_org) and a.org_id = p_org and a.user_id = auth.uid() and a.team_id = p_team
$$;
create or replace function private.my_person_id(p_org uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select p.person_id from public.profiles p
  where private.is_member(p_org) and p.user_id = auth.uid() and p.org_id = p_org
$$;

create function private.area_team(p_org uuid, p_key text) returns uuid
language sql stable security definer set search_path = '' as $$
  select t.id from public.teams t where t.org_id = p_org and t.area_key = p_key and t.active
$$;
-- Música Responsable or Colabora (Admin always).
create function private.is_music_writer(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.can(p_org, 'administer')
    or private.area_level(p_org, private.area_team(p_org, 'music')) in ('responsible','collaborator'), false)
$$;
-- Música Responsable (Admin always): the only ones who share the repertoire.
create function private.is_music_lead(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.can(p_org, 'administer')
    or private.area_level(p_org, private.area_team(p_org, 'music')) = 'responsible', false)
$$;
revoke all on function private.is_production(uuid), private.area_level(uuid, uuid), private.my_person_id(uuid),
  private.area_team(uuid, text), private.is_music_writer(uuid), private.is_music_lead(uuid) from public, anon;
grant execute on function private.is_production(uuid), private.area_level(uuid, uuid), private.my_person_id(uuid),
  private.area_team(uuid, text), private.is_music_writer(uuid), private.is_music_lead(uuid) to authenticated;

alter table public.songs
  add column area_tag text not null default 'music' check (area_tag in ('choir','music','both')),
  add column added_by uuid references auth.users(id),
  add column lyrics text check (lyrics is null or length(lyrics) <= 20000);

create table public.song_private (
  org_id uuid not null,
  song_id uuid not null,
  chords text check (chords is null or length(chords) <= 20000),
  notes text check (notes is null or length(notes) <= 5000),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  primary key (song_id),
  foreign key (org_id, song_id) references public.songs(org_id, id) on delete cascade
);
alter table public.song_private enable row level security;
revoke all on public.song_private from public, anon, authenticated;
grant select on public.song_private to authenticated;
create policy read_rows on public.song_private for select to authenticated using (private.is_music_writer(org_id) or private.is_music_lead(org_id));


create function private.person_label(p_org uuid, p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select btrim(pe.first_name || ' ' || coalesce(pe.last_name, '')) from public.profiles pr
  join public.people pe on pe.id = pr.person_id and pe.org_id = p_org where pr.user_id = p_user
$$;
revoke all on function private.person_label(uuid, uuid) from public, anon;

create function public.add_library_song(p_org uuid, p_title text, p_artist text, p_tag text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare t text := btrim(coalesce(p_title, '')); a text := nullif(btrim(coalesce(p_artist, '')), ''); found uuid; new_id uuid;
begin
  if not private.is_music_writer(p_org) then raise exception 'Forbidden'; end if;
  if length(t) not between 1 and 200 then raise exception 'Invalid title'; end if;
  if a is not null and length(a) > 200 then raise exception 'Invalid artist'; end if;
  if p_tag is null or p_tag not in ('choir','music','both') then raise exception 'Invalid tag'; end if;
  select s.id into found from public.songs s
   where s.org_id = p_org and s.active
     and private.normalize_text(s.title) = private.normalize_text(t)
     and private.normalize_text(s.artist) = private.normalize_text(a)
   order by s.id limit 1;
  if found is not null then return found; end if;
  insert into public.songs(org_id, title, artist, area_tag, added_by) values (p_org, t, a, p_tag, auth.uid()) returning id into new_id;
  return new_id;
end $$;

create function public.suggest_library_songs(p_org uuid, p_query text)
returns table(id uuid, title text, artist text, area_tag text, added_by uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_music_writer(p_org) then raise exception 'Forbidden'; end if;
  if length(private.normalize_text(left(p_query, 200))) < 2 then return; end if;
  return query select s.id, s.title, s.artist, s.area_tag, s.added_by from public.songs s
   where s.org_id = p_org and s.active
     and strpos(private.normalize_text(s.title || ' ' || coalesce(s.artist, '')), private.normalize_text(left(p_query, 200))) > 0
   order by s.title, s.id limit 8;
end $$;

create function public.save_song_private(p_org uuid, p_song uuid, p_chords text, p_notes text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_music_writer(p_org) then raise exception 'Forbidden'; end if;
  if not exists(select 1 from public.songs where id = p_song and org_id = p_org) then raise exception 'Invalid song'; end if;
  insert into public.song_private(org_id, song_id, chords, notes, updated_by) values (p_org, p_song, p_chords, p_notes, auth.uid())
  on conflict (song_id) do update set chords = excluded.chords, notes = excluded.notes, updated_by = excluded.updated_by, updated_at = now();
end $$;

revoke all on function public.add_library_song(uuid, text, text, text), public.suggest_library_songs(uuid, text), public.save_song_private(uuid, uuid, text, text) from public, anon;
grant execute on function public.add_library_song(uuid, text, text, text), public.suggest_library_songs(uuid, text), public.save_song_private(uuid, uuid, text, text) to authenticated;

-- UI gate: may the caller add songs to the library?
create function public.can_write_music(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_music_writer(p_org)
$$;
revoke all on function public.can_write_music(uuid) from public, anon;
grant execute on function public.can_write_music(uuid) to authenticated;

-- Tag and author for a page of library songs (author shown by name, never by account id).
create function public.library_song_meta(p_org uuid, p_ids uuid[])
returns table(id uuid, area_tag text, added_by_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (private.is_music_writer(p_org) or private.can(p_org, 'read_content')) then raise exception 'Forbidden'; end if;
  if coalesce(array_length(p_ids, 1), 0) > 100 then raise exception 'Too many ids'; end if;
  return query select s.id, s.area_tag, private.person_label(s.org_id, s.added_by) from public.songs s where s.org_id = p_org and s.id = any(p_ids);
end $$;
revoke all on function public.library_song_meta(uuid, uuid[]) from public, anon;
grant execute on function public.library_song_meta(uuid, uuid[]) to authenticated;
