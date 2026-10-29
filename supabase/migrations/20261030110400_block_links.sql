-- U15 · Links (Canva, Drive, files) in a block's area notes. Crono stores the
-- URL and opens it at the provider; it never downloads the file or changes its
-- sharing permissions. Written by Música, Multimedia and Producción/Admin;
-- each area reads its own links, Producción/Admin read all. Blocks are keyed by
-- meeting_blocks.client_key so links survive editor revisions.
create table public.block_links (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  meeting_id uuid not null,
  block_key uuid not null,
  area text not null check (area in ('music','multimedia','production')),
  label text not null check (length(btrim(label)) between 1 and 80),
  url text not null check (length(url) <= 2048 and url ~ '^https://[^/@?#[:space:]]+(/|$)'),
  added_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade
);
create index block_links_meeting_idx on public.block_links(meeting_id, block_key);
alter table public.block_links enable row level security;
revoke all on public.block_links from public, anon, authenticated;

create function private.block_link_area(p_org uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when private.can(p_org, 'administer') or private.is_production(p_org) then 'production'
    when private.is_music_writer(p_org) then 'music'
    when private.is_multimedia_writer(p_org) then 'multimedia' end
$$;

create function public.add_block_link(p_meeting uuid, p_block uuid, p_label text, p_url text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; my_area text; nid uuid; u text := btrim(coalesce(p_url, ''));
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;
  my_area := private.block_link_area(m.org_id);
  if my_area is null then raise exception 'Forbidden'; end if;
  if m.status in ('finished','cancelled') then raise exception 'Closed meeting'; end if;
  if length(btrim(coalesce(p_label, ''))) not between 1 and 80 then raise exception 'Invalid label'; end if;
  if length(u) > 2048 or u !~ '^https://[^/@?#[:space:]]+(/|$)' then raise exception 'Invalid link'; end if;
  if not exists(select 1 from public.meeting_blocks b join public.meeting_revisions r on r.id = b.revision_id where r.meeting_id = m.id and b.client_key = p_block) then raise exception 'Invalid block'; end if;
  insert into public.block_links(org_id, meeting_id, block_key, area, label, url, added_by)
  values (m.org_id, m.id, p_block, my_area, btrim(p_label), u, auth.uid()) returning id into nid;
  return nid;
end $$;

create function public.list_block_links(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings; my_area text;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;
  my_area := private.block_link_area(m.org_id);
  if my_area is null then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'blockKey', l.block_key, 'area', l.area, 'label', l.label, 'url', l.url) order by l.created_at)
    from public.block_links l where l.meeting_id = m.id and (my_area = 'production' or l.area = my_area or l.area = 'production')), '[]'::jsonb);
end $$;

create function public.remove_block_link(p_link uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.block_links; my_area text;
begin
  select * into l from public.block_links where id = p_link;
  if l.id is null or not private.is_member(l.org_id) then raise exception 'Forbidden'; end if;
  my_area := private.block_link_area(l.org_id);
  if my_area is null or not (my_area = 'production' or my_area = l.area) then raise exception 'Forbidden'; end if;
  delete from public.block_links where id = l.id;
end $$;

revoke all on function private.block_link_area(uuid) from public, anon;
grant execute on function private.block_link_area(uuid) to authenticated;
revoke all on function public.add_block_link(uuid, uuid, text, text), public.list_block_links(uuid), public.remove_block_link(uuid) from public, anon;
grant execute on function public.add_block_link(uuid, uuid, text, text), public.list_block_links(uuid), public.remove_block_link(uuid) to authenticated;
