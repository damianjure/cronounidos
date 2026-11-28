-- Plan 6.3 🔒 · QR para sumar a alguien en persona (DECISIONS 25/11/2026,
-- sección «QR para sumar a alguien en persona»). Frases que se implementan:
--  * «Junto al «Enlace para Integrantes» se agrega «Mostrar QR»: el mismo
--    enlace de un uso dibujado como código, para que la persona que está
--    enfrente lo escanee, cree su cuenta y entre con el rol ya puesto.»
--  * «el QR vale mientras la pantalla de invitación está abierta. Al cerrarla se
--    anula, y al volver a abrirla se genera uno nuevo ... además vence solo a
--    los pocos minutos ... del orden de 10 minutos ... El enlace que se copia
--    para mandar por mensaje sigue con su vencimiento de 30 días.»
--  * «cada uno solo para roles por debajo del suyo. Un Responsable genera QR de
--    Integrante de su equipo. Administración puede generarlo para Integrante,
--    Responsable de equipo y Coordinador de reunión; nunca para Administración.»
--
-- El QR es LITERALMENTE el mismo enlace de un uso: una fila de
-- `public.member_invite_links` que se dibuja como código. No hay tabla ni token
-- nuevos, y nada se guarda en claro (la fila ya guarda solo el sha256).
-- Lo único que cambia:
--   * `purpose` separa el QR ('qr') del enlace copiable ('link').
--   * `level` dice con qué nivel entra la persona: 'collaborator' (Integrante,
--     lo único que daban los enlaces hasta hoy) o 'responsible' (Responsable de
--     equipo o Coordinador de reunión según el equipo).
--   * El QR nace con `expires_at = now() + 10 minutos`; el vencimiento de 30
--     días del enlace copiable no se toca (`create_member_link` sigue igual).
--   * `create_qr_link` es el único camino que escribe `level = 'responsible'`, y
--     solo para Administración: nadie reparte un rol igual o mayor al propio, y
--     el rol de Administración no es un nivel de equipo, así que no se puede
--     entregar por acá.
--   * `close_qr_link` ANULA la fila cuando se cierra la pantalla (un QR usado
--     se conserva como registro de quién entró). Al abrir otra vez, la fila
--     anulada se borra y nace una nueva, así no se acumulan.
--   * La política de lectura deja el QR fuera de la lista de enlaces del equipo:
--     es una credencial viva de quien lo generó, no un enlace de la lista.
--   * `redeem_member_link` usa el nivel de la fila en la oferta (antes escribía
--     'collaborator' fijo); lo demás del canje es idéntico, incluida la
--     aprobación de la cuenta y la oferta que la persona acepta en Inicio.
--   * `peek_member_link` informa el nivel para que la pantalla de `unirse` diga
--     con qué rol se entra, y el `area_key` del equipo para nombrarlo como la
--     app («Coordinador de reunión» en Coordinación).
--
-- Reversa:
--   drop function public.close_qr_link(uuid, uuid);
--   drop function public.create_qr_link(uuid, uuid, text);
--   drop function public.qr_invite_options(uuid, uuid);
--   drop function private.may_make_qr(uuid, uuid, text);
--   drop policy read_links on public.member_invite_links;
--   create policy read_links on public.member_invite_links for select to authenticated
--     using (private.may_manage_link(org_id, team_id));
--   alter table public.member_invite_links drop column level, drop column purpose;
--   y volver a crear public.redeem_member_link (20261122100000) y
--   public.peek_member_link (20261114100000) como están en esos archivos.

alter table public.member_invite_links
  add column level text not null default 'collaborator',
  add column purpose text not null default 'link';
alter table public.member_invite_links
  add constraint member_invite_links_level
    check (level in ('responsible', 'collaborator')),
  add constraint member_invite_links_purpose
    check (purpose in ('link', 'qr'));

-- El QR no entra en la lista de enlaces del equipo (ni su propia gente lo ve):
-- es una credencial viva de quien lo generó, y la lista muestra las de 30 días.
drop policy read_links on public.member_invite_links;
create policy read_links on public.member_invite_links for select to authenticated
using (purpose = 'link' and private.may_manage_link(org_id, team_id));

-- Quién genera un QR con qué nivel, con la regla de siempre para Integrante
-- (`private.may_manage_link`: el Responsable de ese equipo, el Coordinador o
-- Administración) y solo Administración para un nivel de Responsable. Ningún
-- valor fuera de ('collaborator','responsible') llega hasta acá.
create function private.may_make_qr(p_org uuid, p_team uuid, p_level text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_level = 'collaborator' then private.may_manage_link(p_org, p_team)
    when p_level = 'responsible' then private.user_is_admin(p_org, auth.uid())
    else false
  end
$$;
revoke all on function private.may_make_qr(uuid, uuid, text) from public, anon, authenticated;

-- Las opciones que la pantalla puede ofrecer; el servidor decide, no el cliente.
create function public.qr_invite_options(p_org uuid, p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(v.level order by (v.level = 'responsible'))
      from (values ('collaborator'), ('responsible')) v(level)
     where private.may_make_qr(p_org, p_team, v.level)), '[]'::jsonb);
