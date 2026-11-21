-- T6 / F1-18 · An invitation offer is never repeated for the same person, team
-- and level.
--
-- Owner decisions (19/11/2026 option A, refined 20/11/2026): when a person
-- already has a pending offer from a team at a level, a second one of that same
-- team AND level is not created and the inviter is told «Ya hay una oferta
-- pendiente para esta persona». Answering an offer closes only its real
-- duplicates: the same person, the same team and the same level. Offers of
-- another team, or of the same team at another level, stay pending.
--  * private.close_duplicate_offers(offer, accepted): closes those duplicates
--    (rejecting rejects them, the person said no to the team; accepting cancels
--    them, they are superseded) and tells whoever created each closed offer, once
--    per creator, with an «invitation_superseded» notice (person, team, outcome: «rejected» or neutral «closed»;
--    nothing the history does not already show). Whoever created the answered
--    offer already gets the usual accepted/rejected notice, so is not told twice.
--  * respond_invitation_offer: calls it after the answer. Concurrent answers to
--    two offers of the same team and level lock the group in id order first, so
--    there is no lock-order deadlock.
--  * redeem_member_link: with a pending, unexpired offer of that team at the
--    link's level (collaborator) the link is not consumed:
--    {joined:false, reason:'offer_pending'}. Another level does not block.
--  * private.create_offers_for_request: skips a team and level the account
--    already has a pending offer for.
-- Additive: functions are re-created from their CURRENT text (pg_get_functiondef)
-- so parameters, security definer, search_path, owner and grants stay as they
-- are; every replacement must apply exactly once (one function with that name
-- and argument count, one occurrence of the anchor) or the migration fails.
-- The history says «Rechazada» through the app (no data change needed).

create function private.close_duplicate_offers(p_offer uuid, p_accepted boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare o public.invitation_team_offers; c record; v_team text; v_who text;
begin
  select * into o from public.invitation_team_offers where id = p_offer;
  if not found then return; end if;
  select name into v_team from public.teams where id = o.team_id and org_id = o.org_id;
  -- The same name the history shows: the offer's person.
  select btrim(pe.first_name || ' ' || coalesce(pe.last_name, '')) into v_who
    from public.people pe where pe.id = o.person_id and pe.org_id = o.org_id;
  v_who := coalesce(v_who, 'Una persona');
  for c in
    with closed as (
      update public.invitation_team_offers d
         set status = case when p_accepted then 'cancelled' else 'rejected' end,
             responded_by = case when p_accepted then d.responded_by else auth.uid() end,
             responded_at = case when p_accepted then d.responded_at else now() end
       where d.user_id = o.user_id and d.org_id = o.org_id and d.team_id = o.team_id
         and d.level = o.level and d.status = 'pending' and d.id <> o.id
       returning d.created_by)
    select distinct created_by from closed
  loop
    if c.created_by is distinct from auth.uid() and c.created_by is distinct from o.created_by then
      insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
      values (o.org_id, c.created_by, null, 'invitation_superseded',
              jsonb_build_object('title', 'Invitación a ' || coalesce(v_team, 'un equipo'),
                                 'date', to_char(current_date, 'YYYY-MM-DD'),
                                 'person', v_who, 'team', v_team,
                                 'outcome', case when p_accepted then 'closed' else 'rejected' end));
    end if;
  end loop;
end $$;
revoke all on function private.close_duplicate_offers(uuid, boolean) from public, anon, authenticated;

do $do$
declare r record; fid oid; def text; patched text;
begin
  for r in select * from (values
    ('public', 'respond_invitation_offer', 2,
      $a$  select * into o from public.invitation_team_offers where id = p_offer for update;
$a$,
      $a$  perform 1 from public.invitation_team_offers g
    where g.user_id = auth.uid()
      and (g.org_id, g.team_id, g.level) = (select x.org_id, x.team_id, x.level from public.invitation_team_offers x where x.id = p_offer)
    order by g.id for update;
  select * into o from public.invitation_team_offers where id = p_offer for update;
$a$),
    ('public', 'respond_invitation_offer', 2,
      $a$    update public.invitation_team_offers set status = 'rejected', responded_by = auth.uid(), responded_at = now() where id = o.id;
$a$,
      $a$    update public.invitation_team_offers set status = 'rejected', responded_by = auth.uid(), responded_at = now() where id = o.id;
    perform private.close_duplicate_offers(o.id, false);
$a$),
    ('public', 'respond_invitation_offer', 2,
      $a$  update public.invitation_team_offers set status = 'accepted', responded_by = auth.uid(), responded_at = now() where id = o.id;
$a$,
      $a$  update public.invitation_team_offers set status = 'accepted', responded_by = auth.uid(), responded_at = now() where id = o.id;
  perform private.close_duplicate_offers(o.id, true);
$a$),
    ('public', 'redeem_member_link', 1,
      $a$  v_person := prof.person_id;
$a$,
      $a$  if exists(select 1 from public.invitation_team_offers
                 where user_id = auth.uid() and org_id = l.org_id and team_id = l.team_id
                   and level = 'collaborator' and status = 'pending' and expires_at > now()) then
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
       and p.level = (e ->> 'level') and p.status = 'pending' and p.expires_at > now())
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
declare fid oid; def text; patched text; a record;
begin
  select p.oid into fid from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.proname = 'send_assignment_reminders' and p.pronargs = 0;
  if fid is null then raise exception 'private.send_assignment_reminders: function not found'; end if;
  def := pg_catalog.pg_get_functiondef(fid);
  -- Every anchor must appear exactly once, or the migration fails.
  for a in select * from (values
    ('FUNCTION private.send_assignment_reminders()'),
    ('between current_date and current_date + 3'),
    ('now() + interval ''24 hours''')) as x(t)
  loop
    if (length(def) - length(replace(def, a.t, ''))) <> length(a.t) then
      raise exception 'send_assignment_reminders: anchor must appear exactly once (%)', a.t;
    end if;
  end loop;
  -- The patched text becomes the timestamp-taking function...
  patched := replace(def, 'FUNCTION private.send_assignment_reminders()', 'FUNCTION private.send_assignment_reminders(p_now timestamp with time zone)');
  patched := replace(patched, 'between current_date and current_date + 3',
    'between (p_now at time zone ''America/Argentina/Buenos_Aires'')::date and (p_now at time zone ''America/Argentina/Buenos_Aires'')::date + 3');
  patched := replace(patched, 'now() + interval ''24 hours''', 'p_now + interval ''24 hours''');
  execute patched;
end
$do$;
revoke all on function private.send_assignment_reminders(timestamptz) from public, anon, authenticated;

-- ...and the original function, same name and signature, delegates to it.
create or replace function private.send_assignment_reminders()
returns integer language sql security definer set search_path = '' as $$
  select private.send_assignment_reminders(now())
$$;
