-- V2 stage 8 · review fixes (rls-reviewer): a note only shows a linked meeting
-- to someone who may read that meeting; notices carry no date or meeting; caps
-- on candidate/mention lists; membership requires an active team.
create function private.note_meeting_visible(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select case when m.owner_team_id is null
      then private.can(m.org_id, 'plan') or (m.published_revision_id is not null and private.can(m.org_id, 'read_agenda'))
      else private.rehearsal_ok(m.id) end
    from public.meetings m where m.id = p_meeting), false)
$$;
revoke all on function private.note_meeting_visible(uuid) from public, anon, authenticated;

create or replace function public.create_team_note(p_org uuid, p_meeting uuid, p_teams uuid[], p_mentions uuid[], p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare nid uuid; t uuid; u uuid; teams uuid[]; mentions uuid[]; rcpt uuid[];
begin
  if not private.note_sender(p_org) then raise exception 'Forbidden'; end if;
  teams := coalesce((select array_agg(distinct x) from unnest(p_teams) x), array[]::uuid[]);
  mentions := coalesce((select array_agg(distinct x) from unnest(p_mentions) x), array[]::uuid[]);
  if cardinality(mentions) > 50 or cardinality(teams) = 0 or cardinality(teams) > 6 then raise exception 'Invalid recipient'; end if;
  foreach t in array teams loop
    if not private.note_team_ok(p_org, t) then raise exception 'Invalid recipient'; end if;
  end loop;
  foreach u in array mentions loop
    if u = auth.uid() or not exists(select 1 from unnest(teams) x where private.note_user_in_team(p_org, u, x)) then
      raise exception 'Invalid mention';
    end if;
  end loop;
  if length(btrim(coalesce(p_body, ''))) not between 1 and 2000 then raise exception 'Invalid text'; end if;
  if p_meeting is not null and not exists(select 1 from public.meetings m where m.id = p_meeting and m.org_id = p_org and private.note_meeting_visible(m.id)) then
    raise exception 'Invalid meeting';
  end if;
  insert into public.team_notes(org_id, meeting_id, author_user, body) values (p_org, p_meeting, auth.uid(), btrim(p_body)) returning id into nid;
  insert into public.team_note_teams(note_id, org_id, team_id) select nid, p_org, x from unnest(teams) x;
  insert into public.team_note_mentions(note_id, user_id) select nid, x from unnest(mentions) x;
  rcpt := coalesce((select array_agg(r.user_id) from private.note_readers(nid) r), array[]::uuid[]);
  perform private.note_notice(nid, 'note_received', rcpt, private.person_label(p_org, auth.uid()));
  return nid;
end $$;

create or replace function public.list_team_notes(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_member(p_org) then raise exception 'Forbidden'; end if;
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
        'unread', coalesce(s.read_at is null or exists(select 1 from public.team_note_replies r where r.note_id = n.id and r.author_user <> auth.uid() and r.created_at > s.read_at), true),
        'archived', coalesce(s.archived_at is not null, false)) as row_json
    from public.team_notes n
    left join public.team_note_state s on s.note_id = n.id and s.user_id = auth.uid()
    where n.org_id = p_org and private.note_can_read(n.id)) q), '[]'::jsonb);
end $$;

create or replace function public.open_team_note(p_note uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare n public.team_notes;
begin
  if not private.note_can_read(p_note) then raise exception 'Forbidden'; end if;
  select * into n from public.team_notes where id = p_note;
  insert into public.team_note_state(note_id, user_id, read_at) values (n.id, auth.uid(), now())
    on conflict (note_id, user_id) do update set read_at = now();
  return jsonb_build_object(
    'id', n.id, 'body', n.body, 'createdAt', n.created_at,
    'author', coalesce(private.person_label(n.org_id, n.author_user), 'Persona'), 'mine', n.author_user = auth.uid(),
    'meetingId', case when n.meeting_id is not null and private.note_meeting_visible(n.meeting_id) then n.meeting_id end,
    'meetingTitle', (select m.title from public.meetings m where m.id = n.meeting_id and private.note_meeting_visible(m.id)),
    'teams', coalesce((select jsonb_agg(t.name order by t.name) from public.team_note_teams nt join public.teams t on t.id = nt.team_id where nt.note_id = n.id), '[]'::jsonb),
    'mentions', coalesce((select jsonb_agg(coalesce(private.person_label(n.org_id, x.user_id), 'Persona')) from public.team_note_mentions x where x.note_id = n.id), '[]'::jsonb),
    'archived', coalesce((select s.archived_at is not null from public.team_note_state s where s.note_id = n.id and s.user_id = auth.uid()), false),
    'replies', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'body', r.body, 'createdAt', r.created_at,
        'author', coalesce(private.person_label(n.org_id, r.author_user), 'Persona'), 'mine', r.author_user = auth.uid()) order by r.created_at)
      from public.team_note_replies r where r.note_id = n.id), '[]'::jsonb));
end $$;

create or replace function private.note_user_in_team(p_org uuid, p_user uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.teams t where t.org_id = p_org and t.id = p_team and t.active)
    and exists(select 1 from public.memberships m where m.org_id = p_org and m.user_id = p_user and m.status = 'approved')
    and (exists(select 1 from public.area_roles a where a.org_id = p_org and a.team_id = p_team and a.user_id = p_user)
      or exists(select 1 from public.profiles pr join public.team_memberships tm on tm.person_id = pr.person_id and tm.org_id = pr.org_id
                where pr.user_id = p_user and pr.org_id = p_org and tm.team_id = p_team))
$$;
create or replace function private.note_notice(p_note uuid, p_kind public.assignment_notice_kind, p_users uuid[], p_person text) returns void
language plpgsql security definer set search_path = '' as $$
declare n public.team_notes;
begin
  select * into n from public.team_notes where id = p_note;
  -- No text, no meeting, no meeting date: the notice only points to Notas.
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select n.org_id, u, null, p_kind,
    jsonb_build_object('title', 'Nota entre equipos', 'date', to_char(current_date, 'YYYY-MM-DD'), 'person', p_person)
  from unnest(p_users) u where u is distinct from auth.uid();
end $$;
create or replace function public.team_note_candidates(p_org uuid, p_teams uuid[]) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.note_sender(p_org) or cardinality(p_teams) > 6 then raise exception 'Forbidden'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('userId', x.user_id, 'name', x.name) order by x.name)
    from (select distinct m.user_id, coalesce(private.person_label(p_org, m.user_id), 'Persona') as name
      from public.memberships m
      where m.org_id = p_org and m.status = 'approved' and m.user_id <> auth.uid()
        and exists(select 1 from unnest(p_teams) t where private.note_team_ok(p_org, t) and private.note_user_in_team(p_org, m.user_id, t))) x), '[]'::jsonb);
end $$;
