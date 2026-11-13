-- V2 E20 T1 (S1) · «Enviar una observación» sobre la reunión o un bloque.
-- Un solo sentido: quien no edita el programa envía; Programa (plan en toda la
-- organización) y Administración leen. Sin respuestas, no toca el borrador, y vive
-- aparte del feedback privado posterior a la reunión y del canal de mensajes.
create table private.meeting_observations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  block_key text check (block_key is null or char_length(block_key) between 1 and 100),
  body text not null check (char_length(body) between 1 and 500),
  author_user_id uuid not null references auth.users(id),
  created_at timestamptz not null default clock_timestamp()
);
create index meeting_observations_meeting on private.meeting_observations(meeting_id, created_at desc);
create index meeting_observations_org on private.meeting_observations(org_id);
create index meeting_observations_author on private.meeting_observations(author_user_id);
alter table private.meeting_observations enable row level security;
revoke all on private.meeting_observations from public, anon, authenticated;

-- Programa = plan en toda la organización; Administración siempre.
create function private.can_read_observations(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can(p_org, 'plan') or private.can(p_org, 'administer')
$$;
revoke all on function private.can_read_observations(uuid) from public, anon, authenticated;

create function public.send_meeting_observation(p_meeting uuid, p_block_key text, p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare m public.meetings; body text := nullif(btrim(coalesce(p_body, '')), ''); blk text := nullif(btrim(coalesce(p_block_key, '')), '');
  involved boolean;
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.is_member(m.org_id) then raise exception 'Forbidden'; end if;
  if private.editor_allowed(m.org_id) or private.can(m.org_id, 'administer') then
    raise exception 'Use the editor';
  end if;
  -- Autorizadas: quien lee el programa o el contenido, o está asignada a la reunión.
  involved := private.can(m.org_id, 'read_agenda') or private.can(m.org_id, 'read_content')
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
end $$;

create function public.list_meeting_observations(p_meeting uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting;
  if m.id is null or not private.can_read_observations(m.org_id) then raise exception 'Forbidden'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'blockKey', o.block_key, 'body', o.body,
      'createdAt', o.created_at, 'author', coalesce(p.display_name, 'Cuenta')) order by o.created_at desc), '[]'::jsonb)
    from private.meeting_observations o left join public.profiles p on p.user_id = o.author_user_id
    where o.meeting_id = m.id);
end $$;
revoke all on function public.send_meeting_observation(uuid, text, text), public.list_meeting_observations(uuid) from public, anon;
grant execute on function public.send_meeting_observation(uuid, text, text), public.list_meeting_observations(uuid) to authenticated;
