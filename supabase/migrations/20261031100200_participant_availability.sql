-- Audit H3: participants and named parts are occupancies too. Reuse the
-- existing conflict fingerprints/justifications, not a second exception store.
create function private.require_participant_available(p_org uuid,p_meeting uuid,p_person uuid,p_day date) returns void
language plpgsql security definer set search_path='' as $$
begin
  if p_person is null then return; end if;
  if not exists(select 1 from public.people where id=p_person and org_id=p_org and active) then raise exception 'Person inactive'; end if;
  if exists(select 1 from public.person_unavailability where org_id=p_org and person_id=p_person and p_day between starts_on and ends_on)
    and not exists(select 1 from private.assignment_unavailability_overrides where meeting_id=p_meeting and person_id=p_person and org_id=p_org) then
    raise exception 'Person unavailable';
  end if;
end $$;
revoke all on function private.require_participant_available(uuid,uuid,uuid,date) from public,anon,authenticated;

create function private.guard_participant_availability() returns trigger
language plpgsql security definer set search_path='' as $$
declare m public.meetings; day date;
begin
  if new.status='unavailable' then return new; end if;
  if tg_op='UPDATE' and new.person_id is not distinct from old.person_id and new.status=old.status then return new; end if;
  select * into m from public.meetings where id=new.meeting_id;
  select coalesce(r.local_date,m.date) into day from public.meeting_revisions r where r.id=coalesce(m.published_revision_id,m.draft_revision_id);
  perform private.require_participant_available(new.org_id,new.meeting_id,new.person_id,coalesce(day,m.date));
  return new;
end $$;
revoke all on function private.guard_participant_availability() from public,anon,authenticated;
create trigger guard_participant_availability before insert or update of status,person_id on public.block_participants
for each row execute function private.guard_participant_availability();

create function private.guard_part_person_availability() returns trigger
language plpgsql security definer set search_path='' as $$
declare mid uuid; day date;
begin
  select r.meeting_id,coalesce(r.local_date,m.date) into mid,day from public.meeting_blocks b
  join public.meeting_revisions r on r.id=b.revision_id join public.meetings m on m.id=r.meeting_id where b.id=new.block_id;
  perform private.require_participant_available(new.org_id,mid,new.person_id,day);
  return new;
end $$;
revoke all on function private.guard_part_person_availability() from public,anon,authenticated;
create trigger guard_part_person_availability before insert or update of person_id on public.block_parts
for each row execute function private.guard_part_person_availability();

-- Extend the released query at its last UNION, preserving all original slots.
do $migration$
declare definition text; patched text;
begin
  definition := pg_get_functiondef('private.staffing_slots(uuid,uuid)'::regprocedure);
  patched := replace(definition, 'and d.duration>0', $slots$and d.duration>0
 union all
 select 'participant:'||x.id,x.person_id,b.team_id,b.meeting_id,b.starts,b.starts+b.duration_seconds*interval '1 second','Participante'
 from blocks b join public.block_participants x on x.meeting_id=b.meeting_id and x.block_key=b.client_key
 where x.person_id is not null and x.status<>'unavailable' and b.duration_seconds>0
 union all
 select 'part:'||b.meeting_id||':'||p.client_key,p.person_id,b.team_id,b.meeting_id,
 b.starts+coalesce((select sum(q.duration_seconds) from public.block_parts q where q.block_id=p.block_id and (q.sort_order,q.id)<(p.sort_order,p.id)),0)*interval '1 second',
 b.starts+(coalesce((select sum(q.duration_seconds) from public.block_parts q where q.block_id=p.block_id and (q.sort_order,q.id)<(p.sort_order,p.id)),0)+p.duration_seconds)*interval '1 second','Parte'
 from blocks b join public.block_parts p on p.block_id=b.id where p.person_id is not null and p.duration_seconds>0$slots$);
  if patched=definition then raise exception 'Expected staffing slot extension point not found'; end if;
  execute patched;

  definition := pg_get_functiondef('public.available_people_for_position(uuid)'::regprocedure);
  patched := replace(definition, 'and a.status <> ''unavailable''))', $busy$and a.status <> 'unavailable')
       or exists(select 1 from public.block_participants x where x.meeting_id=m.id and x.person_id=pe.id and x.status<>'unavailable'
         and exists(select 1 from public.meeting_blocks b where b.client_key=x.block_key and b.revision_id=coalesce(m.draft_revision_id,m.published_revision_id)))
       or exists(select 1 from public.block_parts p join public.meeting_blocks b on b.id=p.block_id
         where p.person_id=pe.id and b.revision_id=coalesce(m.draft_revision_id,m.published_revision_id)))$busy$);
  if patched=definition then raise exception 'Expected availability busy predicate not found'; end if;
  definition := patched;
  patched := replace(definition, 'and a.status = ''unavailable'');', $declined$and a.status = 'unavailable')
    and not exists(select 1 from public.block_participants x where x.meeting_id=m.id and x.person_id=pe.id and x.status='unavailable'
      and exists(select 1 from public.meeting_blocks b where b.client_key=x.block_key and b.revision_id=coalesce(m.draft_revision_id,m.published_revision_id)));$declined$);
  if patched=definition then raise exception 'Expected availability decline predicate not found'; end if;
  execute patched;
end $migration$;
