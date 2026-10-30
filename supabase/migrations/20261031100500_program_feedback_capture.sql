-- H6: the newer participant/part models must reach the existing idempotent
-- feedback capture. Groups are not expanded into unknown member identities.
do $migration$
declare definition text; patched text;
begin
  definition := pg_get_functiondef('private.capture_live_plan()'::regprocedure);
  patched := replace(definition,'loop perform private.capture_live_participant(new.meeting_id,person);end loop;', $capture$union select x.person_id from public.block_participants x
 join public.meeting_blocks b on b.client_key=x.block_key and b.revision_id=new.revision_id
 where x.meeting_id=new.meeting_id and x.person_id is not null and x.status<>'unavailable'
 union select p.person_id from public.block_parts p join public.meeting_blocks b on b.id=p.block_id
 where b.revision_id=new.revision_id and p.person_id is not null
 loop perform private.capture_live_participant(new.meeting_id,person);end loop;$capture$);
  if patched=definition then raise exception 'Expected live plan capture loop not found'; end if;
  execute patched;
end $migration$;

create function private.capture_program_participant() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.person_id is not null and new.status<>'unavailable' and exists(
    select 1 from public.meeting_live_state s join public.meeting_blocks b on b.revision_id=s.revision_id
    where s.meeting_id=new.meeting_id and s.status='running' and b.client_key=new.block_key) then
    perform private.capture_live_participant(new.meeting_id,new.person_id);
  end if;
  return null;
end $$;
revoke all on function private.capture_program_participant() from public,anon,authenticated;
create trigger capture_program_participant after insert or update of status on public.block_participants
for each row execute function private.capture_program_participant();
