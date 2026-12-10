-- Revisión con celular 09/12/2026 (S1). Una reunión cancelada ya no pide
-- decisiones: /respuestas no la lista y la consulta no marca «Participás».
-- Solo lectura: no se modifica ninguna fila; las asignaciones siguen como
-- estaban y los avisos viejos se muestran como informativos en la app.

create or replace function public.confirmation_meetings(p_org uuid)
returns table(id uuid, title text, date date) language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_member(p_org) then raise exception 'Forbidden'; end if;
  return query select m.id, m.title, m.date
    from (select pm.* from public.meetings pm where pm.owner_team_id is null or private.rehearsal_ok(pm.id)) m
    where m.org_id = p_org and m.status <> 'cancelled'
      and exists(select 1 from public.assignments a where a.meeting_id = m.id
      and private.assignment_can(a.id, 'confirm') and private.confirmation_current(a.id))
    order by m.date, m.id limit 100;
end
$$;

create or replace function public.get_agenda_relevance(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare m public.meetings; me uuid; rev uuid;
begin
 select * into m from public.meetings where id=p_meeting and private.rehearsal_ok(p_meeting);
 if not found or not (private.can(m.org_id,'plan') or (m.published_revision_id is not null and private.can(m.org_id,'read_agenda'))) then raise exception 'Forbidden';end if;
 select person_id into me from public.profiles where user_id=auth.uid() and org_id=m.org_id;
 -- Reunión cancelada: nada es «mío» ni de «mi equipo».
 if m.status='cancelled' then me=null; end if;
 rev=coalesce(m.published_revision_id,m.draft_revision_id);
 return coalesce((
  select jsonb_agg(jsonb_build_object(
   'blockKey',b.client_key,
   'mine',me is not null and (
     exists(select 1 from public.assignments a where a.meeting_id=m.id and a.person_id=me and a.replaced_by_id is null and a.status<>'unavailable'
       and (a.block_id=b.id or exists(select 1 from public.block_assignment_links l where l.assignment_id=a.id and l.block_id=b.id)))
     or exists(select 1 from public.block_subactivities s where s.block_id=b.id and s.person_id=me)),
   'teamIds',case when m.status='cancelled' then '[]'::jsonb else coalesce((
     select jsonb_agg(distinct t.team_id) from (
       select b.team_id
       union
       select a.team_id from public.assignments a
        where a.meeting_id=m.id and a.replaced_by_id is null and a.status<>'unavailable'
          and (a.block_id=b.id or exists(select 1 from public.block_assignment_links l where l.assignment_id=a.id and l.block_id=b.id))
     ) t where t.team_id is not null),'[]'::jsonb) end
  ) order by b.sort_order)
  from public.meeting_blocks b where b.revision_id=rev),'[]'::jsonb);
end $$;
