-- V2 E17 T8 · eliminar una cuenta = desactivación definitiva (acta L959, L961; P11).
--
-- * Estado «eliminada» (member_status 'deleted'); NO se borra la fila de auth.users,
--   ni la persona ni su historial; las asignaciones futuras quedan para revisión
--   como en la suspensión (account_deleted). Se quitan sus niveles de equipo y
--   facultades (un equipo sin su Responsable vuelve a quien lo gestiona).
-- * Definitiva: ninguna ruta la reactiva (guarda sobre memberships).
-- * Qué datos de perfil e identidades de ingreso se quitan queda sin decidir
--   (PENDIENTES §7, «Para aclarar»): no se toca ninguno; solo se bloquea el ingreso.
-- * public.account_deletion_preview muestra los efectos antes de confirmar y
--   public.delete_member_account exige confirmación explícita; solo Administración.
-- Reemplaza private.account_status_changed (20261123140000).

alter table public.assignments drop constraint if exists assignments_review_reason_check;
alter table public.assignments add constraint assignments_review_reason_check
  check (review_reason is null or review_reason in ('account_suspended', 'account_deleted'));
alter table public.account_status_events drop constraint if exists account_status_events_status_check;
alter table public.account_status_events add constraint account_status_events_status_check
  check (status in ('suspended', 'reactivated', 'deleted'));

create or replace function private.account_status_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_person uuid; v_name text; v_n int := 0; a record; v_teams uuid[] := '{}';
        v_today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
        v_now time := (now() at time zone 'America/Argentina/Buenos_Aires')::time;
        v_date text := to_char((now() at time zone 'America/Argentina/Buenos_Aires')::date, 'YYYY-MM-DD');
