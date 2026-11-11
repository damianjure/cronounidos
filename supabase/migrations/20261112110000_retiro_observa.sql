-- V2 stage 2 · «Observa» (level viewer) is retired.
-- 1. Existing viewer rows become Integrante (collaborator), as the owner decided.
--    A viewer held no permission, and a collaborator starts with none either (the
--    per-team switches are retired in a later migration without conversion), so
--    the conversion grants nothing by itself. Who granted the row is kept.
--    (Programa viewers are the exception, see below.)
-- 2. Pending access requests that carry a viewer level are rewritten the same way.
-- 3. The value leaves every validation. The functions below were patched by
--    several earlier migrations, so their live definition is rewritten in place
--    (the same technique as 20261103091600) and the change is asserted.

-- Exception: in Programa an Integrante is not harmless (it carries plan and
-- edit_schedule, among others), so a Programa viewer would GAIN permissions.
-- Those rows are removed instead of converted: the person keeps the account and
-- read_agenda, loses only the empty «Solo ve» label, and Administración or the
-- Responsable de Programa can name them Integrante on purpose. (Owner to confirm.)
delete from public.area_roles a using public.teams t
  where a.level = 'viewer' and t.org_id = a.org_id and t.id = a.team_id and t.area_key = 'program';

update public.area_roles set level = 'collaborator', updated_at = now() where level = 'viewer';

-- Pending requests: the same exception, a Programa viewer level is dropped.
update public.directory_access_requests r
set area_levels = (
  select coalesce(jsonb_agg(e.value order by e.ord), '[]'::jsonb)
  from jsonb_array_elements(r.area_levels) with ordinality e(value, ord)
  where not (e.value ->> 'level' = 'viewer' and exists(
    select 1 from public.teams t where t.org_id = r.org_id and t.id = (e.value ->> 'team')::uuid and t.area_key = 'program')))
where r.area_levels @> '[{"level":"viewer"}]'::jsonb;

update public.directory_access_requests r
set area_levels = (
  select coalesce(jsonb_agg(case when e.value ->> 'level' = 'viewer'
      then jsonb_set(e.value, '{level}', '"collaborator"') else e.value end order by e.ord), '[]'::jsonb)
  from jsonb_array_elements(r.area_levels) with ordinality e(value, ord))
where r.area_levels @> '[{"level":"viewer"}]'::jsonb;

alter table public.area_roles drop constraint if exists area_roles_level_check;
alter table public.area_roles add constraint area_roles_level_check
  check (level in ('responsible', 'collaborator'));

do $$
declare spec record; def text; patched text;
begin
  for spec in select * from (values
      ('private.save_member_access_core(uuid,uuid,uuid,text,jsonb,uuid)', $q$('responsible','collaborator','viewer')$q$, $r$('responsible','collaborator')$r$),
      ('private.valid_area_levels(jsonb)', $q$('responsible','collaborator','viewer')$q$, $r$('responsible','collaborator')$r$),
      ('public.create_directory_person(uuid,uuid,jsonb)', $q$('responsible','collaborator','viewer')$q$, $r$('responsible','collaborator')$r$),
      ('public.save_area_member(uuid,uuid,text)', $q$('collaborator', 'viewer')$q$, $r$('collaborator')$r$)
    ) v(fn, old_text, new_text) loop
    def := pg_get_functiondef(spec.fn::regprocedure);
    patched := replace(def, spec.old_text, spec.new_text);
    if patched = def then raise exception 'retiro_observa: % no contiene %', spec.fn, spec.old_text; end if;
    execute patched;
  end loop;
end $$;
