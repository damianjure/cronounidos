-- The month keeps the meetings that already finished (owner, 26/12/2026).
--
-- public.calendar_overview dropped them, so a day went blank as soon as its
-- meeting was closed. Now:
--   1. Finished meetings of the asked range are listed, and each row says
--      `finished`. Only that range: the history does not weigh on every visit.
--      «upcoming» still lists only what has not finished.
--   2. A row already over says in `served` the role and team the caller had
--      confirmed in it, or null. Only their own assignment, with the same rule
--      as private.notice_visible_assignments: current, and in the published
--      program. A member cannot work this out through RLS, because
--      block_assignment_links is not readable for them.
-- Who sees a meeting does not change: the audience conditions (plan,
-- Producción, who serves in it, who leads a team, Pastor and the rehearsal
-- rule) are the same ones it had before finishing, and the coverage figures
-- keep their scope. Cancelled meetings stay out.
--
-- Patched in place, not rewritten: 20270218120300 added error codes to the live
-- definition that a copy of 20270102100300 would lose. Signature and grants
-- unchanged. No stored data changes.
--
-- Goes after the app: the new version treats a missing `finished` as false,
-- while the previous one would ask for people in a meeting finished today.
--
-- Reversal: the same four replacements, the other way round.
do $migration$
declare
  fid regprocedure := 'public.calendar_overview(uuid,date,date)'::regprocedure;
  def text := pg_catalog.pg_get_functiondef(fid);
  r record;
begin
  if def ~ 'not finished' then return; end if;
  for r in select * from (values
    ($a$m.status not in ('finished','cancelled')$a$,
     $a$m.status<>'cancelled'
      and (m.status<>'finished' or (coalesce(r.local_date,m.date)>=p_from and coalesce(r.local_date,m.date)<p_to))$a$),
    ($a$m.published_revision_id is null draft,$a$,
     $a$m.published_revision_id is null draft,
      m.status='finished' finished,
      case when m.published_revision_id is not null
        and (m.status='finished' or coalesce(r.local_date,m.date)<today)
        and coalesce(r.local_date,m.date)>=p_from and coalesce(r.local_date,m.date)<p_to
      then (
        select jsonb_build_object('role',own_role.name,'team',own_team.name)
        from public.assignments own
        left join public.meeting_required_positions own_position on own_position.id=own.position_id
        left join public.meeting_blocks anchor on anchor.id=own.block_id
        left join public.teams own_team on own_team.id=coalesce(own_position.team_id,own.team_id,anchor.team_id)
        left join public.roles own_role on own_role.id=coalesce(own_position.role_id,own.role_id)
        where own.meeting_id=m.id and own.replaced_by_id is null and own.status='confirmed'
          and private.my_person(own.org_id,own.person_id)
          and (own.position_id is not null or exists(
            select 1 from public.meeting_blocks b
            where b.revision_id=m.published_revision_id
              and (b.id=own.block_id or exists(
                select 1 from public.block_assignment_links l
                where l.block_id=b.id and l.assignment_id=own.id))))
        order by own.position_id is null,own.id limit 1
      ) end served,$a$),
    ($a$select id,meeting_day,jsonb_build_object('id',id,$a$,
     $a$select id,meeting_day,finished,jsonb_build_object('id',id,'finished',finished,'served',served,$a$),
    ($a$from projected where meeting_day>=today order by$a$,
     $a$from projected where meeting_day>=today and not finished order by$a$)
  ) v(old_text, new_text)
  loop
    if (length(def) - length(replace(def, r.old_text, ''))) <> length(r.old_text) then
      raise exception 'calendar_overview: anchor not found once (%)', left(r.old_text, 40);
    end if;
    def := replace(def, r.old_text, r.new_text);
  end loop;
  execute def;
end
$migration$;