begin
  if new.status = old.status or old.status = 'deleted' then return null; end if;
  select person_id into v_person from public.profiles where user_id = new.user_id and org_id = new.org_id;
  if v_person is not null then
    select btrim(first_name || ' ' || coalesce(last_name, '')) into v_name from public.people where id = v_person and org_id = new.org_id;
  end if;
  v_name := coalesce(v_name, 'Una cuenta');

  if new.status in ('suspended', 'deleted') then
    if v_person is not null then
      for a in
        select x.id, x.status, coalesce(x.team_id, p.team_id, b.team_id) as team_id
          from public.assignments x
          join public.meetings m on m.id = x.meeting_id and m.org_id = x.org_id
          left join public.meeting_required_positions p on p.id = x.position_id
          left join public.meeting_blocks b on b.id = x.block_id
         where x.org_id = new.org_id and x.person_id = v_person and x.replaced_by_id is null and x.status = 'confirmed'
           and m.status not in ('finished', 'cancelled')
           and (m.date > v_today or (m.date = v_today and m.start_local_time >= v_now))
         for update of x
      loop
        update public.assignments set status = 'pending', responded_at = null,
               review_reason = case when new.status = 'deleted' then 'account_deleted' else 'account_suspended' end,
               review_prev_status = a.status where id = a.id;
        if a.team_id is not null then v_teams := v_teams || a.team_id; end if;
        v_n := v_n + 1;
      end loop;
    end if;
    insert into public.account_status_events(org_id, user_id, status, actor_user_id, affected_assignments)
    values (new.org_id, new.user_id, case when new.status = 'deleted' then 'deleted' else 'suspended' end, auth.uid(), v_n);
    if v_n > 0 then
      insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
      select distinct new.org_id, r.user_id, null::uuid, 'suspension_review'::public.assignment_notice_kind,
             jsonb_build_object('title', 'Revisá las asignaciones de ' || v_name, 'date', v_date, 'person', v_name,
                                'message', 'Su cuenta fue ' || case when new.status = 'deleted' then 'eliminada' else 'suspendida' end || ': ' || v_n || ' asignaciones futuras quedan para revisión y no cuentan como confirmadas.')
        from public.area_roles r
        join public.teams t on t.org_id = r.org_id and t.id = r.team_id
       where r.org_id = new.org_id and r.level = 'responsible'
         and (r.team_id = any(v_teams) or t.area_key = 'program')
         and r.user_id <> new.user_id and r.user_id is distinct from auth.uid();
    end if;
    if exists(select 1 from public.area_roles r where r.org_id = new.org_id and r.user_id = new.user_id and r.level = 'responsible') then
      insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
      select distinct new.org_id, g.subject_user_id, null::uuid, 'team_lead_suspended'::public.assignment_notice_kind,
             jsonb_build_object('title', v_name || ' conducía un equipo y su cuenta fue ' || case when new.status = 'deleted' then 'eliminada' else 'suspendida' end, 'date', v_date, 'person', v_name,
                                'message', 'Revisá quién gestiona sus equipos.')
        from public.permission_grants g
        join public.memberships ms on ms.org_id = g.org_id and ms.user_id = g.subject_user_id and ms.status = 'approved'
       where g.org_id = new.org_id and g.permission = 'administer' and g.team_id is null
         and g.subject_user_id <> new.user_id and g.subject_user_id is distinct from auth.uid();
    end if;
    if new.status = 'deleted' and old.status = 'suspended' and v_person is not null then
      update public.assignments set review_reason = 'account_deleted'
       where org_id = new.org_id and person_id = v_person and review_reason = 'account_suspended';
    end if;
    if new.status = 'deleted' then
      -- los disparadores derivados pueden reinsertar permisos mientras se quitan los niveles
      perform set_config('app.account_deleting', '1', true);
      delete from public.member_faculties where org_id = new.org_id and user_id = new.user_id;
      delete from public.area_roles where org_id = new.org_id and user_id = new.user_id;
      delete from public.special_roles where org_id = new.org_id and user_id = new.user_id;
      delete from public.pastor_access where org_id = new.org_id and user_id = new.user_id;
      delete from public.permission_grants where org_id = new.org_id and subject_user_id = new.user_id;
      perform set_config('app.account_deleting', '', true);
    end if;
  elsif old.status = 'suspended' and new.status <> 'deleted' then
    if v_person is not null then
      for a in
        select x.id, x.status, x.replaced_by_id, x.review_prev_status,
               exists(select 1 from public.meetings m where m.id = x.meeting_id and m.status not in ('finished', 'cancelled')) as meeting_open
          from public.assignments x
         where x.org_id = new.org_id and x.person_id = v_person and x.review_reason = 'account_suspended' for update
      loop
        if new.status = 'approved' and a.meeting_open and a.replaced_by_id is null and a.status = 'pending' and a.review_prev_status is not null then
          update public.assignments set status = a.review_prev_status, review_reason = null, review_prev_status = null where id = a.id;
          v_n := v_n + 1;
        else
          update public.assignments set review_reason = null, review_prev_status = null where id = a.id;
        end if;
      end loop;
    end if;
    if new.status = 'approved' then
      insert into public.account_status_events(org_id, user_id, status, actor_user_id, affected_assignments)
      values (new.org_id, new.user_id, 'reactivated', auth.uid(), v_n);
    end if;
  end if;
  return null;
end $$;
revoke all on function private.account_status_changed() from public, anon, authenticated;

create function private.guard_deleted_membership() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.status = 'deleted' and new.status <> 'deleted' then
    raise exception 'Account deleted' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function private.guard_deleted_membership() from public, anon, authenticated;
create trigger guard_deleted_membership before update of status on public.memberships
  for each row execute function private.guard_deleted_membership();

