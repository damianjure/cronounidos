-- Who wrote the note on an assignment (owner decision 30/11/2026): the card in
-- «Respuestas» shows «Nombre, encargado» and the date. Only the LAST author and
-- date are kept (the note is one text, not a history); clearing the text keeps
-- the row's author/date of that edit and the screen shows nothing without text.
-- Nothing here widens who can read the note (same read policy and same reads).

alter table public.assignments
  add column manager_note_by uuid,
  add column manager_note_at timestamptz;

-- The author's name for a screen. A deleted account keeps its profile row,
-- scrubbed to «Cuenta eliminada» (account deletion) but still linked to its
-- person, so that mark is checked FIRST and the real name never shows. The
-- client cannot read other people's profiles, hence the name is resolved here.
create function private.note_author(p_org uuid, p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when pr.display_name = 'Cuenta eliminada' then 'Cuenta eliminada'
    else coalesce(private.person_label(p_org, p_user), nullif(btrim(pr.display_name), ''), 'Sin nombre')
  end
  from public.profiles pr where pr.user_id = p_user
$$;
revoke all on function private.note_author(uuid, uuid) from public, anon, authenticated;

create or replace function public.set_assignment_note(p_assignment uuid, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.assignments; m public.meetings; note text := nullif(btrim(p_note), '');
begin
  if auth.uid() is null then raise exception 'Forbidden'; end if;
  select * into a from public.assignments where id = p_assignment;
  if a.id is null or not private.assignment_can(a.id, 'assign') then raise exception 'Forbidden'; end if;
  select * into m from public.meetings
    where id = a.meeting_id and private.rehearsal_ok(id) for update;
  if m.id is null then raise exception 'Forbidden'; end if;
  if m.status in ('finished', 'cancelled') then raise exception 'Meeting closed'; end if;
  if char_length(coalesce(note, '')) > 300 then raise exception 'Note too long'; end if;
  select * into a from public.assignments where id = p_assignment for update;
  if a.replaced_by_id is not null then raise exception 'Assignment no longer current'; end if;
  update public.assignments
     set manager_note = note, manager_note_by = auth.uid(), manager_note_at = now()
   where id = a.id and manager_note is distinct from note;
end $$;

-- Redefine from the CURRENT text (every replacement must apply or this fails).
do $do$
declare r record; fid oid; def text; patched text;
begin
  for r in select * from (values
    -- A note edit is not a status change: it still leaves no history row.
    ('private', 'audit_assignment',
      $a$-'manager_note')=(to_jsonb(old)-'manager_note')$a$,
      $a$-'manager_note'-'manager_note_by'-'manager_note_at')=(to_jsonb(old)-'manager_note'-'manager_note_by'-'manager_note_at')$a$),
    ('public', 'get_meeting_confirmations',
      $a$'note',a.manager_note,$a$,
      $a$'note',a.manager_note,'noteBy',private.note_author(a.org_id,a.manager_note_by),'noteAt',a.manager_note_at,$a$)
  ) as v(sch, fname, old_text, new_text)
  loop
    select p.oid into fid from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname = r.sch and p.proname = r.fname;
    if fid is null then raise exception '%.%: function not found', r.sch, r.fname; end if;
    def := pg_catalog.pg_get_functiondef(fid);
    patched := replace(def, r.old_text, r.new_text);
    if patched = def then raise exception '%.%: anchor not found', r.sch, r.fname; end if;
    execute patched;
  end loop;
end
$do$;
