-- V2 · P11 resuelta (propietario, 13/11/2026): eliminar una cuenta bloquea el
-- ingreso, quita las identidades de ingreso y borra los datos de perfil. La
-- persona, sus asignaciones y su historial se conservan; la fila de auth.users NO
-- se borra (muchas tablas la referencian). Aditiva: no edita 20261123150000.
--
-- * Bloqueo: auth.users.banned_until = now() + interval '100 years', se borran auth.identities y
--   auth.sessions (las refresh tokens caen por la sesión).
-- * Perfil: se vacían correo, nombre, apellido, teléfono, nacimiento y foto;
--   display_name queda «Cuenta eliminada». profiles.person_id se mantiene, así el
--   historial sigue apuntando a la persona (que conserva su nombre).
-- * Si la cuenta tiene membresía viva en OTRA organización, la cuenta y el perfil
--   son compartidos: solo se la elimina de esta organización (sin tocar ingreso,
--   identidades ni perfil). La vista previa lo dice.
-- * Una sesión abierta no puede volver a cargar datos de perfil (guarda en profiles).
-- * El archivo de la foto en Storage no se borra desde SQL (Storage lo prohíbe):
--   queda sin referencia; ver PENDIENTES.

-- «Cuenta que ya no existe»: tiene membresía eliminada y ninguna viva.
create function private.account_is_gone(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.memberships where user_id = p_user and status = 'deleted')
     and not exists(select 1 from public.memberships where user_id = p_user and status <> 'deleted')
$$;
revoke all on function private.account_is_gone(uuid) from public, anon, authenticated;

create function private.guard_profile_of_deleted() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(current_setting('app.account_deleting', true), '') <> '1' and private.account_is_gone(new.user_id) then
    raise exception 'Account deleted' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function private.guard_profile_of_deleted() from public, anon, authenticated;
create trigger guard_profile_of_deleted before update on public.profiles
  for each row execute function private.guard_profile_of_deleted();

create or replace function public.account_deletion_preview(p_org uuid, p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_person uuid; v_today date := (now() at time zone 'America/Argentina/Buenos_Aires')::date; v_shared boolean;
begin
  if auth.uid() is null or not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
  if not exists(select 1 from public.memberships where org_id = p_org and user_id = p_user and status <> 'deleted') then
    raise exception 'Membership required';
  end if;
  select person_id into v_person from public.profiles where user_id = p_user and org_id = p_org;
  v_shared := exists(select 1 from public.memberships where user_id = p_user and org_id <> p_org and status <> 'deleted');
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
    'person_kept', v_person is not null,
    'removes_login', not v_shared,
    'identities', case when v_shared then 0 else (select count(*) from auth.identities where user_id = p_user) end,
    'profile_data_cleared', not v_shared,
    'shared_account', v_shared);
end $$;
revoke all on function public.account_deletion_preview(uuid, uuid) from public, anon;
grant execute on function public.account_deletion_preview(uuid, uuid) to authenticated;

create or replace function public.delete_member_account(p_org uuid, p_user uuid, p_confirm boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare st public.member_status;
begin
  if auth.uid() is null or not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
  if p_user = auth.uid() then raise exception 'Cannot delete own account'; end if;
  if p_confirm is distinct from true then raise exception 'Confirmation required'; end if;
  -- serializa por cuenta: dos eliminaciones simultáneas en orgs distintas deciden en orden
  perform 1 from public.profiles where user_id = p_user for update;
  select status into st from public.memberships where org_id = p_org and user_id = p_user for update;
  if st is null or st = 'deleted' then raise exception 'Membership required'; end if;
  update public.memberships set status = 'deleted' where org_id = p_org and user_id = p_user;
  -- cuenta compartida con otra organización viva: solo sale de esta
  if not private.account_is_gone(p_user) then return; end if;
  perform set_config('app.account_deleting', '1', true);
  update public.profiles
     set display_name = 'Cuenta eliminada', email = null, first_name = null, last_name = null,
         phone = null, birth_date = null, avatar_path = null
   where user_id = p_user;
  perform set_config('app.account_deleting', '', true);
  update auth.users set banned_until = now() + interval '100 years' where id = p_user;
  delete from auth.identities where user_id = p_user;
  delete from auth.sessions where user_id = p_user;
end $$;
revoke all on function public.delete_member_account(uuid, uuid, boolean) from public, anon;
grant execute on function public.delete_member_account(uuid, uuid, boolean) to authenticated;
