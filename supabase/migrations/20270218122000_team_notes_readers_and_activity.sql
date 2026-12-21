-- Team notes: who reads a note (flags the viewer among the mentions), the latest
-- reply in the list, and the team names of each mention candidate.
-- Same signatures, security and permission checks as the live functions.

create or replace function public.open_team_note(p_note uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare n public.team_notes;
begin
  if not private.note_can_read(p_note) then raise exception 'Forbidden' using errcode = '42501'; end if;
  select * into n from public.team_notes where id = p_note;
  insert into public.team_note_state(note_id, user_id, read_at) values (n.id, auth.uid(), now())
    on conflict (note_id, user_id) do update set read_at = now();
  return jsonb_build_object(
    'id', n.id, 'body', n.body, 'createdAt', n.created_at,
    'author', coalesce(private.person_label(n.org_id, n.author_user), 'Persona'), 'mine', n.author_user = auth.uid(),
    'meetingId', case when n.meeting_id is not null and private.note_meeting_visible(n.meeting_id) then n.meeting_id end,
    'meetingTitle', (select m.title from public.meetings m where m.id = n.meeting_id and private.note_meeting_visible(m.id)),
    'teams', coalesce((select jsonb_agg(t.name order by t.name) from public.team_note_teams nt join public.teams t on t.id = nt.team_id where nt.note_id = n.id), '[]'::jsonb),
    'mentions', coalesce((select jsonb_agg(jsonb_build_object(
        'name', coalesce(private.person_label(n.org_id, x.user_id), 'Persona'),
        'me', x.user_id = auth.uid())) from public.team_note_mentions x where x.note_id = n.id), '[]'::jsonb),
    'archived', coalesce((select s.archived_at is not null from public.team_note_state s where s.note_id = n.id and s.user_id = auth.uid()), false),
    'replies', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'body', r.body, 'createdAt', r.created_at,
        'author', coalesce(private.person_label(n.org_id, r.author_user), 'Persona'), 'mine', r.author_user = auth.uid()) order by r.created_at)
      from public.team_note_replies r where r.note_id = n.id), '[]'::jsonb));
end $function$;

create or replace function public.list_team_notes(p_org uuid)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
begin
  if auth.uid() is null or not private.is_member(p_org) then raise exception 'Forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(row_json order by activity desc) from (
    select n.id,
      greatest(n.created_at, coalesce((select max(r.created_at) from public.team_note_replies r where r.note_id = n.id), n.created_at)) as activity,
      jsonb_build_object(
        'id', n.id, 'body', n.body, 'createdAt', n.created_at,
        'author', coalesce(private.person_label(n.org_id, n.author_user), 'Persona'), 'mine', n.author_user = auth.uid(),
        'meetingId', case when n.meeting_id is not null and private.note_meeting_visible(n.meeting_id) then n.meeting_id end,
        'meetingTitle', (select m.title from public.meetings m where m.id = n.meeting_id and private.note_meeting_visible(m.id)),
        'teams', coalesce((select jsonb_agg(t.name order by t.name) from public.team_note_teams nt join public.teams t on t.id = nt.team_id where nt.note_id = n.id), '[]'::jsonb),
        'withMentions', exists(select 1 from public.team_note_mentions x where x.note_id = n.id),
        'replyCount', (select count(*) from public.team_note_replies r where r.note_id = n.id),
        'lastReplyAt', lr.created_at,
        'lastReplyAuthor', case when lr.id is not null then coalesce(private.person_label(n.org_id, lr.author_user), 'Persona') end,
        'lastReplyMine', case when lr.id is not null then lr.author_user = auth.uid() end,
        'unread', coalesce(s.read_at is null or exists(select 1 from public.team_note_replies r where r.note_id = n.id and r.author_user <> auth.uid() and r.created_at > s.read_at), true),
        'archived', coalesce(s.archived_at is not null, false)) as row_json
    from public.team_notes n
    left join public.team_note_state s on s.note_id = n.id and s.user_id = auth.uid()
    left join lateral (select r.id, r.created_at, r.author_user from public.team_note_replies r
      where r.note_id = n.id order by r.created_at desc, r.id desc limit 1) lr on true
    where n.org_id = p_org and private.note_can_read(n.id)) q), '[]'::jsonb);
end $function$;

create or replace function public.team_note_candidates(p_org uuid, p_teams uuid[])
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
begin
  if not private.note_sender(p_org) or cardinality(p_teams) > 6 then raise exception 'Forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('userId', x.user_id, 'name', x.name, 'teams', x.teams) order by x.name)
    from (select m.user_id, coalesce(private.person_label(p_org, m.user_id), 'Persona') as name,
        (select coalesce(jsonb_agg(tm.name order by tm.name), '[]'::jsonb)
           from public.teams tm
          where tm.id = any(p_teams) and private.note_team_ok(p_org, tm.id) and private.note_user_in_team(p_org, m.user_id, tm.id)) as teams
      from public.memberships m
      where m.org_id = p_org and m.status = 'approved' and m.user_id <> auth.uid()
        and exists(select 1 from unnest(p_teams) t where private.note_team_ok(p_org, t) and private.note_user_in_team(p_org, m.user_id, t))) x), '[]'::jsonb);
end $function$;
