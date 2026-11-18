-- Recorrido 18/11/2026 (decisión del propietario): Programa y Admin también
-- pueden «Enviar una observación». Se quita el guard «Use the editor» de
-- public.send_meeting_observation: quien edita el programa ya no queda afuera.
-- El resto no cambia: miembro de la organización, quien lee el programa o el
-- contenido o está asignada a la reunión (y ahora también quien planifica o
-- administra, que ya ve la reunión entera), reunión abierta, texto de 1 a 500
-- caracteres y el aviso agrupado a Programa y Admin (sin el texto, y sin avisarle
-- a quien envía). Nada nuevo se lee: list_meeting_observations sigue igual.
-- Redefinida desde su texto vigente (pg_get_functiondef: conserva la compuerta
-- private.rehearsal_ok de 20261204110000), con security definer, search_path
-- vacío y los mismos permisos.
CREATE OR REPLACE FUNCTION public.send_meeting_observation(p_meeting uuid, p_block_key text, p_body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.meetings; body text := nullif(btrim(coalesce(p_body, '')), ''); blk text := nullif(btrim(coalesce(p_block_key, '')), '');
  involved boolean;
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  select * into m from public.meetings where id = p_meeting and private.rehearsal_ok(p_meeting);
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;
  -- Autorizadas: quien planifica o administra, quien lee el programa o el contenido,
  -- o está asignada a la reunión.
  involved := private.can(m.org_id, 'plan') or private.can(m.org_id, 'administer')
    or private.can(m.org_id, 'read_agenda') or private.can(m.org_id, 'read_content')
    or exists (select 1 from public.assignments a join public.profiles pr on pr.person_id = a.person_id
      where a.meeting_id = m.id and a.replaced_by_id is null and pr.user_id = auth.uid() and pr.org_id = m.org_id);
  if not involved then raise exception 'Forbidden'; end if;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed'; end if;
  if body is null or char_length(body) > 500 or (blk is not null and char_length(blk) > 100) then
    raise exception 'Invalid observation';
  end if;
  insert into private.meeting_observations(org_id, meeting_id, block_key, body, author_user_id)
  values (m.org_id, m.id, blk, body, auth.uid());
  -- Un aviso agrupado por destinatario mientras el anterior siga sin leer; sin el texto.
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select m.org_id, g.subject_user_id, m.id, 'meeting_observation',
    jsonb_build_object('title', m.title, 'date', m.date::text)
  from (select distinct g.subject_user_id from public.permission_grants g
    join public.memberships ms on ms.org_id = g.org_id and ms.user_id = g.subject_user_id and ms.status = 'approved'
    join public.profiles pr on pr.user_id = g.subject_user_id and pr.approved_at is not null
    where g.org_id = m.org_id and g.team_id is null and g.permission in ('plan', 'administer')) g
  where g.subject_user_id <> auth.uid()
    and not exists (select 1 from public.assignment_notifications n
      where n.user_id = g.subject_user_id and n.meeting_id = m.id and n.kind = 'meeting_observation' and n.read_at is null);
  return jsonb_build_object('sent', true);
end $function$;

revoke all on function public.send_meeting_observation(uuid, text, text) from public, anon;
grant execute on function public.send_meeting_observation(uuid, text, text) to authenticated;
