-- Tanda 4, after the RLS review. Taking someone off a team, or a team off a
-- rehearsal, also leaves their post as «No puedo»: that must not let them hand
-- it over. And the approval notice speaks of the published plan, never a draft.
create function private.can_hand_over(p_assignment uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.assignments a
    join public.meeting_required_positions p on p.id = a.position_id
    join public.team_memberships tm on tm.team_id = p.team_id
      and tm.org_id = a.org_id and tm.person_id = a.person_id
    join public.people pe on pe.id = a.person_id and pe.active
    where a.id = p_assignment and not exists (
      select 1 from public.rehearsal_invitations i
      where i.meeting_id = a.meeting_id and i.team_id = p.team_id
        and i.status = 'withdrawn'))
$$;
revoke all on function private.can_hand_over(uuid) from public, anon, authenticated;

do $do$
declare r record; fid oid; def text; patched text;
begin
  for r in select * from (values
    ('public', 'request_swap',
      $a$or a.replaced_by_id is not null then$a$,
      $a$or a.replaced_by_id is not null
    or (a.status = 'unavailable' and not private.can_hand_over(a.id)) then$a$),
    ('public', 'decide_swap',
      $a$or a.replaced_by_id is not null$a$,
      $a$or a.replaced_by_id is not null
    or (a.status = 'unavailable' and not private.can_hand_over(a.id))$a$),
    ('public', 'swap_candidates',
      $a$and pe.id <> a.person_id$a$,
      $a$and pe.id <> a.person_id
    and (a.status <> 'unavailable' or private.can_hand_over(a.id))$a$),
    ('public', 'decide_swap',
      $a$        where id = r.proposed_person_id))
  from private.planner_notice_payload(r.assignment_id) p;$a$,
      $a$        where id = r.proposed_person_id),
      'title', coalesce(v.title, m.title),
      'date', coalesce(v.local_date, m.date)::text,
      'time', to_char(coalesce(v.start_local_time, m.start_local_time), 'HH24:MI'))
  from private.planner_notice_payload(r.assignment_id) p
  left join public.meeting_revisions v on v.id = m.published_revision_id;$a$)
  ) as v(sch, fname, old_text, new_text)
  loop
    select p.oid into fid from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname = r.sch and p.proname = r.fname;
    if fid is null then raise exception '%.%: function not found', r.sch, r.fname; end if;
    def := pg_catalog.pg_get_functiondef(fid);
    patched := replace(def, r.old_text, r.new_text);
    if patched = def then raise exception '%.%: anchor not found', r.sch, r.fname; end if;
    execute patched;
  end loop;
end
$do$;
