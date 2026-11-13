-- V2 E20 T2 (S2) · menciones en el feedback privado (P14, AGENTS.md:17).
-- Sin mención: solo la autora y Administración. `@Responsable` suma a los
-- Responsables de ese equipo; `@Equipo` suma a las personas de ese equipo que
-- trabajaron en esa reunión. La audiencia se fija al enviar (acceso histórico,
-- acta L265: salir del equipo no quita lo ya leído). Los avisos no llevan el texto.
create table private.feedback_readers (
  request_id uuid not null references private.feedback_requests(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  via text not null check (via in ('responsible', 'team')),
  created_at timestamptz not null default clock_timestamp(),
  primary key (request_id, user_id)
);
create index feedback_readers_user on private.feedback_readers(user_id);
alter table private.feedback_readers enable row level security;
revoke all on private.feedback_readers from public, anon, authenticated;

-- Personas de un equipo que trabajaron en la reunión (T3 lo vuelve a definir con
-- el registro de participación). Base: participantes capturados del vivo.
create function private.team_worked_in_meeting(p_meeting uuid, p_team uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select tm.person_id from public.team_memberships tm
  where tm.team_id = p_team and exists (
    select 1 from private.live_participants lp where lp.meeting_id = p_meeting and lp.person_id = tm.person_id)
$$;
revoke all on function private.team_worked_in_meeting(uuid, uuid) from public, anon, authenticated;

create function public.submit_meeting_feedback(p_request uuid, p_category text, p_comment text, p_mentions jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare r private.feedback_requests; normalized text := nullif(btrim(p_comment), ''); prior private.meeting_feedback;
  m jsonb; kind text; tid uuid; m_title text; m_date date;
begin
  select * into r from private.feedback_requests where id = p_request for update;
  if not found or r.user_id is distinct from auth.uid() or not private.is_member(r.org_id) then raise exception 'Forbidden'; end if;
  if p_category is null or p_category not in ('all_good', 'problem', 'pending', 'suggestion') or char_length(normalized) > 500 then
    raise exception 'Invalid feedback';
  end if;
  if p_mentions is null or jsonb_typeof(p_mentions) <> 'array' or jsonb_array_length(p_mentions) > 6 then raise exception 'Invalid mentions'; end if;
  for m in select * from jsonb_array_elements(p_mentions) loop
    kind := m ->> 'kind';
    begin tid := (m ->> 'id')::uuid; exception when others then raise exception 'Invalid mentions'; end;
    if kind is null or kind not in ('responsible', 'team') or not exists (select 1 from public.teams where id = tid and org_id = r.org_id) then
      raise exception 'Invalid mentions';
    end if;
  end loop;
  if r.due_at > clock_timestamp() then raise exception 'Feedback not due'; end if;
  select * into prior from private.meeting_feedback where request_id = r.id;
  if found then
    if prior.submitted_by = auth.uid() and prior.category = p_category and prior.comment is not distinct from normalized then return; end if;
    raise exception 'Already submitted';
  end if;
  insert into private.meeting_feedback(request_id, meeting_id, org_id, submitted_by, category, comment)
  values (r.id, r.meeting_id, r.org_id, auth.uid(), p_category, normalized);
  update private.feedback_requests set submitted_at = clock_timestamp() where id = r.id;
  update public.personal_notifications set read_at = coalesce(read_at, clock_timestamp()) where feedback_request_id = r.id and user_id = auth.uid();
  -- Audiencia fija. Una fila por persona aunque la mencionen dos veces.
  insert into private.feedback_readers(request_id, user_id, via)
  select r.id, x.user_id, min(x.via) from (
    select ar.user_id, 'responsible'::text via from jsonb_array_elements(p_mentions) e
      join public.area_roles ar on ar.org_id = r.org_id and ar.team_id = (e ->> 'id')::uuid and ar.level = 'responsible'
      where e ->> 'kind' = 'responsible'
    union all
    select pr.user_id, 'team' from jsonb_array_elements(p_mentions) e
      cross join lateral private.team_worked_in_meeting(r.meeting_id, (e ->> 'id')::uuid) w(person_id)
      join public.profiles pr on pr.person_id = w.person_id and pr.org_id = r.org_id
      where e ->> 'kind' = 'team') x
  join public.memberships ms on ms.org_id = r.org_id and ms.user_id = x.user_id and ms.status = 'approved'
  join public.profiles ap on ap.user_id = x.user_id and ap.approved_at is not null
  where x.user_id <> auth.uid()
  group by x.user_id
  on conflict do nothing;
  select title, date into m_title, m_date from public.meetings where id = r.meeting_id;
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select r.org_id, fr.user_id, r.meeting_id, 'feedback_mention', jsonb_build_object('title', m_title, 'date', m_date::text)
  from private.feedback_readers fr where fr.request_id = r.id
    and not exists (select 1 from public.assignment_notifications n where n.user_id = fr.user_id and n.meeting_id = r.meeting_id
      and n.kind = 'feedback_mention' and n.read_at is null);
end $$;

create function public.my_mentioned_feedback(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_member(p_org) then raise exception 'Forbidden'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('requestId', f.request_id, 'meetingId', f.meeting_id, 'title', m.title,
      'category', f.category, 'comment', f.comment, 'via', fr.via, 'submittedAt', f.created_at,
      'author', coalesce(p.display_name, 'Cuenta')) order by f.created_at desc), '[]'::jsonb)
    from private.feedback_readers fr
    join private.meeting_feedback f on f.request_id = fr.request_id
    join public.meetings m on m.id = f.meeting_id
    left join public.profiles p on p.user_id = f.submitted_by
    where fr.user_id = auth.uid() and f.org_id = p_org);
end $$;
revoke all on function public.submit_meeting_feedback(uuid, text, text, jsonb), public.my_mentioned_feedback(uuid) from public, anon;
grant execute on function public.submit_meeting_feedback(uuid, text, text, jsonb), public.my_mentioned_feedback(uuid) to authenticated;

-- Equipos que se pueden mencionar (solo nombres; cualquier integrante de la organización).
create function public.feedback_mention_options(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_member(p_org) then raise exception 'Forbidden'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name) order by t.name) from public.teams t where t.org_id = p_org), '[]'::jsonb);
end $$;
revoke all on function public.feedback_mention_options(uuid) from public, anon;
grant execute on function public.feedback_mention_options(uuid) to authenticated;
