-- V2 stage 8 · notes addressed to teams. Skeleton of meeting_requests (deny-all
-- tables, reads through functions, notices) with:
--  · general note: read by every member of the recipient teams (when linked to
--    a meeting, only those confirmed in it) and by Administración;
--  · note with mentions: read ONLY by the author and the mentioned people. The
--    administer grant does NOT open it.
-- Access is computed when the note is opened (membership and confirmation at
-- that moment); no separate mechanism. Notices never carry the text.
create table public.team_notes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  meeting_id uuid,
  author_user uuid not null references auth.users(id),
  body text not null check (length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  unique (org_id, id),
  foreign key (org_id, meeting_id) references public.meetings(org_id, id) on delete cascade
);
create index team_notes_org_idx on public.team_notes(org_id, created_at desc);
create table public.team_note_teams (
  note_id uuid not null references public.team_notes(id) on delete cascade,
  org_id uuid not null,
  team_id uuid not null,
  primary key (note_id, team_id),
  foreign key (org_id, team_id) references public.teams(org_id, id)
);
create table public.team_note_mentions (
  note_id uuid not null references public.team_notes(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  primary key (note_id, user_id)
);
create table public.team_note_replies (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.team_notes(id) on delete cascade,
  author_user uuid not null references auth.users(id),
  body text not null check (length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index team_note_replies_note_idx on public.team_note_replies(note_id, created_at);
create table public.team_note_state (
  note_id uuid not null references public.team_notes(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  read_at timestamptz,
  archived_at timestamptz,
  primary key (note_id, user_id)
);
alter table public.team_notes enable row level security;
alter table public.team_note_teams enable row level security;
alter table public.team_note_mentions enable row level security;
alter table public.team_note_replies enable row level security;
alter table public.team_note_state enable row level security;
revoke all on public.team_notes, public.team_note_teams, public.team_note_mentions,
  public.team_note_replies, public.team_note_state from public, anon, authenticated;

-- Teams a note can be sent from / to (base teams of the plan).
create function private.note_team_ok(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.teams t where t.org_id = p_org and t.id = p_team and t.active
    and t.area_key in ('music','sound','stream','sound_stream','multimedia','program'))
$$;
-- A user belongs to a team: level in it, or on its roster; approved membership.
create function private.note_user_in_team(p_org uuid, p_user uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.memberships m where m.org_id = p_org and m.user_id = p_user and m.status = 'approved')
    and (exists(select 1 from public.area_roles a where a.org_id = p_org and a.team_id = p_team and a.user_id = p_user)
      or exists(select 1 from public.profiles pr join public.team_memberships tm on tm.person_id = pr.person_id and tm.org_id = pr.org_id
                where pr.user_id = p_user and pr.org_id = p_org and tm.team_id = p_team))
$$;
create function private.note_sender(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and private.is_member(p_org) and exists(
    select 1 from public.teams t where t.org_id = p_org and t.active
      and t.area_key in ('music','sound','stream','sound_stream','multimedia','program')
      and private.note_user_in_team(p_org, auth.uid(), t.id))
$$;
-- Who reads a note (the author and Administración are handled apart).
create function private.note_readers(p_note uuid) returns table(user_id uuid)
language sql stable security definer set search_path = '' as $$
  select u.user_id from public.team_notes n
  join public.memberships u on u.org_id = n.org_id and u.status = 'approved'
  where n.id = p_note and (
    case when exists(select 1 from public.team_note_mentions x where x.note_id = n.id)
      then exists(select 1 from public.team_note_mentions x where x.note_id = n.id and x.user_id = u.user_id)
        and exists(select 1 from public.team_note_teams t where t.note_id = n.id and private.note_user_in_team(n.org_id, u.user_id, t.team_id))
      else exists(select 1 from public.team_note_teams t where t.note_id = n.id and private.note_user_in_team(n.org_id, u.user_id, t.team_id)
        and (n.meeting_id is null or exists(
          select 1 from public.assignments a join public.profiles pr on pr.person_id = a.person_id and pr.org_id = a.org_id
          where a.meeting_id = n.meeting_id and a.team_id = t.team_id and a.status = 'confirmed' and a.replaced_by_id is null
            and pr.user_id = u.user_id)))
    end)
$$;
create function private.note_can_read(p_note uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and coalesce((
    select private.is_member(n.org_id) and (
      n.author_user = auth.uid()
      or exists(select 1 from private.note_readers(n.id) r where r.user_id = auth.uid())
      or (not exists(select 1 from public.team_note_mentions x where x.note_id = n.id) and private.can(n.org_id, 'administer')))
    from public.team_notes n where n.id = p_note), false)
$$;
create function private.note_notice(p_note uuid, p_kind public.assignment_notice_kind, p_users uuid[], p_person text) returns void
language plpgsql security definer set search_path = '' as $$
declare n public.team_notes; m public.meetings;
begin
  select * into n from public.team_notes where id = p_note;
  if n.meeting_id is not null then select * into m from public.meetings where id = n.meeting_id; end if;
  -- No text, ever. A rehearsal's meeting is not linked from the notice.
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select n.org_id, u, case when m.owner_team_id is null then n.meeting_id end, p_kind,
    jsonb_build_object('title', 'Nota entre equipos', 'date', to_char(coalesce(m.date, current_date), 'YYYY-MM-DD'), 'person', p_person)
  from unnest(p_users) u where u is distinct from auth.uid();
end $$;

create function public.team_note_candidates(p_org uuid, p_teams uuid[]) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.note_sender(p_org) then raise exception 'Forbidden'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('userId', x.user_id, 'name', x.name) order by x.name)
    from (select distinct m.user_id, coalesce(private.person_label(p_org, m.user_id), 'Persona') as name
      from public.memberships m
      where m.org_id = p_org and m.status = 'approved' and m.user_id <> auth.uid()
        and exists(select 1 from unnest(p_teams) t where private.note_team_ok(p_org, t) and private.note_user_in_team(p_org, m.user_id, t))) x), '[]'::jsonb);
end $$;

create function public.create_team_note(p_org uuid, p_meeting uuid, p_teams uuid[], p_mentions uuid[], p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare nid uuid; t uuid; u uuid; teams uuid[]; mentions uuid[]; rcpt uuid[];
begin
  if not private.note_sender(p_org) then raise exception 'Forbidden'; end if;
  teams := coalesce((select array_agg(distinct x) from unnest(p_teams) x), array[]::uuid[]);
  mentions := coalesce((select array_agg(distinct x) from unnest(p_mentions) x), array[]::uuid[]);
  if cardinality(teams) = 0 or cardinality(teams) > 6 then raise exception 'Invalid recipient'; end if;
  foreach t in array teams loop
    if not private.note_team_ok(p_org, t) then raise exception 'Invalid recipient'; end if;
  end loop;
  foreach u in array mentions loop
    if u = auth.uid() or not exists(select 1 from unnest(teams) x where private.note_user_in_team(p_org, u, x)) then
      raise exception 'Invalid mention';
    end if;
  end loop;
  if length(btrim(coalesce(p_body, ''))) not between 1 and 2000 then raise exception 'Invalid text'; end if;
  if p_meeting is not null and not exists(select 1 from public.meetings m where m.id = p_meeting and m.org_id = p_org and private.rehearsal_ok(m.id)) then
    raise exception 'Invalid meeting';
  end if;
  insert into public.team_notes(org_id, meeting_id, author_user, body) values (p_org, p_meeting, auth.uid(), btrim(p_body)) returning id into nid;
  insert into public.team_note_teams(note_id, org_id, team_id) select nid, p_org, x from unnest(teams) x;
  insert into public.team_note_mentions(note_id, user_id) select nid, x from unnest(mentions) x;
  rcpt := coalesce((select array_agg(r.user_id) from private.note_readers(nid) r), array[]::uuid[]);
  perform private.note_notice(nid, 'note_received', rcpt, private.person_label(p_org, auth.uid()));
  return nid;
end $$;

create function public.list_team_notes(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_member(p_org) then raise exception 'Forbidden'; end if;
  return coalesce((select jsonb_agg(row_json order by activity desc) from (
    select n.id,
      greatest(n.created_at, coalesce((select max(r.created_at) from public.team_note_replies r where r.note_id = n.id), n.created_at)) as activity,
      jsonb_build_object(
        'id', n.id, 'body', n.body, 'createdAt', n.created_at,
        'author', coalesce(private.person_label(n.org_id, n.author_user), 'Persona'), 'mine', n.author_user = auth.uid(),
        'meetingId', case when n.meeting_id is not null and private.rehearsal_ok(n.meeting_id) then n.meeting_id end,
        'meetingTitle', (select m.title from public.meetings m where m.id = n.meeting_id and private.rehearsal_ok(m.id)),
        'teams', coalesce((select jsonb_agg(t.name order by t.name) from public.team_note_teams nt join public.teams t on t.id = nt.team_id where nt.note_id = n.id), '[]'::jsonb),
        'withMentions', exists(select 1 from public.team_note_mentions x where x.note_id = n.id),
        'replyCount', (select count(*) from public.team_note_replies r where r.note_id = n.id),
        'unread', coalesce(s.read_at is null or exists(select 1 from public.team_note_replies r where r.note_id = n.id and r.author_user <> auth.uid() and r.created_at > s.read_at), true),
        'archived', coalesce(s.archived_at is not null, false)) as row_json
    from public.team_notes n
    left join public.team_note_state s on s.note_id = n.id and s.user_id = auth.uid()
    where n.org_id = p_org and private.note_can_read(n.id)) q), '[]'::jsonb);
end $$;

-- Opening marks the note as read for the caller.
create function public.open_team_note(p_note uuid) returns jsonb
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
    'meetingId', case when n.meeting_id is not null and private.rehearsal_ok(n.meeting_id) then n.meeting_id end,
    'meetingTitle', (select m.title from public.meetings m where m.id = n.meeting_id and private.rehearsal_ok(m.id)),
    'teams', coalesce((select jsonb_agg(t.name order by t.name) from public.team_note_teams nt join public.teams t on t.id = nt.team_id where nt.note_id = n.id), '[]'::jsonb),
    'mentions', coalesce((select jsonb_agg(coalesce(private.person_label(n.org_id, x.user_id), 'Persona')) from public.team_note_mentions x where x.note_id = n.id), '[]'::jsonb),
    'archived', coalesce((select s.archived_at is not null from public.team_note_state s where s.note_id = n.id and s.user_id = auth.uid()), false),
    'replies', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'body', r.body, 'createdAt', r.created_at,
        'author', coalesce(private.person_label(n.org_id, r.author_user), 'Persona'), 'mine', r.author_user = auth.uid()) order by r.created_at)
      from public.team_note_replies r where r.note_id = n.id), '[]'::jsonb));
