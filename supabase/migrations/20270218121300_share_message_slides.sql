-- Etapa E · A message's slides link can be passed on to Multimedia. Production
-- marks the activity; Multimedia writers read only name, position and link
-- of the PUBLISHED revision, never the message itself. Nothing is copied: a
-- corrected link or an unmarked activity is reflected at once. get_material,
-- list_block_links and every existing function stay untouched.
create table if not exists public.message_slides_shares (
  org_id uuid not null,
  meeting_id uuid not null,
  block_key uuid not null,
  marked_by uuid references auth.users(id),
  marked_at timestamptz not null default now(),
  primary key (meeting_id, block_key),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade
);
alter table public.message_slides_shares enable row level security;
revoke all on public.message_slides_shares from public, anon, authenticated;

-- Mark or unmark: only whoever block_link_area calls 'production'.
create or replace function public.set_message_slides_shared(p_meeting uuid, p_block uuid, p_shared boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting for update;
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if private.block_link_area(m.org_id) is distinct from 'production' then raise exception 'Forbidden' using errcode = '42501'; end if;
  if m.status in ('finished','cancelled') then raise exception 'Closed meeting' using errcode = 'CU002'; end if;
  if not exists(select 1 from public.meeting_blocks b join public.meeting_revisions r on r.id = b.revision_id where r.meeting_id = m.id and b.client_key = p_block) then raise exception 'Invalid block'; end if;
  if coalesce(p_shared, false) then
    insert into public.message_slides_shares(org_id, meeting_id, block_key, marked_by)
    values (m.org_id, m.id, p_block, auth.uid()) on conflict do nothing;
  else
    delete from public.message_slides_shares where meeting_id = m.id and block_key = p_block;
  end if;
end $$;

-- The editor: the marked block keys. NULL tells a member who may not mark.
create or replace function public.list_message_slides_marks(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if private.block_link_area(m.org_id) is distinct from 'production' then return null; end if;
  return coalesce((select jsonb_agg(s.block_key order by s.marked_at, s.block_key)
    from public.message_slides_shares s where s.meeting_id = m.id), '[]'::jsonb);
end $$;

-- Production and Multimedia writers (also when they write in Música too), never
-- Música alone: [{blockKey, name, position, url}] of marked blocks of the
-- published revision whose message there has a slides link. Nothing else.
create or replace function public.get_message_slides(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if not (private.block_link_area(m.org_id) is not distinct from 'production' or private.is_multimedia_writer(m.org_id)) or m.published_revision_id is null then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('blockKey', x.client_key, 'name', x.name, 'position', x.sort_order, 'url', x.url)
      order by x.sort_order, x.first_order, x.url)
    from (select b.client_key, b.name, b.sort_order, ms.slides_url as url, min(bm.sort_order) as first_order
      from public.message_slides_shares s
      join public.meeting_blocks b on b.client_key = s.block_key and b.revision_id = m.published_revision_id
      join public.block_messages bm on bm.block_id = b.id
      join public.messages ms on ms.id = bm.message_id and ms.org_id = bm.org_id
      where s.meeting_id = m.id and ms.slides_url is not null
      group by b.client_key, b.name, b.sort_order, ms.slides_url) x), '[]'::jsonb);
end $$;

revoke all on function public.set_message_slides_shared(uuid, uuid, boolean), public.list_message_slides_marks(uuid), public.get_message_slides(uuid) from public, anon;
grant execute on function public.set_message_slides_shared(uuid, uuid, boolean), public.list_message_slides_marks(uuid), public.get_message_slides(uuid) to authenticated;
