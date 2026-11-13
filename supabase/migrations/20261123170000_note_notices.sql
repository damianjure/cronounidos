-- V2 E17 T10 · notas: avisos y bandeja (acta L142, L144, L153, L154, L137).
--
-- * Los avisos de nota llevan el id de la nota (payload `noteId`, nunca el texto):
--   al perder el acceso desaparecen de la bandeja; al recuperar la confirmación de
--   la reunión vuelve uno solo (sin duplicar). Los avisos anteriores a esta
--   migración no llevan `noteId` y no se retiran.
-- * Cada respuesta avisa a la autora y a todas las personas que pueden leer la nota
--   (Administración incluida si no tiene menciones), salvo a quien respondió.
-- * Una respuesta hace reaparecer la nota archivada de las demás personas.
-- * Administración ya responde las notas generales por note_can_read; se prueba.

create or replace function private.note_notice(p_note uuid, p_kind public.assignment_notice_kind, p_users uuid[], p_person text) returns void
language plpgsql security definer set search_path = '' as $$
declare n public.team_notes;
begin
  select * into n from public.team_notes where id = p_note;
  -- Sin texto, sin reunión, sin fecha de reunión: el aviso solo apunta a Notas.
  insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
  select n.org_id, u, null, p_kind,
    jsonb_build_object('title', 'Nota entre equipos', 'date', to_char(current_date, 'YYYY-MM-DD'), 'person', p_person,
                       'noteId', p_note)
  from unnest(p_users) u where u is distinct from auth.uid();
end $$;

