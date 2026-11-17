-- The decline reason becomes optional (owner decision 16/11/2026; reverses the
-- 26/10/2026 "mandatory reason" decision). Saying "No puedo" without a reason is
-- allowed. When one is written, the only limit is the maximum of 300 characters:
-- the old 3-character minimum is dropped on purpose (a short "No" or "Viaje" is a
-- valid answer, and a minimum on an optional field only gets in the way).
-- A decline without a reason still keeps its own history row, with a null reason.
alter table private.assignment_decline_reasons alter column reason drop not null;
alter table private.assignment_decline_reasons drop constraint assignment_decline_reasons_reason_check;
alter table private.assignment_decline_reasons add constraint assignment_decline_reasons_reason_check
  check(reason is null or char_length(reason)<=300);

-- Both functions are redefined from their CURRENT text (pg_get_functiondef), so
-- parameters, security definer, search_path, owner and grants are untouched
-- (CREATE OR REPLACE keeps the privileges). Each replacement must apply.
do $do$
declare def text; patched text;
begin
  def:=pg_get_functiondef('public.respond_assignments(uuid,uuid,public.confirmation_status,jsonb,text)'::regprocedure);
  patched:=replace(def,
    'and (reason is null or char_length(reason) not between 3 and 300) then',
    'and char_length(coalesce(reason,'''')) > 300 then');
  if patched=def then raise exception 'respond_assignments: reason check not found'; end if;
  def:=patched;
  patched:=replace(def,'Reason required','Reason too long');
  if patched=def then raise exception 'respond_assignments: message not found'; end if;
  def:=patched;
  -- Answering "No puedo" again with no reason must not erase the reason already given.
  patched:=replace(def,'set reason=edited_reason','set reason=coalesce(edited_reason,private.assignment_decline_reasons.reason)');
  if patched=def then raise exception 'respond_assignments: edit not found'; end if;
  execute patched;

  def:=pg_get_functiondef('private.notify_unavailable_response()'::regprocedure);
  patched:=replace(def,
    'jsonb_build_object(''reason'', d.reason)',
    'jsonb_strip_nulls(jsonb_build_object(''reason'', d.reason))');
  if patched=def then raise exception 'notify_unavailable_response: payload not found'; end if;
  execute patched;
end
$do$;
