-- Field test (21/12/2026): the Pastor saved a new title but the programme kept
-- the old activity name. The name of an activity (meeting_blocks.name) is stored
-- apart from the message, so saving the message now also renames the activities
-- of THAT meeting (published and draft revision) whose name was the automatic
-- one: exactly the old title, or «Mensaje: » + the old title. A name somebody
-- typed by hand is never touched, and neither is another meeting that reuses
-- the message.

-- Published blocks are frozen. One narrow exception: a rename of `name` alone,
-- announced by the transaction-local flag only save_my_message sets. The
-- exception relies on no other function setting `app.renaming_message_block`;
-- clients cannot call set_config through PostgREST, and authenticated has no
-- direct write grant on meeting_blocks (other security-definer functions do write it).
create or replace function private.freeze_block() returns trigger language plpgsql security definer set search_path='' as $$
 declare r uuid; oldr uuid; begin
 if tg_table_name='meeting_blocks' then
 if tg_op<>'DELETE' then r=new.revision_id;end if;if tg_op<>'INSERT' then oldr=old.revision_id;end if;
 else
 if tg_op<>'DELETE' then select revision_id into r from public.meeting_blocks where id=new.block_id;end if;
 if tg_op<>'INSERT' then select revision_id into oldr from public.meeting_blocks where id=old.block_id;end if;
 end if;
 if tg_table_name='meeting_blocks' and tg_op='UPDATE'
   and coalesce(current_setting('app.renaming_message_block', true), '') = '1'
   and (to_jsonb(new) - 'name') = (to_jsonb(old) - 'name') then
   return new;
 end if;
 if exists(select 1 from public.meeting_revisions where id in (r,oldr) and published_at is not null) then raise exception 'Published content is immutable';end if;
 return case when tg_op='DELETE' then old else new end;end
$$;

create or replace function public.save_my_message(p_meeting uuid, p_message uuid, p_title text, p_slides_url text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_title text := btrim(p_title); v_old text;
begin
  if not private.preaches_message(p_meeting, p_message) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if private.message_used_elsewhere(p_message) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if v_title is null or char_length(v_title) not between 1 and 200 then raise exception 'Invalid message'; end if;
  select title into v_old from public.messages where id = p_message;
  update public.messages set title = v_title, slides_url = nullif(btrim(p_slides_url), '') where id = p_message;
  if v_old is distinct from v_title then
    perform set_config('app.renaming_message_block', '1', true);
    update public.meeting_blocks b
       set name = left(case when b.name = v_old then v_title else 'Mensaje: ' || v_title end, 200)
     where b.id in (
       select bm.block_id from public.block_messages bm
         join public.meeting_blocks bb on bb.id = bm.block_id
         join public.meetings m on bb.revision_id in (m.published_revision_id, m.draft_revision_id)
       where m.id = p_meeting and bm.message_id = p_message)
       and b.name in (v_old, 'Mensaje: ' || v_old);
    perform set_config('app.renaming_message_block', '', true);
  end if;
end $$;
revoke all on function public.save_my_message(uuid, uuid, text, text) from public, anon;
grant execute on function public.save_my_message(uuid, uuid, text, text) to authenticated;
