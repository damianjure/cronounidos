-- Changing a «puedo» must be said by the caller: a resent answer to a newer
-- question would otherwise flip it once that question is closed.
drop function public.answer_my_ask(uuid, public.confirmation_status, text);

create function public.answer_my_ask(p_meeting uuid, p_status public.confirmation_status,
  p_reason text default null, p_change boolean default false)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  reason text := nullif(btrim(p_reason), '');
  item record;
  changed integer := 0;
begin
  if auth.uid() is null or p_meeting is null
    or not exists (select 1 from private.my_asks(p_meeting)) then
    raise exception 'Not asked: not found';
  end if;
  if p_status is null or p_status not in ('confirmed', 'unavailable', 'unsure') then
    raise exception 'Invalid response';
  end if;
  if char_length(coalesce(reason, '')) > 300 then raise exception 'Reason too long'; end if;
  perform 1 from public.meetings where id = p_meeting for update;
  -- What the caller saw: a question still open, or a «puedo» to take back.
  if coalesce(p_change, false) = exists (select 1 from private.my_open_asks(p_meeting)) then
    raise exception 'Not asked';
  end if;
  for item in select * from private.my_answerable_asks(p_meeting) order by assignment_id loop
    if p_status = 'unavailable' then
      insert into private.assignment_decline_reasons(assignment_id, reason, at)
        values (item.assignment_id, reason, now());
    end if;
    update public.assignments set status = p_status, responded_at = now()
      where id = item.assignment_id and status is distinct from p_status;
    changed := changed + 1;
  end loop;
  -- Nothing of mine was asked there: the same answer for any meeting.
  if changed = 0 then raise exception 'Not asked'; end if;
  return changed;
end $$;
revoke all on function public.answer_my_ask(uuid, public.confirmation_status, text, boolean)
  from public, anon;
grant execute on function public.answer_my_ask(uuid, public.confirmation_status, text, boolean)
  to authenticated;
