-- The Responsable of a team always reads what is addressed to their team, even
-- on a day they do not serve (owner, 29/12/2026; replaces the 19/12 rule for
-- them only):
--   * notes linked to a meeting: private.note_readers adds the Responsables of
--     each recipient team. Members do not change (only with a current, not
--     declined assignment). A note with mentions is still read only by whoever
--     it mentions, and the feedback mentions are not touched.
--   * live messages: a message to a team also reaches its Responsables, and a
--     team nobody serves in that day can be chosen if it has one.
--
-- Only for what is written from now on: team_notes.leads_read is false on every
-- note that exists when this runs and true on the new ones. A mark on the note,
-- not a cut-off date in the code: it says the same in every database and does not
-- depend on when each one gets this migration.
--
-- Declining an assignment no longer takes the note's notices from someone who
-- still reads it as Responsable; losing that role does, if nothing else lets
-- them read it.
--
-- public.team_note_reach says, before sending, which of the chosen teams nobody
-- would read the note in because of an assignment.
--
-- Reverse. BEFORE applying this, save the current definition of what it replaces:
--   select pg_get_functiondef(p.oid) || ';' from pg_proc p
--    where p.oid in ('public.send_live_message(uuid,text,uuid,text)'::regprocedure,
--      'private.live_message_teams(uuid)'::regprocedure, 'private.note_readers(uuid)'::regprocedure,
--      'private.note_access_on_confirmation()'::regprocedure);
-- Do not take send_live_message from 20261023100100, where it was created: later
-- migrations added checks (who may open the meeting, that it is still live) and
-- error codes, and going back to that text would lose them. To go back: drop
-- function public.team_note_reach(uuid,uuid[],uuid[]); drop trigger
-- note_access_on_lead_end on public.area_roles; drop function
-- private.note_access_on_lead_end(); run the four saved definitions; drop
-- function private.live_message_leads(uuid), private.note_lead_reads(uuid,uuid);
-- alter table public.team_notes drop column leads_read.

alter table public.team_notes add column if not exists leads_read boolean not null default false;
alter table public.team_notes alter column leads_read set default true;