-- Retira de la bandeja los avisos de una nota para una persona.
create function private.note_notice_drop(p_note uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare n public.team_notes;
begin
  select * into n from public.team_notes where id = p_note;
  if n.id is null then return; end if;
  -- La autora, y Administración en una nota sin menciones, la leen por otra vía: conservan sus avisos.
  if n.author_user = p_user then return; end if;
  if not exists(select 1 from public.team_note_mentions m where m.note_id = n.id)
     and exists(select 1 from public.permission_grants g
                 where g.org_id = n.org_id and g.subject_user_id = p_user and g.permission = 'administer' and g.team_id is null) then
    return;
  end if;
  delete from public.assignment_notifications
   where user_id = p_user and kind in ('note_received', 'note_reply') and payload_json ->> 'noteId' = p_note::text;
end $$;
revoke all on function private.note_notice_drop(uuid, uuid) from public, anon, authenticated;

-- Salir del equipo: además del evento, retira los avisos de las notas perdidas.
create or replace function private.note_access_lose(p_org uuid, p_user uuid, p_team uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_note uuid;
begin
  for v_note in
    insert into public.team_note_access_events(org_id, note_id, user_id, kind, reason)
    select n.org_id, n.id, p_user, 'lost_team', 'left_team'
      from public.team_notes n
      join public.team_note_teams nt on nt.note_id = n.id and nt.team_id = p_team
     where n.org_id = p_org
       and not exists(select 1 from public.team_note_teams t
                       where t.note_id = n.id and (
                         exists(select 1 from public.area_roles a where a.org_id = n.org_id and a.team_id = t.team_id and a.user_id = p_user)
                         or exists(select 1 from public.profiles pr join public.team_memberships tm on tm.person_id = pr.person_id and tm.org_id = pr.org_id
                                    where pr.user_id = p_user and pr.org_id = n.org_id and tm.team_id = t.team_id)))
    on conflict do nothing
    returning note_id
  loop
    perform private.note_notice_drop(v_note, p_user);
  end loop;
end $$;
revoke all on function private.note_access_lose(uuid, uuid, uuid) from public, anon, authenticated;

-- Confirmación perdida / recuperada: registro (T9) y bandeja (T10).
create or replace function private.note_access_on_confirmation() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_new boolean; v_old boolean; v_kind text; r record;
begin
  v_new := new.status = 'confirmed' and new.replaced_by_id is null;
  v_old := tg_op = 'UPDATE' and old.status = 'confirmed' and old.replaced_by_id is null;
  if v_new = v_old or new.team_id is null then return null; end if;
  -- otra asignación confirmada de la persona en la misma reunión y equipo: sigue leyendo
  if not v_new and exists(select 1 from public.assignments a where a.id <> new.id and a.org_id = new.org_id
       and a.meeting_id = new.meeting_id and a.team_id = new.team_id and a.person_id = new.person_id
       and a.status = 'confirmed' and a.replaced_by_id is null) then return null; end if;
  v_kind := case when v_new then 'regained_confirmation' else 'lost_confirmation' end;
  for r in
    insert into public.team_note_access_events(org_id, note_id, user_id, kind, reason)
    select n.org_id, n.id, pr.user_id, v_kind, 'confirmation'
      from public.team_notes n
      join public.team_note_teams nt on nt.note_id = n.id and nt.team_id = new.team_id
      join public.profiles pr on pr.person_id = new.person_id and pr.org_id = new.org_id
     where n.org_id = new.org_id and n.meeting_id = new.meeting_id
       and (not exists(select 1 from public.team_note_mentions x where x.note_id = n.id)
            or exists(select 1 from public.team_note_mentions x where x.note_id = n.id and x.user_id = pr.user_id))
       and not exists(select 1 from public.team_note_access_events e
                       where e.note_id = n.id and e.user_id = pr.user_id and e.kind = 'lost_team')
       and private.note_user_in_team(n.org_id, pr.user_id, nt.team_id)
       and (v_kind = 'lost_confirmation'
            or exists(select 1 from public.team_note_access_events e
                       where e.note_id = n.id and e.user_id = pr.user_id and e.kind = 'lost_confirmation'))
    returning note_id, user_id
  loop
    if v_kind = 'lost_confirmation' then
      perform private.note_notice_drop(r.note_id, r.user_id);
    elsif not exists(select 1 from public.assignment_notifications x
                      where x.user_id = r.user_id and x.kind = 'note_received' and x.payload_json ->> 'noteId' = r.note_id::text) then
      -- directo (no note_notice): quien confirma su propia asignación también recibe el aviso
      insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
      select t.org_id, r.user_id, null, 'note_received',
             jsonb_build_object('title', 'Nota entre equipos', 'date', to_char(current_date, 'YYYY-MM-DD'),
                                'person', private.person_label(t.org_id, t.author_user), 'noteId', t.id)
        from public.team_notes t where t.id = r.note_id;
    end if;
  end loop;
  return null;
end $$;
revoke all on function private.note_access_on_confirmation() from public, anon, authenticated;

create or replace function public.reply_team_note(p_note uuid, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare n public.team_notes; rid uuid; rcpt uuid[];
begin
  if not private.note_can_read(p_note) then raise exception 'Forbidden'; end if;
  if length(btrim(coalesce(p_body, ''))) not between 1 and 500 then raise exception 'Invalid text'; end if;
  select * into n from public.team_notes where id = p_note;
  if n.id is null then raise exception 'Forbidden'; end if;
  insert into public.team_note_replies(note_id, author_user, body) values (n.id, auth.uid(), btrim(p_body)) returning id into rid;
  -- La autora, quienes pueden leer la nota y, si no tiene menciones, Administración;
  -- nunca quien respondió ni el texto.
  select array_agg(distinct x.u) into rcpt from (
    select n.author_user as u
    union select r.user_id from private.note_readers(n.id) r
    union select g.subject_user_id from public.permission_grants g
            join public.memberships ms on ms.org_id = g.org_id and ms.user_id = g.subject_user_id and ms.status = 'approved'
           where g.org_id = n.org_id and g.permission = 'administer' and g.team_id is null
             and not exists(select 1 from public.team_note_mentions m where m.note_id = n.id)) x
  where x.u <> auth.uid();
  perform private.note_notice(n.id, 'note_reply', coalesce(rcpt, array[]::uuid[]), private.person_label(n.org_id, auth.uid()));
  -- Una respuesta devuelve a la bandeja la nota archivada de las demás personas.
  update public.team_note_state set archived_at = null
   where note_id = n.id and user_id <> auth.uid() and archived_at is not null and user_id = any(coalesce(rcpt, array[]::uuid[]));
  return rid;
end $$;

-- Borrar la nota retira sus avisos (no hay clave foránea: el id va en el payload).
create or replace function public.delete_team_note(p_note uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare n public.team_notes;
begin
  select * into n from public.team_notes where id = p_note for update;
  if n.id is null or auth.uid() is null or n.author_user <> auth.uid() or not private.is_member(n.org_id) then raise exception 'Forbidden'; end if;
  delete from public.assignment_notifications
   where kind in ('note_received', 'note_reply') and payload_json ->> 'noteId' = n.id::text;
  delete from public.team_notes where id = n.id;
end $$;
