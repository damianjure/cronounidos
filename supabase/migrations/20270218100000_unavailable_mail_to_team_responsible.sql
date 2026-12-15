-- «Alguien se bajó» by mail: only the Responsable of the person's team hears it
-- (owner decision, 15/12/2026). It used to reach everyone in
-- private.planner_recipients (Administración, Coordinación and every assigner),
-- seven people in practice. The in-app notice and the other notice kinds keep
-- their audience; whoever asked a question hears the answer by mail as before.
-- Additive: assignment_email_content is rewritten from its current definition.
do $migration$
declare
  definition text;
  recipient text := 'exists(select 1 from private.planner_recipients(q.org_id,coalesce(p.team_id,a.team_id,blk.team_id),null) x where x.user_id=q.user_id)';
  responsible text := 'exists(select 1 from public.area_roles ar join public.teams tm on tm.org_id=ar.org_id and tm.id=ar.team_id
        where ar.org_id=q.org_id and ar.team_id=coalesce(p.team_id,a.team_id,blk.team_id) and ar.user_id=q.user_id
          and ar.level=''responsible'' and tm.active)';
begin
  definition = pg_catalog.pg_get_functiondef('private.assignment_email_content(private.assignment_email_outbox)'::regprocedure);
  if (length(definition) - length(replace(definition, recipient, ''))) <> length(recipient) then
    raise exception 'assignment_email_content recipient check not found exactly once';
  end if;
  -- Both must hold: a valid planner recipient (approved member, grant intact) AND the team's Responsable.
  execute replace(definition, recipient, '(' || recipient || ' and ' || responsible || ')');
end
$migration$;