end $$;
revoke all on function public.qr_invite_options(uuid, uuid) from public, anon;
grant execute on function public.qr_invite_options(uuid, uuid) to authenticated;

create function public.create_qr_link(p_org uuid, p_team uuid, p_level text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_token text; v_id uuid; v_exp timestamptz;
  v_level text := nullif(btrim(coalesce(p_level, '')), '');
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if v_level is null or v_level not in ('responsible', 'collaborator') then
    raise exception 'Invalid level';
  end if;
  -- La respuesta es la misma para un equipo que no existe: primero el permiso.
  if not private.may_make_qr(p_org, p_team, v_level) then raise exception 'Forbidden'; end if;
  if not exists(select 1 from public.teams where id = p_team and org_id = p_org and active) then
    raise exception 'Invalid team';
  end if;
  -- Un QR vivo por persona y equipo: al volver a abrir la pantalla, el anterior
  -- deja de existir (la decisión lo anula al cerrarla; esto cubre el cierre que
  -- el navegador no avisa).
  delete from public.member_invite_links
   where org_id = p_org and team_id = p_team and created_by = auth.uid()
     and purpose = 'qr' and redeemed_at is null;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.member_invite_links(org_id, team_id, token_hash, created_by, level, purpose, expires_at)
  values (p_org, p_team, encode(sha256(convert_to(v_token, 'utf8')), 'hex'), auth.uid(), v_level, 'qr',
          now() + interval '10 minutes')
  returning id, expires_at into v_id, v_exp;
  return jsonb_build_object('id', v_id, 'token', v_token, 'expiresAt', v_exp, 'level', v_level);
end $$;
revoke all on function public.create_qr_link(uuid, uuid, text) from public, anon;
grant execute on function public.create_qr_link(uuid, uuid, text) to authenticated;

-- Cerrar la pantalla anula el código. Solo el QR propio y sin usar; nadie
-- puede cerrar el de otra persona ni tocar un enlace copiable.
create function public.close_qr_link(p_org uuid, p_link uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  update public.member_invite_links set cancelled_at = now()
   where id = p_link and org_id = p_org and purpose = 'qr'
     and created_by = auth.uid() and redeemed_at is null and cancelled_at is null;
  return found;
end $$;
revoke all on function public.close_qr_link(uuid, uuid) from public, anon;
grant execute on function public.close_qr_link(uuid, uuid) to authenticated;

-- El canje es el de siempre; ahora el nivel de la fila viaja en la oferta. Con
-- esto un QR de Responsable entra como Responsable de ese equipo (o Coordinador
-- de reunión si el equipo es Coordinación) cuando la persona acepta en Inicio;
-- una fila 'link' sigue dando Integrante porque su nivel por defecto es ese.
create or replace function public.redeem_member_link(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  u record; l public.member_invite_links; mem public.member_status; prof public.profiles;
  v_person uuid; v_matches uuid[]; v_first text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select lower(email) as email, email_confirmed_at into u from auth.users where id = auth.uid();
  if u.email is null or u.email_confirmed_at is null then return jsonb_build_object('joined', false, 'reason', 'unverified'); end if;
  if p_token is null or length(p_token) not between 20 and 200 then return jsonb_build_object('joined', false, 'reason', 'invalid'); end if;
  select * into l from public.member_invite_links where token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex') for update;
  if not found then return jsonb_build_object('joined', false, 'reason', 'invalid'); end if;
  if l.redeemed_at is not null then return jsonb_build_object('joined', false, 'reason', 'used'); end if;
  if l.cancelled_at is not null then return jsonb_build_object('joined', false, 'reason', 'cancelled'); end if;
  if l.expires_at < now() then return jsonb_build_object('joined', false, 'reason', 'expired'); end if;
  if not exists(select 1 from public.teams where id = l.team_id and org_id = l.org_id and active) then
    return jsonb_build_object('joined', false, 'reason', 'invalid');
  end if;
  if not private.may_manage_link_as(l.created_by, l.org_id, l.team_id) then
    return jsonb_build_object('joined', false, 'reason', 'inviter_revoked');
  end if;
  select status into mem from public.memberships where org_id = l.org_id and user_id = auth.uid();
  if mem = 'suspended' then return jsonb_build_object('joined', false, 'reason', 'suspended'); end if;
  select * into prof from public.profiles where user_id = auth.uid() for update;
  if prof.person_id is not null and prof.org_id is distinct from l.org_id then
    return jsonb_build_object('joined', false, 'reason', 'identity_conflict');
  end if;
  if exists(select 1 from public.area_roles where org_id = l.org_id and user_id = auth.uid() and team_id = l.team_id) then
    return jsonb_build_object('joined', false, 'reason', 'already_member');
  end if;

  -- F1-18 / 20261212090000: con una oferta pendiente del mismo equipo y nivel
  -- el enlace no se consume y no se escribe nada (ni persona ni membresía): el
  -- chequeo va antes de resolver o crear la persona, como en el original.
  if exists(select 1 from public.invitation_team_offers
            where user_id = auth.uid() and org_id = l.org_id and team_id = l.team_id
              and level = l.level and status = 'pending' and expires_at > now()) then
    return jsonb_build_object('joined', false, 'reason', 'offer_pending');
  end if;

  v_person := prof.person_id;
  if v_person is null then
    select array_agg(pc.person_id) into v_matches
      from public.person_contacts pc
      join public.people p on p.org_id = pc.org_id and p.id = pc.person_id and p.active
     where pc.org_id = l.org_id and lower(pc.email) = u.email;
    -- Defensive: serialize concurrent redemptions that match the same person so
    -- the loser falls back to a new person instead of failing on the unique
    -- profiles.person_id (auth emails are unique, so it is not expected).
    if coalesce(cardinality(v_matches), 0) = 1 then
      perform pg_advisory_xact_lock(hashtext(v_matches[1]::text));
    end if;
    if coalesce(cardinality(v_matches), 0) = 1
       and not exists(select 1 from public.profiles where person_id = v_matches[1])
       and not exists(
         select 1 from public.directory_access_requests r
          where r.person_id = v_matches[1] and r.status in ('pending', 'sending')
            and r.user_id is distinct from auth.uid() and (r.expires_at is null or r.expires_at > now())
       ) then
      v_person := v_matches[1];
    end if;
  end if;
  if v_person is null then
    v_first := coalesce(
      nullif(btrim(prof.first_name), ''),
      case when btrim(prof.display_name) in ('', 'Nueva cuenta') then null else nullif(btrim(prof.display_name), '') end);
    -- Nothing was written yet: the link stays usable once the name is known.
    if v_first is null then return jsonb_build_object('joined', false, 'reason', 'needs_name'); end if;
  end if;

  insert into public.memberships(org_id, user_id) values (l.org_id, auth.uid()) on conflict (org_id, user_id) do nothing;
  if v_person is null then
    insert into public.people(org_id, first_name, last_name)
    values (l.org_id, v_first, coalesce(nullif(btrim(prof.last_name), ''), '(sin apellido)'))
    returning id into v_person;
  end if;
  -- E16: the link links the identity, approves the account (the inviter vouched
  -- for it, nothing it already has changes) and leaves an OFFER for the team;
  -- team access and the roster entry are given when the person accepts it.
  perform private.apply_access_additive(l.org_id, auth.uid(), v_person, null, '[]'::jsonb, l.created_by);
  insert into public.invitation_team_offers(org_id, link_id, person_id, user_id, team_id, level, expires_at, created_by)
  values (l.org_id, l.id, v_person, auth.uid(), l.team_id, l.level, now() + interval '30 days', l.created_by);
  update public.member_invite_links set redeemed_by = auth.uid(), redeemed_at = now() where id = l.id;
  return jsonb_build_object('joined', true, 'orgId', l.org_id, 'teamId', l.team_id, 'offer', true);
end $$;
revoke all on function public.redeem_member_link(text) from public, anon;
grant execute on function public.redeem_member_link(text) to authenticated;

-- Igual que 20261114100000, con el nivel y el tipo de equipo para que `unirse`
-- diga con qué rol se entra. Sigue exigiendo sesión y no revela nada más que
-- equipo, iglesia, rol y el nombre visible de los roles.
create or replace function public.peek_member_link(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare l public.member_invite_links;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_token is null or length(p_token) not between 20 and 200 then return jsonb_build_object('state', 'invalid'); end if;
  select * into l from public.member_invite_links where token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex');
  if not found then return jsonb_build_object('state', 'invalid'); end if;
  if l.redeemed_at is not null then return jsonb_build_object('state', 'accepted'); end if;
  if l.cancelled_at is not null then return jsonb_build_object('state', 'cancelled'); end if;
  if l.expires_at < now() then return jsonb_build_object('state', 'expired'); end if;
  return jsonb_build_object('state', 'pending',
    'team', (select t.name from public.teams t where t.id = l.team_id),
    'org', (select o.name from public.organizations o where o.id = l.org_id),
    'level', l.level,
    'areaKey', (select t.area_key from public.teams t where t.id = l.team_id));
end $$;
revoke all on function public.peek_member_link(text) from public, anon;
grant execute on function public.peek_member_link(text) to authenticated;
