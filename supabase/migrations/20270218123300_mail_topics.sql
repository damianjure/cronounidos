-- Avisos tanda 2 (S6-S8 of odd/tasks/avisos-tanda-2.md): Mi cuenta ›
-- Notificaciones goes from a list by kind to three switches. The database stores
-- the switch, not the list of kinds behind it, so a kind registered later obeys
-- a switch turned off before.
--   * topic_mine     «Lo que me toca»
--   * topic_asks     «Pedidos y respuestas»
--   * topic_summary  «Resúmenes»
-- A migration that registers a kind a person can mute adds it to
-- private.mail_topic (tests/integration/mail-topics.test.ts fails otherwise).
-- Muting one kind through set_my_mail_muted keeps working. Account and security
-- mail has no switch. Not applied anywhere yet. Safe to run again.

create or replace function private.mail_topic(p_kind text) returns text
language sql immutable set search_path='' as $$
 select case
  when p_kind in('assigned','schedule_changed','removed','meeting_cancelled','meeting_reminder','team_published') then 'topic_mine'
  when p_kind in('availability_asked','assignment_no_answer','days','request','feedback_requested',
   'planner_unavailable_response','invitation_expired','review') then 'topic_asks'
  when p_kind in('week') then 'topic_summary' end
$$;
revoke all on function private.mail_topic(text) from public,anon,authenticated;

-- 20270218122100, plus the switch of the kind.
create or replace function private.mail_muted(p_user uuid,p_kind text) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select p_kind=any(m.muted) or coalesce(private.mail_topic(p_kind)=any(m.muted),false)
  from private.mail_preferences m where m.user_id=p_user),false)
$$;
revoke all on function private.mail_muted(uuid,text) from public,anon,authenticated;

-- 20270218122200, plus the three switches.
create or replace function private.mutable_mail_kinds() returns text[]
language sql stable security definer set search_path='' as $$
 select array['topic_mine','topic_asks','topic_summary',
  'assigned','schedule_changed','removed','meeting_cancelled','availability_asked',
  'planner_unavailable_response','feedback_requested']::text[]
  ||coalesce((select array_agg(k.kind order by k.kind) from private.mail_kinds k where k.class<>'account'),'{}')
$$;
revoke all on function private.mutable_mail_kinds() from public,anon,authenticated;
