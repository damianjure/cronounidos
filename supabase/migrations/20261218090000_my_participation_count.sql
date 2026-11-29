-- Decisión del propietario (29/11/2026) · «Veces este año» cuenta participación
-- real, no asignaciones confirmadas.
--
-- public.my_participation_count(p_org, p_year) devuelve cuántas reuniones
-- distintas del año la persona que llama trabajó o trabajó en parte:
--
--   1. La persona sale de auth.uid() (profiles.person_id), nunca del cliente:
--      no hay forma de pedir el conteo de otra persona.
--   2. Exige membresía aprobada con private.is_member(p_org); otra iglesia
--      recibe 'Forbidden' y el anónimo no la ejecuta (sin grant).
--   3. El año es el de la fecha local de la reunión —la revisión publicada, o
--      la fecha de la reunión—, igual que «Mi servicio» decidía «este año», y
--      solo cuentan reuniones publicadas o finalizadas, ya pasadas (las de
--      hoy, si terminaron): ni borradores, ni canceladas, ni futuras.
--   4. Cuenta la participación efectiva ya existente
--      (private.participation_effective: corrección, confirmada vigente o
--      capturada en el vivo) en «trabajó» o «participación parcial», y suma la
--      participación fuera de equipo vigente (el evento más nuevo de cada
--      inscripción en private.non_team_participation_events).
--   5. Una reunión cuenta una sola vez aunque aparezca en varios equipos o en
--      los dos caminos.
--   6. No devuelve nota, autora ni historial: solo el número.
--
-- Idempotente (create or replace).
-- Reversa: drop function public.my_participation_count(uuid, integer);
-- y devolver src/lib/mi-servicio.ts a contar las fechas pasadas del año de
-- public.assignments (definición anterior: carga de asignaciones confirmadas).
create or replace function public.my_participation_count(
  p_org uuid, p_year integer
) returns integer language plpgsql stable security definer set search_path = '' as $$
declare me uuid; total integer;
begin
  if not private.is_member(p_org) then raise exception 'Forbidden'; end if;
  if p_year is null or p_year not between 1900 and 9999 then raise exception 'Invalid year'; end if;
  select pr.person_id into me from public.profiles pr
   where pr.user_id = auth.uid() and pr.person_id is not null
     and exists (select 1 from public.people pe where pe.id = pr.person_id and pe.org_id = p_org);
  if me is null then return 0; end if;

  with scope as (
    select m.id, m.status, coalesce(rv.local_date, m.date) as local_date
    from public.meetings m
    left join public.meeting_revisions rv on rv.id = m.published_revision_id
    where m.org_id = p_org and m.status in ('published', 'finished')
  ), year_meetings as (
    -- Las futuras no cuentan: antes de hoy (hora de Buenos Aires), o de hoy
    -- solo si ya terminó; igual que la lista de fechas de «Mi servicio».
    select s.id from scope s
    where extract(year from s.local_date) = p_year
      and (s.local_date < (now() at time zone 'America/Argentina/Buenos_Aires')::date
        or (s.local_date = (now() at time zone 'America/Argentina/Buenos_Aires')::date
            and s.status = 'finished'))
  ), candidates as (
    select mp.meeting_id, mp.team_id
    from public.assignments a
    join public.meeting_required_positions mp on mp.id = a.position_id
    where a.person_id = me and a.meeting_id in (select id from year_meetings)
    union
    select r.meeting_id, r.team_id from private.participation_records r
    where r.org_id = p_org and r.person_id = me and r.meeting_id in (select id from year_meetings)
    union
    select lp.meeting_id, tm.team_id
    from private.live_participants lp
    join public.team_memberships tm on tm.person_id = lp.person_id and tm.org_id = p_org
    where lp.person_id = me and lp.meeting_id in (select id from year_meetings)
  ), worked as (
    select c.meeting_id from candidates c
    where private.participation_effective(c.meeting_id, c.team_id, me) in ('worked', 'partial')
    union
    -- Fuera de equipo: manda el evento vigente de cada inscripción.
    select e.meeting_id from private.non_team_participation_events e
    where e.org_id = p_org and e.person_id = me and e.state in ('worked', 'partial')
      and e.meeting_id in (select id from year_meetings)
      and not exists (
        select 1 from private.non_team_participation_events newer
        where newer.meeting_id = e.meeting_id and newer.target_kind = e.target_kind
          and newer.target_id = e.target_id and newer.sequence > e.sequence)
  )
  select count(*) into total from worked;
  return coalesce(total, 0);
end $$;

revoke all on function public.my_participation_count(uuid, integer) from public, anon;
grant execute on function public.my_participation_count(uuid, integer) to authenticated;