create function public.account_deletion_preview(p_org uuid, p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_person uuid; v_today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  if auth.uid() is null or not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
  if not exists(select 1 from public.memberships where org_id = p_org and user_id = p_user and status <> 'deleted') then
    raise exception 'Membership required';
  end if;
  select person_id into v_person from public.profiles where user_id = p_user and org_id = p_org;
  return jsonb_build_object(
    'future_assignments', coalesce((select count(*) from public.assignments x join public.meetings m on m.id = x.meeting_id and m.org_id = x.org_id
        where x.org_id = p_org and x.person_id = v_person and x.replaced_by_id is null and x.status = 'confirmed'
          and m.status not in ('finished', 'cancelled') and m.date >= v_today), 0),
    'open_tasks', coalesce((select count(*) from public.area_task_assignees ta join public.area_tasks t on t.org_id = ta.org_id and t.id = ta.task_id
        where ta.org_id = p_org and ta.person_id = v_person and t.status = 'active' and not t.done), 0),
    'leads_teams', coalesce((select jsonb_agg(t.name order by t.name) from public.area_roles r join public.teams t on t.org_id = r.org_id and t.id = r.team_id
        where r.org_id = p_org and r.user_id = p_user and r.level = 'responsible'), '[]'::jsonb),
    'member_teams', coalesce((select jsonb_agg(t.name order by t.name) from public.area_roles r join public.teams t on t.org_id = r.org_id and t.id = r.team_id
        where r.org_id = p_org and r.user_id = p_user and r.level = 'collaborator'), '[]'::jsonb),
    'person_kept', v_person is not null);
end $$;
revoke all on function public.account_deletion_preview(uuid, uuid) from public, anon;
grant execute on function public.account_deletion_preview(uuid, uuid) to authenticated;

create function public.delete_member_account(p_org uuid, p_user uuid, p_confirm boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare st public.member_status;
begin
  if auth.uid() is null or not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
  if p_user = auth.uid() then raise exception 'Cannot delete own account'; end if;
  if p_confirm is distinct from true then raise exception 'Confirmation required'; end if;
  select status into st from public.memberships where org_id = p_org and user_id = p_user for update;
  if st is null or st = 'deleted' then raise exception 'Membership required'; end if;
  update public.memberships set status = 'deleted' where org_id = p_org and user_id = p_user;
end $$;
revoke all on function public.delete_member_account(uuid, uuid, boolean) from public, anon;
grant execute on function public.delete_member_account(uuid, uuid, boolean) to authenticated;

-- Cerrar la entrada: 'deleted' solo se alcanza por delete_member_account.
create or replace function public.set_member_status(p_org uuid, p_user uuid, p_status public.member_status) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
  if p_status = 'approved' then raise exception 'Use approve_member'; end if;
  if p_status = 'deleted' then raise exception 'Use delete_member_account'; end if;
  if p_user = auth.uid() then raise exception 'Cannot suspend own account'; end if;
  update public.memberships set status = p_status where org_id = p_org and user_id = p_user;
  if not found then raise exception 'Membership required'; end if;
end $$;

-- Una cuenta eliminada no recibe accesos por ninguna ruta (enlaces, invitaciones,
-- fichas, ofertas): una guarda central sobre las tablas de acceso.
create function private.guard_no_access_for_deleted() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  v_user := case tg_table_name when 'permission_grants' then (to_jsonb(new) ->> 'subject_user_id')::uuid
                               else (to_jsonb(new) ->> 'user_id')::uuid end;
  if coalesce(current_setting('app.account_deleting', true), '') <> '1'
     and exists(select 1 from public.memberships where org_id = new.org_id and user_id = v_user and status = 'deleted') then
    raise exception 'Account deleted' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function private.guard_no_access_for_deleted() from public, anon, authenticated;
create trigger guard_no_access_for_deleted before insert on public.area_roles
  for each row execute function private.guard_no_access_for_deleted();
create trigger guard_no_access_for_deleted before insert on public.special_roles
  for each row execute function private.guard_no_access_for_deleted();
create trigger guard_no_access_for_deleted before insert on public.pastor_access
  for each row execute function private.guard_no_access_for_deleted();
create trigger guard_no_access_for_deleted before insert on public.permission_grants
  for each row execute function private.guard_no_access_for_deleted();
create trigger guard_no_access_for_deleted before insert on public.member_faculties
  for each row execute function private.guard_no_access_for_deleted();