-- Whether somebody reads a note for being Responsable of one of its teams.
create or replace function private.note_lead_reads(p_note uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(
    select 1 from public.team_notes n
    join public.team_note_teams t on t.note_id = n.id
    cross join lateral private.team_responsibles(n.org_id, t.team_id, null) r
    where n.id = p_note and n.leads_read and n.meeting_id is not null and r.user_id = p_user
      and not exists(select 1 from public.team_note_mentions x where x.note_id = n.id)
      and not exists(select 1 from public.team_note_access_events e
                     where e.note_id = n.id and e.user_id = p_user and e.kind = 'lost_team'))
$$;
revoke all on function private.note_lead_reads(uuid, uuid) from public, anon, authenticated;

create or replace function private.note_readers(p_note uuid) returns table(user_id uuid)
language sql stable security definer set search_path = '' as $$
  select u.user_id from public.team_notes n
  join public.memberships u on u.org_id = n.org_id and u.status = 'approved'
  where n.id = p_note
    and not exists(select 1 from public.team_note_access_events e
                   where e.note_id = n.id and e.user_id = u.user_id and e.kind = 'lost_team')
    and (
    case when exists(select 1 from public.team_note_mentions x where x.note_id = n.id)
      then exists(select 1 from public.team_note_mentions x where x.note_id = n.id and x.user_id = u.user_id)
        and exists(select 1 from public.team_note_teams t where t.note_id = n.id and private.note_user_in_team(n.org_id, u.user_id, t.team_id))
      else exists(select 1 from public.team_note_teams t where t.note_id = n.id and private.note_user_in_team(n.org_id, u.user_id, t.team_id)
        and (n.meeting_id is null or exists(
          select 1 from public.assignments a join public.profiles pr on pr.person_id = a.person_id and pr.org_id = a.org_id
          where a.meeting_id = n.meeting_id and a.team_id = t.team_id and a.status <> 'unavailable' and a.replaced_by_id is null
            and pr.user_id = u.user_id)))
        or (n.leads_read and n.meeting_id is not null and u.user_id in (
          select r.user_id from public.team_note_teams t
          cross join lateral private.team_responsibles(n.org_id, t.team_id, null) r
          where t.note_id = n.id))
    end)
$$;
revoke all on function private.note_readers(uuid) from public, anon, authenticated;

-- Same as 20270218121200 plus one condition: a Responsable who declines keeps
-- reading the note, so nothing is lost and its notices stay.
create or replace function private.note_access_on_confirmation() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_new boolean; v_old boolean; v_kind text; r record;
begin
  v_new := new.status <> 'unavailable' and new.replaced_by_id is null;
  v_old := tg_op = 'UPDATE' and old.status <> 'unavailable' and old.replaced_by_id is null;
  if v_new = v_old or new.team_id is null then return null; end if;
  -- otra asignación vigente (no rechazada ni reemplazada) de la persona en la misma reunión y equipo: sigue leyendo
  if not v_new and exists(select 1 from public.assignments a where a.id <> new.id and a.org_id = new.org_id
       and a.meeting_id = new.meeting_id and a.team_id = new.team_id and a.person_id = new.person_id
       and a.status <> 'unavailable' and a.replaced_by_id is null) then return null; end if;
  v_kind := case when v_new then 'regained_confirmation' else 'lost_confirmation' end;
  for r in
    insert into public.team_note_access_events(org_id, note_id, user_id, kind, reason)
    select n.org_id, n.id, pr.user_id, v_kind, 'confirmation'
      from public.team_notes n
      join public.team_note_teams nt on nt.note_id = n.id and nt.team_id = new.team_id
      join public.profiles pr on pr.person_id = new.person_id and pr.org_id = new.org_id
     where n.org_id = new.org_id and n.meeting_id = new.meeting_id
       and (not exists(select 1 from public.team_note_mentions x where x.note_id = n.id)
            or exists(select 1 from public.team_note_mentions x where x.note_id = n.id and x.user_id = pr.user_id))
       and not exists(select 1 from public.team_note_access_events e
                       where e.note_id = n.id and e.user_id = pr.user_id and e.kind = 'lost_team')
       and private.note_user_in_team(n.org_id, pr.user_id, nt.team_id)
       and case when v_kind = 'lost_confirmation'
            then not private.note_lead_reads(n.id, pr.user_id)
            else exists(select 1 from public.team_note_access_events e
                       where e.note_id = n.id and e.user_id = pr.user_id and e.kind = 'lost_confirmation') end
    returning note_id, user_id
  loop
    if v_kind = 'lost_confirmation' then
      perform private.note_notice_drop(r.note_id, r.user_id);
    elsif not exists(select 1 from public.assignment_notifications x
                      where x.user_id = r.user_id and x.kind = 'note_received' and x.payload_json ->> 'noteId' = r.note_id::text) then
      -- directo (no note_notice): quien confirma su propia asignación también recibe el aviso
      insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
      select t.org_id, r.user_id, null, 'note_received',
             jsonb_build_object('title', 'Nota entre equipos', 'date', to_char(current_date, 'YYYY-MM-DD'),
                                'person', private.person_label(t.org_id, t.author_user), 'noteId', t.id)
        from public.team_notes t where t.id = r.note_id;
    end if;
  end loop;
  return null;
end $$;
revoke all on function private.note_access_on_confirmation() from public, anon, authenticated;

-- Stops being Responsable but stays in the team: the notices of the notes read
-- only for that role go, and the loss is written down like a «No puedo»: serving
-- in that meeting later gives the note and its notice back. Deferred like
-- note_access_on_leave: the functions that save an account's access delete every
-- level and write them again.
create or replace function private.note_access_on_lead_end() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_note uuid;
begin
  if old.level <> 'responsible' then return null; end if;
  for v_note in
    select n.id from public.team_notes n
    join public.team_note_teams t on t.note_id = n.id and t.team_id = old.team_id
    where n.org_id = old.org_id and n.leads_read and n.meeting_id is not null
      and exists(select 1 from public.assignment_notifications x
                 where x.user_id = old.user_id and x.kind in ('note_received', 'note_reply')
                   and x.payload_json ->> 'noteId' = n.id::text)
      and not exists(select 1 from private.note_readers(n.id) r where r.user_id = old.user_id)
  loop
    perform private.note_notice_drop(v_note, old.user_id);
    if private.note_user_in_team(old.org_id, old.user_id, old.team_id)
       and not exists(select 1 from public.team_note_access_events e
                      where e.note_id = v_note and e.user_id = old.user_id and e.kind in ('lost_team', 'lost_confirmation')) then
      insert into public.team_note_access_events(org_id, note_id, user_id, kind, reason)
      values (old.org_id, v_note, old.user_id, 'lost_confirmation', 'responsible_ended');
    end if;
  end loop;
  return null;
end $$;
revoke all on function private.note_access_on_lead_end() from public, anon, authenticated;
drop trigger if exists note_access_on_lead_end on public.area_roles;
create constraint trigger note_access_on_lead_end after delete or update on public.area_roles
  deferrable initially deferred for each row execute function private.note_access_on_lead_end();

-- For the «Nueva nota» form: the meeting and team pairs where nobody would read
-- the note because of an assignment. `posts`: somebody does have one, but no
-- account. `lead`: the team has a Responsable who reads it anyway. Yes or no,
-- never a name, and only to who may send a note and see that meeting.
create or replace function public.team_note_reach(p_org uuid, p_meetings uuid[], p_teams uuid[]) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.note_sender(p_org) or cardinality(p_teams) > 6 or cardinality(p_meetings) > 100 then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return coalesce((
    with seats as (
      select a.meeting_id, a.team_id,
             bool_or(coalesce(private.note_user_in_team(p_org, pr.user_id, a.team_id), false)) as reads
        from public.assignments a
        left join public.profiles pr on pr.person_id = a.person_id and pr.org_id = a.org_id
       where a.org_id = p_org and a.meeting_id = any(p_meetings) and a.team_id = any(p_teams)
         and a.status <> 'unavailable' and a.replaced_by_id is null
       group by a.meeting_id, a.team_id
    ), dest as (
      select t.id, exists(select 1 from private.team_responsibles(p_org, t.id, null)) as lead
        from public.teams t where t.id = any(p_teams) and private.note_team_ok(p_org, t.id)
    )
    select jsonb_agg(jsonb_build_object('meetingId', m.id, 'teamId', d.id, 'posts', s.team_id is not null, 'lead', d.lead)
                     order by m.id, d.id)
      from public.meetings m cross join dest d
      left join seats s on s.meeting_id = m.id and s.team_id = d.id
     where m.org_id = p_org and m.id = any(p_meetings) and private.note_meeting_visible(m.id)
       and not coalesce(s.reads, false)), '[]'::jsonb);
end $$;
revoke all on function public.team_note_reach(uuid, uuid[], uuid[]) from public, anon;
grant execute on function public.team_note_reach(uuid, uuid[], uuid[]) to authenticated;

-- The Responsables a live message can reach. In a team's own meeting or a
-- parallel program, only those who may open it: they could not read the notice.
-- `takes_part`: the team has a post, an activity or somebody assigned there.
create or replace function private.live_message_leads(p_meeting uuid)
returns table(team_id uuid, team_name text, user_id uuid, takes_part boolean)
language sql stable security definer set search_path = '' as $$
  select t.id, t.name, r.user_id,
    exists(select 1 from public.meeting_required_positions p where p.meeting_id = m.id and p.team_id = t.id)
    or exists(select 1 from public.meeting_blocks b where b.revision_id = m.published_revision_id and b.team_id = t.id)
    or exists(select 1 from public.assignments a where a.meeting_id = m.id and a.team_id = t.id
              and a.replaced_by_id is null and a.status <> 'unavailable')
  from public.meetings m
  join public.teams t on t.org_id = m.org_id and t.active
  cross join lateral private.team_responsibles(m.org_id, t.id, null) r
  where m.id = p_meeting
    and case when m.owner_team_id is null and m.parent_meeting_id is null then true
        else private.rehearsal_ok_as(r.user_id, m.id) end
$$;
revoke all on function private.live_message_leads(uuid) from public, anon, authenticated;

create or replace function private.live_message_teams(p_meeting uuid)
returns table(id uuid, name text)
language sql stable security definer set search_path = '' as $$
  select t.id, t.name
  from public.assignments a
  left join public.meeting_required_positions p on p.id = a.position_id
  left join public.meeting_blocks b on b.id = a.block_id
  join public.teams t on t.id = coalesce(p.team_id, a.team_id, b.team_id)
  where a.meeting_id = p_meeting and a.replaced_by_id is null
    and a.status <> 'unavailable'
  union
  select l.team_id, l.team_name from private.live_message_leads(p_meeting) l
$$;
revoke all on function private.live_message_teams(uuid) from public, anon, authenticated;

create or replace function public.send_live_message(p_meeting uuid, p_target text, p_team uuid, p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  m public.meetings;
  live public.meeting_live_state;
  body text := btrim(coalesce(p_body, ''));
  created uuid;
  label text;
begin
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if m.id is null or not private.can(m.org_id, 'operate_live') then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  select * into live from public.meeting_live_state where meeting_id = m.id;
  if m.status <> 'published' or live.status = 'finished' then
    raise exception 'Meeting not live' using errcode = 'CU203';
  end if;
  if length(body) not between 1 and 80 then raise exception 'Invalid message'; end if;
  if p_target not in ('stage', 'all', 'team')
    or (p_target = 'team') <> (p_team is not null)
    or (p_target = 'team' and not exists (
      select 1 from private.live_message_teams(m.id) t where t.id = p_team)) then
    raise exception 'Invalid target';
  end if;
  if p_target = 'stage' then
    update public.live_messages set cleared_at = clock_timestamp()
    where meeting_id = m.id and target = 'stage' and cleared_at is null;
  end if;
  insert into public.live_messages (org_id, meeting_id, target, team_id, body, created_by)
  values (m.org_id, m.id, p_target, p_team, body, auth.uid())
  returning id into created;
  if p_target = 'stage' then
    update public.meeting_live_state set message_version = message_version + 1
    where meeting_id = m.id;
    return created;
  end if;
  select coalesce((select name from public.teams where id = p_team), 'Todos los equipos')
  into label;
  insert into public.assignment_notifications
    (org_id, user_id, meeting_id, assignment_id, kind, payload_json)
  select m.org_id, x.user_id, m.id, null::uuid, 'live_message',
    jsonb_build_object('title', coalesce(r.title, m.title),
      'date', coalesce(r.local_date, m.date)::text, 'message', body,
      'audience', label, 'messageId', created)
  from (
    select pr.user_id
    from public.assignments a
    left join public.meeting_required_positions p on p.id = a.position_id
    left join public.meeting_blocks b on b.id = a.block_id
    join public.profiles pr
      on pr.person_id = a.person_id and pr.org_id = m.org_id and pr.approved_at is not null
    join public.memberships ms
      on ms.org_id = m.org_id and ms.user_id = pr.user_id and ms.status = 'approved'
    where a.meeting_id = m.id and a.replaced_by_id is null and a.status <> 'unavailable'
      and (p_team is null or coalesce(p.team_id, a.team_id, b.team_id) = p_team)
    union
    -- «Todos los equipos» is every team of this meeting, not of the church.
    select l.user_id from private.live_message_leads(m.id) l
    where case when p_team is null then l.takes_part else l.team_id = p_team end
  ) x
  left join public.meeting_revisions r on r.id = m.published_revision_id
  where x.user_id is distinct from auth.uid();
  return created;
end
$$;
revoke all on function public.send_live_message(uuid, text, uuid, text) from public, anon;
grant execute on function public.send_live_message(uuid, text, uuid, text) to authenticated;
