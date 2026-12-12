-- Permissions audit 10/12/2026, stage 3b, follow-up of the RLS review (owner
-- approved 12/12/2026). Configuring the positions of a meeting asked for a plain
-- `edit_roles`, so the faculty «Editar funciones» of an Integrante de Programa
-- (an org-wide grant) still added, changed and removed positions of Música, Sonido
-- and any other team. The three places that ask it now use
-- private.can_edit_roles_in (20270121100000): configure_meeting_position,
-- adjust_meeting_position and the `configure` flag of get_meeting_staffing. The
-- `plan` check is unchanged. Patched in place, keeping the rest of each function.
--
-- Nobody is backfilled and no data changes.
--
-- Reversion: patch the same text back, `private.can(<org>,'edit_roles',<team>)`.

do $$
declare
  target record;
  def text;
begin
  for target in
    select * from (values
      ('public.configure_meeting_position(uuid,integer,uuid,uuid,public.position_priority,integer)', 'p_team'),
      ('public.adjust_meeting_position(uuid,integer,public.position_priority,boolean)', 'p.team_id'),
      ('public.get_meeting_staffing(uuid)', 't.id')
    ) as v(signature, team)
  loop
    def := pg_catalog.pg_get_functiondef(target.signature::regprocedure);
    if (length(def) - length(replace(def, format($q$private.can(m.org_id,'edit_roles',%s)$q$, target.team), '')))
       <> length(format($q$private.can(m.org_id,'edit_roles',%s)$q$, target.team)) then
      raise exception '%: the edit_roles check must appear exactly once', target.signature;
    end if;
    execute replace(def,
      format($q$private.can(m.org_id,'edit_roles',%s)$q$, target.team),
      format($q$private.can_edit_roles_in(m.org_id,%s)$q$, target.team));
  end loop;
end $$;
