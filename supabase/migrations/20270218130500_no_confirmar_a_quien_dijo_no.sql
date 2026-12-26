-- «Puedo» for the day, then «No puedo» to a post of that team in that meeting:
-- only the day's answer was read, so the person was confirmed again when
-- assigned there (confirm_if_available) or when the date moved and came back
-- (reset_confirmations_on_date_change), and whoever asks read «Dijo que puede»
-- (ask_states). private.declined_in_meeting is that one rule for the three:
-- the decline stands until they say «Puedo» for the day again (an answer to
-- the team or an offered day).
--
-- An «unavailable» the person did not say is not a decline, told apart with
-- what is already stored: leaving the team (20270218124700), a replacement
-- asked for by somebody else, and a team taken off a rehearsal (the withdrawal
-- is logged between the change of the post and its time). Anything else counts
-- as a decline, which only leaves the row pending.
--
-- confirm_if_available: body of 20261115090000 with the date condition of
-- 20270123100000 and the «Sí, voy a servir» of 20270218125400, plus that
-- check. That «Sí» still confirms by itself: private.lead_serves already drops
-- it after a declined post. The other two functions are patched in place, so
-- every earlier patch stays. No stored row changes. Reverse: recreate the three
-- functions without the call and
--   drop function private.declined_in_meeting(uuid, uuid, uuid, date);

create or replace function private.declined_in_meeting(p_meeting uuid, p_team uuid, p_person uuid, p_day date)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.assignments a
    where a.meeting_id = p_meeting and a.person_id = p_person and a.status = 'unavailable'
      and private.assignment_team(a.id) = p_team
      and not private.left_with_team(a.id)
      and not exists (
        select 1 from public.live_replacements l
        where l.assignment_id = a.id and l.status not in ('cancelled', 'returned')
          and not exists (select 1 from public.profiles pr
            where pr.user_id = l.requested_by and pr.person_id = a.person_id))
      and not exists (
        select 1 from public.rehearsal_invitation_events e
        where e.meeting_id = a.meeting_id and e.team_id = p_team and e.event = 'withdrawn'
          and e.at <= a.responded_at
          and e.at >= (select max(v.at) from public.assignment_events v
            where v.assignment_id = a.id and v.event = 'changed'
              and v.details_json->>'status' = 'unavailable'))
      and not exists (
        select 1 from private.availability_requests r
        where r.team_id = p_team and r.person_id = p_person
          and r.date = p_day and r.response = 'can'
          and r.responded_at > a.responded_at)
      and not exists (
        select 1 from private.person_offered_days o
        where o.org_id = a.org_id and o.person_id = p_person
          and o.day = p_day and o.created_at > a.responded_at))
$$;
revoke all on function private.declined_in_meeting(uuid, uuid, uuid, date) from public, anon, authenticated;

create or replace function private.confirm_if_available()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  team uuid;
  meeting_date date;
begin
  if new.status <> 'pending' then return new; end if;
  select coalesce(
    (select p.team_id from public.meeting_required_positions p where p.id = new.position_id),
    (select b.team_id from public.meeting_blocks b where b.id = new.block_id))
  into team;
  meeting_date := private.meeting_day(new.meeting_id);
  if team is not null and meeting_date is not null
    and exists (select 1 from public.meetings m where m.id = new.meeting_id and m.date = meeting_date)
    and not exists (
      select 1 from public.person_unavailability u
      where u.org_id = new.org_id and u.person_id = new.person_id
        and meeting_date between u.starts_on and u.ends_on)
    and (coalesce(private.lead_serves(new.meeting_id, team, new.person_id), false)
      or (exists (
          select 1 from private.availability_requests r
          where r.team_id = team and r.person_id = new.person_id
            and r.date = meeting_date and r.response = 'can')
        and not private.declined_in_meeting(new.meeting_id, team, new.person_id, meeting_date))) then
    new.status := 'confirmed';
    new.responded_at := clock_timestamp();
  end if;
  return new;
end
$$;
revoke all on function private.confirm_if_available() from public, anon, authenticated;

-- Running it again leaves the patched functions as they are.
do $$
declare
  r record;
  d text;
begin
  for r in select * from (values
    ('private.reset_confirmations_on_date_change()',
      $a$and r.response = 'can'$a$,
      $a$and r.response = 'can'
          and not private.declined_in_meeting(new.id, r.team_id, r.person_id, new.date)$a$),
    ('private.ask_states(uuid)',
      $a$and r.response = 'can')$a$,
      $a$and r.response = 'can'
          and not private.declined_in_meeting(a.meeting_id, r.team_id, r.person_id, r.date))$a$)
  ) as t(signature, anchor, replacement) loop
    d := pg_get_functiondef(r.signature::regprocedure);
    continue when d ~ 'declined_in_meeting';
    if length(d) - length(replace(d, r.anchor, '')) <> length(r.anchor) then
      raise exception '% patch did not apply', r.signature;
    end if;
    execute replace(d, r.anchor, r.replacement);
  end loop;
end $$;
