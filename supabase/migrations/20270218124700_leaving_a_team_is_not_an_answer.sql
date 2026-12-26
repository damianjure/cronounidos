-- Taking someone out of a team frees their future posts by writing 'unavailable',
-- the status that means "this post is open" everywhere. Inicio, Historial and
-- Reportes read it as the person's own answer: «no puede». The post stays open as
-- before; these reads now also say why. Read only: no row changes, so the
-- removals already done are told right too, and every audience stays the same.
--   * get_meeting_staffing, get_block_staffing and team_stepped_down add `leftTeam`.
--   * admin_report no longer counts those posts as answered «No puede».
--   * action_history drops the automatic 'changed' row that said the author
--     marked the person as «no puede», and the one a later replacement writes
--     without changing the answer; 'removed_from_team' stays.
--   * The notice to whoever covers the post carries `leftTeam`. For that,
--     remove_team_member writes the event before the update that fires it.
-- A mail about it still says «no puede»: its worker refuses unknown fields, so
-- that one needs the code first.
-- Reversa: put back the previous bodies and drop private.left_with_team.

-- remove_team_member writes the post and its event in one transaction, so both
-- carry the same instant. Once the person answers something else, responded_at
-- moves away from it.
create or replace function private.left_with_team(p_assignment uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.assignments a
    join public.assignment_events e on e.assignment_id = a.id and e.org_id = a.org_id
    where a.id = p_assignment and a.status = 'unavailable'
      and e.event = 'removed_from_team' and e.at = a.responded_at)
$$;
revoke all on function private.left_with_team(uuid) from public, anon, authenticated;

do $migration$
declare r record; definition text; times integer;
begin
  for r in select * from (values
    ('public.get_meeting_staffing(uuid)',
      $a$'respondedAt',a.responded_at,'note',a.manager_note)$a$,
      $a$'respondedAt',a.responded_at,'leftTeam',private.left_with_team(a.id),'note',a.manager_note)$a$),
    ('public.get_meeting_staffing(uuid)',
      $a$'replaced',a.replaced_by_id is not null,$a$,
      $a$'leftTeam',private.left_with_team(a.id),'replaced',a.replaced_by_id is not null,$a$),
    ('public.team_stepped_down(uuid,uuid,uuid)',
      $a$'roleName', ro.name)$a$,
      $a$'roleName', ro.name, 'leftTeam', private.left_with_team(a.id))$a$),
    ('public.admin_report(uuid,date,date)',
      $a$and a.replaced_by_id is null
    group by a.person_id$a$,
      $a$and a.replaced_by_id is null
      and not (a.status = 'unavailable' and private.left_with_team(a.id))
    group by a.person_id$a$),
    ('public.action_history(uuid,uuid,text,uuid,timestamptz,timestamptz,integer,integer)',
      $a$left join public.people pe on pe.org_id = a.org_id and pe.id = a.person_id
     where e.org_id = p_org$a$,
      $a$left join public.people pe on pe.org_id = a.org_id and pe.id = a.person_id
     where e.org_id = p_org
       and not (e.event = 'changed' and exists (
         select 1 from public.assignment_events gone
          where gone.assignment_id = e.assignment_id and gone.org_id = e.org_id
            and gone.event = 'removed_from_team'
            and (gone.at = e.at or (gone.at < e.at
              and e.details_json->>'status' = 'unavailable'
              and e.details_json->>'previous_status' = 'unavailable'))))$a$),
    ('public.get_block_staffing(uuid)',
      $a$'status',a.status,'replaces'$a$,
      $a$'status',a.status,'leftTeam',private.left_with_team(a.id),'replaces'$a$),
    ('public.remove_team_member(uuid,uuid,uuid)',
      $a$    update public.assignments set status = 'unavailable', responded_at = now() where id = a.id;
    insert into public.assignment_events(org_id, assignment_id, event, actor_user_id, details_json)
    values (p_org, a.id, 'removed_from_team', auth.uid(), jsonb_build_object('team_id', p_team));
$a$,
      $a$    insert into public.assignment_events(org_id, assignment_id, event, actor_user_id, details_json)
    values (p_org, a.id, 'removed_from_team', auth.uid(), jsonb_build_object('team_id', p_team));
    update public.assignments set status = 'unavailable', responded_at = now() where id = a.id;
$a$),
    ('private.notify_unavailable_response()',
      $a$'{}'::jsonb)
  from private.planner_notice_payload$a$,
      $a$'{}'::jsonb)
    || case when private.left_with_team(new.id) then jsonb_build_object('leftTeam', true) else '{}'::jsonb end
  from private.planner_notice_payload$a$)
  ) as v(fn, old_text, new_text)
  loop
    definition := pg_catalog.pg_get_functiondef(r.fn::regprocedure);
    -- Already applied: running it again changes nothing.
    if position(r.new_text in definition) > 0 then continue; end if;
    times := (length(definition) - length(replace(definition, r.old_text, ''))) / length(r.old_text);
    if times <> 1 then
      raise exception '%: expected the text once, found %', r.fn, times;
    end if;
    execute replace(definition, r.old_text, r.new_text);
  end loop;
end
$migration$;
