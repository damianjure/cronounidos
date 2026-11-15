-- T4-b (VIVO-1, VIVO-3). Los candidatos se calculan con la misma regla que
-- valida el servidor al elegir: set_live_substitute usa can_lead_live (puerta) y
-- user_is_live_delegate (quién); la lista de cesión usa live_handover_eligible.

-- Suplente: misma puerta y misma regla que set_live_substitute, y solo antes de
-- que empiece el vivo (después ya no se puede cambiar).
create or replace function public.live_substitute_candidates(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if not found or not private.can_lead_live(m.org_id) then raise exception 'Forbidden'; end if;
  if exists (select 1 from public.meeting_live_state where meeting_id = m.id) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'userId', ms.user_id,
      'name', coalesce(nullif(pr.display_name, ''), 'Cuenta'),
      'detail', concat_ws(' · ',
        (select string_agg(t.name, ', ' order by t.name) from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
          where a.org_id = m.org_id and a.user_id = ms.user_id and a.level in ('responsible', 'collaborator') and t.active),
        case when u.email is null or position('@' in u.email) < 2 then null
          else left(u.email, 1) || '***' || substring(u.email from position('@' in u.email)) end))
    order by pr.display_name, ms.user_id)
    from public.memberships ms
    join public.profiles pr on pr.user_id = ms.user_id
    left join auth.users u on u.id = ms.user_id
    where ms.org_id = m.org_id and ms.status = 'approved' and private.user_is_live_delegate(m.org_id, ms.user_id)), '[]'::jsonb);
end $$;
revoke all on function public.live_substitute_candidates(uuid) from public, anon;
grant execute on function public.live_substitute_candidates(uuid) to authenticated;

-- Cesión: quien cede no se ofrece a sí mismo (elegirse no hacía nada).
create or replace function public.live_control_candidates(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if not found or not private.can(m.org_id, 'operate_live') or private.live_needs_confirmation(m.org_id, auth.uid()) then raise exception 'Forbidden'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'userId', ms.user_id,
      'name', coalesce(nullif(pr.display_name, ''), 'Cuenta'),
      'detail', concat_ws(' · ',
        (select string_agg(t.name, ', ' order by t.name) from public.area_roles a join public.teams t on t.org_id = a.org_id and t.id = a.team_id
          where a.org_id = m.org_id and a.user_id = ms.user_id and a.level in ('responsible', 'collaborator') and t.active),
        case when u.email is null or position('@' in u.email) < 2 then null
          else left(u.email, 1) || '***' || substring(u.email from position('@' in u.email)) end))
    order by pr.display_name, ms.user_id)
    from public.memberships ms
    join public.profiles pr on pr.user_id = ms.user_id
    left join auth.users u on u.id = ms.user_id
    where ms.org_id = m.org_id and ms.user_id <> auth.uid() and private.live_handover_eligible(m.id, m.org_id, ms.user_id)), '[]'::jsonb);
end $$;