end $$;

create function public.reply_team_note(p_note uuid, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare n public.team_notes; rid uuid; rcpt uuid[];
begin
  if not private.note_can_read(p_note) then raise exception 'Forbidden'; end if;
  if length(btrim(coalesce(p_body, ''))) not between 1 and 500 then raise exception 'Invalid text'; end if;
  select * into n from public.team_notes where id = p_note;
  insert into public.team_note_replies(note_id, author_user, body) values (n.id, auth.uid(), btrim(p_body)) returning id into rid;
  -- The author and earlier repliers, if they still read the note; never the text.
  select array_agg(distinct x.u) into rcpt from (
    select n.author_user as u
    union select r.author_user from public.team_note_replies r where r.note_id = n.id) x
  where x.u <> auth.uid() and (x.u = n.author_user or exists(select 1 from private.note_readers(n.id) rr where rr.user_id = x.u));
  perform private.note_notice(n.id, 'note_reply', coalesce(rcpt, array[]::uuid[]), private.person_label(n.org_id, auth.uid()));
  return rid;
end $$;

create function public.delete_team_note(p_note uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare n public.team_notes;
begin
  select * into n from public.team_notes where id = p_note for update;
  if n.id is null or auth.uid() is null or n.author_user <> auth.uid() or not private.is_member(n.org_id) then raise exception 'Forbidden'; end if;
  delete from public.team_notes where id = n.id;
end $$;

-- null leaves that part unchanged.
create function public.set_team_note_state(p_note uuid, p_read boolean, p_archived boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.note_can_read(p_note) then raise exception 'Forbidden'; end if;
  insert into public.team_note_state(note_id, user_id) values (p_note, auth.uid()) on conflict (note_id, user_id) do nothing;
  update public.team_note_state set
    read_at = case when p_read is null then read_at when p_read then coalesce(read_at, now()) else null end,
    archived_at = case when p_archived is null then archived_at when p_archived then coalesce(archived_at, now()) else null end
  where note_id = p_note and user_id = auth.uid();
end $$;

revoke all on function private.note_team_ok(uuid, uuid), private.note_user_in_team(uuid, uuid, uuid), private.note_sender(uuid),
  private.note_readers(uuid), private.note_can_read(uuid), private.note_notice(uuid, public.assignment_notice_kind, uuid[], text) from public, anon, authenticated;
revoke all on function public.team_note_candidates(uuid, uuid[]), public.create_team_note(uuid, uuid, uuid[], uuid[], text),
  public.list_team_notes(uuid), public.open_team_note(uuid), public.reply_team_note(uuid, text), public.delete_team_note(uuid),
  public.set_team_note_state(uuid, boolean, boolean) from public, anon;
grant execute on function public.team_note_candidates(uuid, uuid[]), public.create_team_note(uuid, uuid, uuid[], uuid[], text),
  public.list_team_notes(uuid), public.open_team_note(uuid), public.reply_team_note(uuid, text), public.delete_team_note(uuid),
  public.set_team_note_state(uuid, boolean, boolean) to authenticated;
