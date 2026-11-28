-- Decisión del propietario del 28/11/2026 (revisión por roles, H47):
-- un Integrante del equipo ahora LEE el contenido de los bloques de su equipo
-- en consulta. Hasta hoy `get_team_block_notes` exigía `plan` + `read_content`
-- y DECISIONS.md (03/11/2026) dejaba a los Integrantes fuera de los dos; el
-- Integrante recibía «No encontramos esta reunión» para su propia reunión.
--
-- Reglas de este cambio:
--   · Leer: el equipo que gestiona el contenido (can_edit_team_content, que ya
--     incluye al Responsable) o un integrante del equipo (note_user_in_team,
--     la misma definición que usan las notas entre equipos).
--   · Un integrante que solo lee ve SIEMPRE la versión publicada: nunca el
--     borrador. Si la reunión todavía no tiene publicación, no hay nada que
--     mostrarle y la RPC sigue negando el acceso.
--   · Escribir no cambia: save_team_block_notes / save_team_block_fields /
--     add_team_block_url / remove_team_block_resource siguen pidiendo
--     can_edit_team_content + read_content.
--   · El JSON suma `canEdit` para que la pantalla ofrezca el modo consulta en
--     vez de formularios que fallarían al guardar.
--
-- Reversa: volver a definir get_team_block_notes con `private.can(p_org,
-- 'plan', team)` (o can_edit_team_content) + `read_content`, sin
-- `note_user_in_team`, sin la selección de revisión publicada y sin `canEdit`
-- (ver 20261015151719 + el parche de 20261104140000).

create or replace function public.get_team_block_notes(p_meeting uuid, p_team uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  m public.meetings;
  snapshot jsonb;
  can_edit boolean;
  is_member boolean;
  rev uuid;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null then raise exception 'Forbidden'; end if;
  can_edit := private.can_edit_team_content(m.org_id, p_team);
  is_member := private.note_user_in_team(m.org_id, auth.uid(), p_team);
  if m.status in ('finished', 'cancelled')
    or not exists(select 1 from public.teams where id = p_team and org_id = m.org_id)
    or not (can_edit or is_member) then
    raise exception 'Forbidden';
  end if;
  -- Quien gestiona lee la revisión de trabajo; el integrante, la publicada.
  rev := case when can_edit then null else m.published_revision_id end;
  if rev is null and not can_edit then raise exception 'Forbidden'; end if;
  snapshot := private.editor_snapshot(m.id, rev);
  return jsonb_build_object(
    'meetingId', m.id,
    'version', m.version,
    'title', m.title,
    'canEdit', can_edit,
    'blocks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b->'id', 'name', b->'name', 'notes', b->'notes',
        'fieldSchema', b->'fieldSchema', 'customFields', b->'customFields',
        'resources', coalesce((
          select jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'url', r.url) order by link.ord)
          from jsonb_array_elements_text(coalesce(b->'resourceIds', '[]'::jsonb)) with ordinality as link(resource_id, ord)
          join public.resources r on r.id = link.resource_id::uuid and r.org_id = m.org_id
        ), '[]'::jsonb)
      ))
      from jsonb_array_elements(snapshot->'blocks') b
      where b->>'teamId' = p_team::text
    ), '[]'::jsonb)
  );
end
$$;

revoke all on function public.get_team_block_notes(uuid, uuid) from public, anon;
grant execute on function public.get_team_block_notes(uuid, uuid) to authenticated;
