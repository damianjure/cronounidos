-- Role test of /mi-area (05/12/2026). Additive: patches the live definitions.
--
-- 1. canClose offered Coordinacion «Listo · Coordinación» on a task nobody
--    closes, which set_area_task_done refuses (A35: a designated responsible
--    without an account). The screen now follows the database rule.
-- 2. A takeover proposal could go to someone without an account, who can never
--    answer. propose_task_responsible refuses it, and list_area_prep says who
--    may be proposed («proposable», only to whoever may propose) and who is
--    looking («me»).
do $$
declare definition text; patched text;
begin
  definition := pg_catalog.pg_get_functiondef('public.list_area_prep(uuid,uuid)'::regprocedure);

  patched := regexp_replace(definition,
    'or \(prod and not exists\(\s*select 1 from public\.area_task_assignees a\s*join public\.profiles pr on pr\.person_id = a\.person_id and pr\.org_id = t\.org_id\s*join public\.memberships ms on ms\.user_id = pr\.user_id and ms\.org_id = pr\.org_id and ms\.status = ''approved''\s*where a\.task_id = t\.id and a\.is_responsible\)\),',
    $new$or (prod and exists(
            select 1 from public.area_task_assignees a
            where a.task_id = t.id and a.is_responsible and not exists(
              select 1 from public.profiles pr
              join public.memberships ms on ms.user_id = pr.user_id and ms.org_id = pr.org_id and ms.status = 'approved'
              where pr.person_id = a.person_id and pr.org_id = t.org_id))),$new$);
  if patched = definition then raise exception 'list_area_prep: canClose not found'; end if;
  definition := patched;

  patched := regexp_replace(definition,
    '''meetingId'', m\.id, ''teamId'', p_team,',
    $new$'meetingId', m.id, 'teamId', p_team, 'me', me,
    'proposable', case when private.can_manage_faculties(m.org_id, p_team) then coalesce((
      select jsonb_agg(tm.person_id)
      from public.team_memberships tm
      join public.people p on p.id = tm.person_id and p.org_id = tm.org_id and p.active
      where tm.org_id = m.org_id and tm.team_id = p_team and exists(
        select 1 from public.profiles pr
        join public.memberships ms on ms.user_id = pr.user_id and ms.org_id = pr.org_id and ms.status = 'approved'
        where pr.person_id = tm.person_id and pr.org_id = tm.org_id and pr.approved_at is not null)), '[]'::jsonb) else '[]'::jsonb end,$new$);
  if patched = definition then raise exception 'list_area_prep: header not found'; end if;
  execute patched;

  definition := pg_catalog.pg_get_functiondef('public.propose_task_responsible(uuid,uuid)'::regprocedure);
  patched := regexp_replace(definition,
    '(raise exception ''Invalid person'';\s*end if;)',
    $new$\1
  if not exists(
    select 1 from public.profiles pr
    join public.memberships ms on ms.user_id = pr.user_id and ms.org_id = pr.org_id and ms.status = 'approved'
    where pr.person_id = p_person and pr.org_id = t.org_id and pr.approved_at is not null) then
    raise exception 'No account';
  end if;$new$);
  if patched = definition then raise exception 'propose_task_responsible: guard not found'; end if;
  execute patched;
end $$;
