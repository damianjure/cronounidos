-- «Quitar del puesto» (owner decision 26/12/2026): whoever may put a person in
-- a post may also take them off and leave it empty. It is not an answer: the
-- row keeps the status it had, so nothing says the person could not.
-- A released assignment points to itself in `replaced_by_id`: every reader that
-- asks for the current holder (`replaced_by_id is null`) already leaves it out,
-- and the notices that follow the plan tell the person by themselves when the
-- meeting is published. Only two functions looked at who came next: the check
-- of the replacement chain and the history of the post.
-- Reverse: delete the self references, drop the function and put back both
-- bodies of 20270218131400.
create or replace function private.validate_replacement_chain() returns trigger
language plpgsql security definer set search_path = '' as $function$
declare a public.assignments; successor public.assignments;
begin
 select * into a from public.assignments where id=new.id;
 -- Released: nobody comes next.
 if not found or a.replaced_by_id is null or a.replaced_by_id=a.id then return null;end if;
 select * into successor from public.assignments where id=a.replaced_by_id;
 if not found or successor.org_id<>a.org_id or successor.meeting_id<>a.meeting_id or successor.position_id is distinct from a.position_id then raise exception 'Invalid replacement';end if;
 if exists(with recursive chain(id,next_id,path,cycle) as (
 select successor.id,nullif(successor.replaced_by_id,successor.id),array[a.id,successor.id],successor.id=a.id
 union all select x.id,nullif(x.replaced_by_id,x.id),c.path||x.id,x.id=any(c.path) from public.assignments x join chain c on x.id=c.next_id where not c.cycle)
 select 1 from chain where cycle) then raise exception 'Replacement cycle';end if;
 return null;
end $function$;

create or replace function public.release_meeting_position(
  p_position uuid, p_version integer, p_expected uuid,
  p_status public.confirmation_status, p_responded_at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; p public.meeting_required_positions; a public.assignments;
begin
  select * into p from public.meeting_required_positions where id = p_position;
  if not found then raise exception 'Forbidden' using errcode = '42501'; end if;
  select * into m from public.meetings where id = p.meeting_id and private.rehearsal_ok(p.meeting_id) for update;
  -- The same people who may staff the post (staff_meeting_position).
  if not coalesce(private.can_assign_in_team(m.org_id, p.team_id)
      and private.can(m.org_id, 'read_people', p.team_id), false) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if p_version is null or p_version <> m.version then raise exception 'Staffing conflict' using errcode = 'CU102'; end if;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed' using errcode = 'CU002'; end if;
  select * into a from public.assignments
   where id = p_expected and position_id = p.id and replaced_by_id is null for update;
  if not found or a.status is distinct from p_status or a.responded_at is distinct from p_responded_at then
    raise exception 'Staffing conflict' using errcode = 'CU102';
  end if;
  update public.assignments set replaced_by_id = id where id = a.id;
  -- What was still being asked about this post has nobody behind it any more.
  update public.swap_requests set status = 'cancelled', decided_at = clock_timestamp()
   where assignment_id = a.id and status = 'pending';
  update public.live_replacements set status = 'cancelled', decided_at = clock_timestamp()
   where assignment_id = a.id and status in ('needed', 'proposed');
  update public.meetings set version = version + 1 where id = m.id;
end $$;
revoke all on function public.release_meeting_position(uuid, integer, uuid, public.confirmation_status, timestamptz) from public, anon;
grant execute on function public.release_meeting_position(uuid, integer, uuid, public.confirmation_status, timestamptz) to authenticated;

do $patch$
declare body text; patched text;
begin
  body = pg_get_functiondef('public.get_meeting_staffing(uuid)'::regprocedure);
  if position('''released''' in body) = 0 then
    -- `replaced` keeps its text (an earlier migration looks for it): a released
    -- row says both, and the app reads `released` first.
    patched = replace(body, $a$s.id=a.replaced_by_id),'at',$a$,
      $a$s.id=a.replaced_by_id and s.id<>a.id),'released',coalesce(a.replaced_by_id=a.id,false),'at',$a$);
    if patched = body then raise exception 'get_meeting_staffing: successor name not found'; end if;
    body = patched;
    patched = replace(body, $a$s.id=a.replaced_by_id),
      'replacementName'$a$, $a$s.id=a.replaced_by_id and s.id<>a.id),
      'replacementName'$a$);
    if patched = body then raise exception 'get_meeting_staffing: successor not found'; end if;
    execute patched;
  end if;
end $patch$;
