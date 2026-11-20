-- T6 / F1-18 · An invitation offer is never repeated for the same person and team.
--
-- Owner decision (19/11/2026, option A): when a person already has a pending
-- offer from a team, a second one is not created and the inviter is told «Ya hay
-- una oferta pendiente para esta persona». Answering an offer closes the other
-- pending ones of the same person and team.
--  * respond_invitation_offer: after the answer, the other pending offers of
--    that person (org + team) are closed: rejecting rejects them (the person said
--    no to the team); accepting cancels them (they are superseded). Concurrent
--    answers to two offers of the same team lock the group in id order first, so
--    there is no lock-order deadlock.
--  * redeem_member_link: with a pending, unexpired offer of that team the link is
--    not consumed: {joined:false, reason:'offer_pending'}.
--  * private.create_offers_for_request: skips a team the account already has a
--    pending offer for.
-- Additive: functions are re-created from their CURRENT text (pg_get_functiondef)
-- so parameters, security definer, search_path, owner and grants stay as they
-- are; every replacement must apply exactly once (one function with that name
-- and argument count, one occurrence of the anchor) or the migration fails.
-- The history says «Rechazada» through the app (no data change needed).

do $do$
declare r record; fid oid; def text; patched text;
begin
  for r in select * from (values
    ('public', 'respond_invitation_offer', 2,
      $a$  select * into o from public.invitation_team_offers where id = p_offer for update;
$a$,
      $a$  perform 1 from public.invitation_team_offers g
    where g.user_id = auth.uid()
      and (g.org_id, g.team_id) = (select x.org_id, x.team_id from public.invitation_team_offers x where x.id = p_offer)
    order by g.id for update;
  select * into o from public.invitation_team_offers where id = p_offer for update;
$a$),
    ('public', 'respond_invitation_offer', 2,
      $a$    update public.invitation_team_offers set status = 'rejected', responded_by = auth.uid(), responded_at = now() where id = o.id;
$a$,
      $a$    update public.invitation_team_offers set status = 'rejected', responded_by = auth.uid(), responded_at = now() where id = o.id;
    update public.invitation_team_offers set status = 'rejected', responded_by = auth.uid(), responded_at = now()
     where user_id = o.user_id and org_id = o.org_id and team_id = o.team_id and status = 'pending' and id <> o.id;
$a$),
    ('public', 'respond_invitation_offer', 2,
      $a$  update public.invitation_team_offers set status = 'accepted', responded_by = auth.uid(), responded_at = now() where id = o.id;
$a$,
      $a$  update public.invitation_team_offers set status = 'accepted', responded_by = auth.uid(), responded_at = now() where id = o.id;
  update public.invitation_team_offers set status = 'cancelled'
   where user_id = o.user_id and org_id = o.org_id and team_id = o.team_id and status = 'pending' and id <> o.id;
$a$),
    ('public', 'redeem_member_link', 1,
      $a$  v_person := prof.person_id;
$a$,
      $a$  if exists(select 1 from public.invitation_team_offers
                 where user_id = auth.uid() and org_id = l.org_id and team_id = l.team_id
                   and status = 'pending' and expires_at > now()) then
    return jsonb_build_object('joined', false, 'reason', 'offer_pending');
  end if;

  v_person := prof.person_id;
$a$),
    ('private', 'create_offers_for_request', 1,
      $a$  from jsonb_array_elements(r.area_levels) e
$a$,
      $a$  from jsonb_array_elements(r.area_levels) e
  where not exists(
    select 1 from public.invitation_team_offers p
     where p.user_id = r.user_id and p.org_id = r.org_id and p.team_id = (e ->> 'team')::uuid
       and p.status = 'pending' and p.expires_at > now())
$a$)
  ) as v(sch, fname, nargs, old_text, new_text)
  loop
    select p.oid into fid from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname = r.sch and p.proname = r.fname and p.pronargs = r.nargs;
    if fid is null then raise exception '%.%: function not found', r.sch, r.fname; end if;
    def := pg_catalog.pg_get_functiondef(fid);
    if (length(def) - length(replace(def, r.old_text, ''))) <> length(r.old_text) then
      raise exception '%.%: anchor must appear exactly once (%)', r.sch, r.fname, left(r.old_text, 40);
    end if;
    patched := replace(def, r.old_text, r.new_text);
    execute patched;
  end loop;
end
$do$;

-- T6 / F2-14 · The daily reminder counts «today» in Buenos Aires, like its
-- sister functions (send_unsure_reminders and the task reminders), not in UTC.
-- The body moves to private.send_assignment_reminders(p_now) so a test can fix the
-- clock; the job keeps calling the same name with no argument.
do $do$
declare fid oid; def text; patched text;
begin
  select p.oid into fid from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.proname = 'send_assignment_reminders' and p.pronargs = 0;
  if fid is null then raise exception 'private.send_assignment_reminders: function not found'; end if;
  def := pg_catalog.pg_get_functiondef(fid);
  -- The patched text becomes the timestamp-taking function...
  patched := replace(def, 'FUNCTION private.send_assignment_reminders()', 'FUNCTION private.send_assignment_reminders(p_now timestamp with time zone)');
  if patched = def then raise exception 'send_assignment_reminders: header not found'; end if;
  def := patched;
  patched := replace(def, 'between current_date and current_date + 3',
    'between (p_now at time zone ''America/Argentina/Buenos_Aires'')::date and (p_now at time zone ''America/Argentina/Buenos_Aires'')::date + 3');
  if patched = def then raise exception 'send_assignment_reminders: current_date anchor not found'; end if;
  def := patched;
  patched := replace(def, 'now() + interval ''24 hours''', 'p_now + interval ''24 hours''');
  if patched = def then raise exception 'send_assignment_reminders: 24 h anchor not found'; end if;
  execute patched;
end
$do$;
revoke all on function private.send_assignment_reminders(timestamptz) from public, anon, authenticated;

-- ...and the original function, same name and signature, delegates to it.
create or replace function private.send_assignment_reminders()
returns integer language sql security definer set search_path = '' as $$
  select private.send_assignment_reminders(now())
$$;
