-- E15 T10 · pérdida de confirmación (acta L193, L1441).
-- Si quien controla el vivo necesita estar confirmado en la reunión (Integrante
-- de Programa, o Responsable de otro equipo) y deja de estarlo (dice «no puedo»,
-- vuelve a pendiente, lo reemplazan o se borra su asignación), pierde el control
-- en el acto: el control queda libre, se registra `revoke` y se deja un aviso
-- único (`live_control_loss`, reason = 'confirmation'). Con el control libre
-- cualquiera con derecho a tomarlo lo toma como siempre (take_live_control no se
-- toca, S10): Administración y Responsable de Programa sin esperar, y el
-- suplente si está confirmado. Administración y Responsable de Programa nunca
-- pierden el control por esto. Aditiva: función y disparador nuevos.

-- Who must stay confirmed to hold the control: not Admin, not Responsable de
-- Programa, and a delegate or the Responsable of an active team.
create or replace function private.live_must_stay_confirmed(p_org uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.permission_grants g where g.org_id = p_org and g.subject_user_id = p_user and g.permission = 'administer' and g.team_id is null)
    and not exists (select 1 from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
      where a.org_id = p_org and a.user_id = p_user and a.level = 'responsible' and t.area_key = 'program' and t.active)
    and (
      private.user_is_live_delegate(p_org, p_user)
      or exists (select 1 from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
        where a.org_id = p_org and a.user_id = p_user and a.level = 'responsible' and t.active)
    )
$$;
revoke all on function private.live_must_stay_confirmed(uuid, uuid) from public, anon, authenticated;

create or replace function private.live_confirmation_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record; instant timestamptz = clock_timestamp(); target uuid;
begin
  if tg_op = 'DELETE' then target = old.meeting_id; else target = new.meeting_id; end if;
  -- Lock the meeting first, like take / hand over / the faculty trigger.
  for r in
    select m.id as meeting_id, m.org_id, c.controller_user_id from public.meetings m
      join private.live_control c on c.meeting_id = m.id
      join public.meeting_live_state s on s.meeting_id = m.id and s.status in ('running', 'interrupted')
     where m.id = target and c.controller_user_id is not null
     for update of m
  loop
    if private.live_must_stay_confirmed(r.org_id, r.controller_user_id)
       and not private.live_confirmed(r.meeting_id, r.controller_user_id) then
      update private.live_control set controller_user_id = null, taken_at = instant
       where meeting_id = r.meeting_id and controller_user_id = r.controller_user_id;
      if found then
        insert into private.live_control_events(meeting_id, user_id, previous_user_id, action, at)
        values (r.meeting_id, r.controller_user_id, r.controller_user_id, 'revoke', instant);
        insert into private.live_control_loss(meeting_id, user_id, reason, at)
        values (r.meeting_id, r.controller_user_id, 'confirmation', instant);
      end if;
    end if;
  end loop;
  return null;
end $$;
revoke all on function private.live_confirmation_changed() from public, anon, authenticated;
-- Deferred to the end of the transaction: a replacement made in several
-- statements (drop one assignment, insert the other) is judged on its result.
create constraint trigger live_confirmation_changed after update of status, replaced_by_id, person_id or delete on public.assignments
  deferrable initially deferred for each row execute function private.live_confirmation_changed();

-- The relay also says why the control was lost, so the screen tells the truth.
do $$
declare definition text; old_text text;
begin
  definition = pg_catalog.pg_get_functiondef('public.get_live_relay(uuid)'::regprocedure);
  old_text = '''offerActive'',offer,';
  if position(old_text in definition) = 0 or (length(definition) - length(replace(definition, old_text, ''))) <> length(old_text) then raise exception 'Expected exactly one offerActive in get_live_relay'; end if;
  execute replace(definition, old_text, '''controlRevokedReason'',(select l.reason from private.live_control_loss l where l.meeting_id=m.id and l.user_id=auth.uid() and l.dismissed_at is null order by l.at desc limit 1),' || old_text);
end $$;
