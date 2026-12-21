-- A Pastor edits the message they preach, and nothing else of the programme
-- (owner, 20/12/2026: «sí, que pueda» · «solo si predica»). Who preaches is
-- message_preachers.person_id, written only by whoever plans. The policies on
-- messages stay untouched: these functions are the only way in.
create or replace function private.open_church_meeting(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.meetings m
    where m.id = p_meeting and m.status not in ('finished','cancelled')
      and m.parent_meeting_id is null and m.owner_team_id is null
      and private.meeting_day(m.id) >= (clock_timestamp() at time zone 'America/Argentina/Buenos_Aires')::date)
$$;
revoke all on function private.open_church_meeting(uuid) from public, anon, authenticated;

-- A message can be reused. One that also belongs to a closed, parallel or team
-- meeting is not the preacher's to change: it would rewrite that programme too.
create or replace function private.message_used_elsewhere(p_message uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(
    select 1 from public.block_messages bm
      join public.meeting_blocks b on b.id = bm.block_id
      join public.meetings m on b.revision_id in (m.published_revision_id, m.draft_revision_id)
    where bm.message_id = p_message and not private.open_church_meeting(m.id))
$$;
revoke all on function private.message_used_elsewhere(uuid) from public, anon, authenticated;

create or replace function private.preaches_message(p_meeting uuid, p_message uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(
    select 1 from public.meetings m
      join public.meeting_blocks b on b.revision_id = m.published_revision_id and b.org_id = m.org_id
      join public.block_messages bm on bm.block_id = b.id and bm.org_id = m.org_id and bm.message_id = p_message
      join public.message_preachers mp on mp.message_id = bm.message_id and mp.org_id = m.org_id
    where m.id = p_meeting and private.open_church_meeting(m.id)
      and private.is_pastor(m.org_id, auth.uid())
      and mp.person_id = private.my_person_id(m.org_id))
$$;
revoke all on function private.preaches_message(uuid, uuid) from public, anon, authenticated;

-- [{id, title, slidesUrl, locked}] of the caller's own messages in this meeting; empty
-- for everyone else.
create or replace function public.my_meeting_messages(p_meeting uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'slidesUrl', x.slides_url, 'locked', private.message_used_elsewhere(x.id)) order by x.pos, x.id), '[]'::jsonb)
  from (select ms.id, ms.title, ms.slides_url, min(b.sort_order * 1000 + bm.sort_order) as pos
    from public.meetings m
      join public.meeting_blocks b on b.revision_id = m.published_revision_id
      join public.block_messages bm on bm.block_id = b.id
      join public.messages ms on ms.id = bm.message_id
    where m.id = p_meeting and private.preaches_message(m.id, ms.id)
    group by ms.id, ms.title, ms.slides_url) x
$$;
revoke all on function public.my_meeting_messages(uuid) from public, anon;
grant execute on function public.my_meeting_messages(uuid) to authenticated;

create or replace function public.save_my_message(p_meeting uuid, p_message uuid, p_title text, p_slides_url text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_title text := btrim(p_title);
begin
  if not private.preaches_message(p_meeting, p_message) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if private.message_used_elsewhere(p_message) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if v_title is null or char_length(v_title) not between 1 and 200 then raise exception 'Invalid message'; end if;
  update public.messages set title = v_title, slides_url = nullif(btrim(p_slides_url), '') where id = p_message;
end $$;
revoke all on function public.save_my_message(uuid, uuid, text, text) from public, anon;
grant execute on function public.save_my_message(uuid, uuid, text, text) to authenticated;
