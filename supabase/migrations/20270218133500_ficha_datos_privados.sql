-- The ficha shows and corrects a person's internal note and birthday (owner
-- decision, 29/12/2026), for the audience decided on 03/11/2026: Admin, the
-- Coordinador and the Responsable of a team of the person
-- (private.can_read_person_private, not changed here).
--
--  * The note is never for the person it is about. The audience rule let a
--    Responsable (or Admin) read the note about themselves: note_read and
--    save_person_note now leave their own record out. This only narrows.
--  * One birthday: the one the account typed (profiles.birth_date) wins over
--    the one of the ficha. Only Admin could read that column, so
--    private.account_birthday answers its day and month to the audience above,
--    and the year only to Admin and to the person: who else gets year null.
--    While it exists the ficha's own birthday cannot be written.
--  * The state of the invitation: the Coordinador cannot read an invitation
--    they could not have sent. private.person_invitation gives the state and
--    its dates; never the email, the access offered, who sent it, the link or
--    its token. The request id goes only to whoever may already manage it.
--  * public.person_private_sheet reads all of it in one call. null = the caller
--    is not in the audience, so a failed read is never taken for «no data».
--  * set_person_note_guarded and set_person_birthday_guarded refuse the save
--    when the value is no longer the one the form was opened with. The two
--    without that check (set_person_note, set_person_birthday) had no caller
--    left: authenticated can no longer run them. Their private halves stay,
--    because create_directory_person runs as the caller and needs them.
--  * Line breaks are stored and compared as \n, like plainBreaks in the app.
--
-- No data changes.
--
-- Reverse:
--   grant execute on function public.set_person_note(uuid, uuid, text) to authenticated;
--   grant execute on function public.set_person_birthday(uuid, uuid, integer, integer, integer) to authenticated;
--   drop function public.set_person_note_guarded(uuid, uuid, text, text);
--   drop function public.set_person_birthday_guarded(uuid, uuid, integer, integer, integer, integer, integer, integer);
--   drop function private.save_person_note_guarded(uuid, uuid, text, text);
--   drop function private.save_person_birthday_guarded(uuid, uuid, integer, integer, integer, integer, integer, integer);
--   drop function public.person_private_sheet(uuid, uuid);
--   drop function private.person_invitation(uuid, uuid);
--   recreate private.save_person_note and private.save_person_birthday from
--   20261103091500_person_private_data.sql (with the errcodes of
--   20270218120300: Forbidden 42501, Invalid note CU109);
--   drop function private.account_birthday(uuid, uuid);
--   drop policy note_read on public.person_notes;
--   create policy note_read on public.person_notes for select to authenticated
--     using (private.can_read_person_private(org_id, person_id));

drop policy if exists note_read on public.person_notes;
create policy note_read on public.person_notes for select to authenticated
  using (private.can_read_person_private(org_id, person_id) and not private.my_person(org_id, person_id));

create or replace function private.account_birthday(p_org uuid, p_person uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
           'day', extract(day from p.birth_date)::integer,
           'month', extract(month from p.birth_date)::integer,
           'year', case when p.user_id = auth.uid() or private.can(p_org, 'administer')
                        then extract(year from p.birth_date)::integer end)
    from public.profiles p
    join public.memberships m on m.org_id = p.org_id and m.user_id = p.user_id and m.status <> 'deleted'
   where p.org_id = p_org and p.person_id = p_person and p.birth_date is not null
     and private.can_read_person_private(p_org, p_person)
   order by p.user_id
   limit 1
$$;
revoke all on function private.account_birthday(uuid, uuid) from public, anon;
grant execute on function private.account_birthday(uuid, uuid) to authenticated;

create or replace function private.person_invitation(p_org uuid, p_person uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when private.can_read_person_private(p_org, p_person) then jsonb_build_object(
    'account', exists(
      select 1 from public.profiles p
        join public.memberships m on m.org_id = p.org_id and m.user_id = p.user_id and m.status <> 'deleted'
       where p.org_id = p_org and p.person_id = p_person),
    'request', (
      select jsonb_build_object('status', r.status, 'sentAt', r.invited_at, 'expiresAt', r.expires_at,
                                'manage', case when private.can_manage_invitation(r.org_id, r.id) then r.id end)
        from public.directory_access_requests r
       where r.org_id = p_org and r.person_id = p_person),
    'link', (
      select jsonb_build_object('createdAt', l.created_at, 'expiresAt', l.expires_at)
        from public.member_invite_links l
       where l.org_id = p_org and l.person_id = p_person and l.purpose = 'link'
         and l.redeemed_at is null and l.cancelled_at is null
       order by l.expires_at desc, l.id
       limit 1)) end
$$;
revoke all on function private.person_invitation(uuid, uuid) from public, anon;
grant execute on function private.person_invitation(uuid, uuid) to authenticated;

-- Invoker on purpose: the note and the ficha's birthday go through RLS.
create or replace function public.person_private_sheet(p_org uuid, p_person uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select case when private.can_read_person_private(p_org, p_person) then jsonb_build_object(
    'own', private.my_person(p_org, p_person),
    'note', (select n.note from public.person_notes n where n.org_id = p_org and n.person_id = p_person),
    'birthday', (select jsonb_build_object('day', b.day, 'month', b.month, 'year', b.year)
                   from public.person_birthdays b where b.org_id = p_org and b.person_id = p_person),
    'accountBirthday', private.account_birthday(p_org, p_person),
    'invitation', private.person_invitation(p_org, p_person)) end
$$;
revoke all on function public.person_private_sheet(uuid, uuid) from public, anon;
grant execute on function public.person_private_sheet(uuid, uuid) to authenticated;

create or replace function private.save_person_birthday(p_org uuid, p_person uuid, p_day integer, p_month integer, p_year integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_read_person_private(p_org, p_person) then raise exception 'Forbidden' using errcode = '42501'; end if;
  if private.account_birthday(p_org, p_person) is not null then
    raise exception 'Birthday set by the account' using errcode = 'CU530';
  end if;
  if p_day is null and p_month is null and p_year is null then
    delete from public.person_birthdays where org_id = p_org and person_id = p_person;
    return;
  end if;
  begin
    insert into public.person_birthdays(org_id, person_id, day, month, year, updated_by)
    values(p_org, p_person, p_day, p_month, p_year, auth.uid())
    on conflict (org_id, person_id) do update
      set day = excluded.day, month = excluded.month, year = excluded.year, updated_by = excluded.updated_by, updated_at = now();
  exception when check_violation or not_null_violation or numeric_value_out_of_range then
    raise exception 'Invalid birthday';
  end;
end $$;
revoke all on function private.save_person_birthday(uuid, uuid, integer, integer, integer) from public, anon;
grant execute on function private.save_person_birthday(uuid, uuid, integer, integer, integer) to authenticated;

create or replace function private.save_person_note(p_org uuid, p_person uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare trimmed text := btrim(regexp_replace(coalesce(p_note, ''), E'\r\n?', E'\n', 'g'));
begin
  if not private.can_read_person_private(p_org, p_person) or private.my_person(p_org, p_person) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if trimmed = '' then
    delete from public.person_notes where org_id = p_org and person_id = p_person;
    return;
  end if;
  if length(trimmed) > 280 then raise exception 'Invalid note' using errcode = 'CU109'; end if;
  insert into public.person_notes(org_id, person_id, note, updated_by)
  values(p_org, p_person, trimmed, auth.uid())
  on conflict (org_id, person_id) do update set note = excluded.note, updated_by = excluded.updated_by, updated_at = now();
end $$;
revoke all on function private.save_person_note(uuid, uuid, text) from public, anon;
grant execute on function private.save_person_note(uuid, uuid, text) to authenticated;

-- The person's row is the lock: two saves that both started from «no note» have
-- no row of their own to wait on. Notes stored before this migration may still
-- have \r\n or \r, so both sides are compared with plain breaks.
create or replace function private.save_person_note_guarded(p_org uuid, p_person uuid, p_note text, p_expected text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_current text;
begin
  if not private.can_read_person_private(p_org, p_person) or private.my_person(p_org, p_person) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  perform 1 from public.people where org_id = p_org and id = p_person for no key update;
  select note into v_current from public.person_notes where org_id = p_org and person_id = p_person;
  if regexp_replace(coalesce(v_current, ''), E'\r\n?', E'\n', 'g')
     is distinct from regexp_replace(coalesce(p_expected, ''), E'\r\n?', E'\n', 'g') then
    raise exception 'Person data changed' using errcode = 'CU529';
  end if;
  perform private.save_person_note(p_org, p_person, p_note);
end $$;
revoke all on function private.save_person_note_guarded(uuid, uuid, text, text) from public, anon;
grant execute on function private.save_person_note_guarded(uuid, uuid, text, text) to authenticated;

create or replace function private.save_person_birthday_guarded(
  p_org uuid, p_person uuid, p_day integer, p_month integer, p_year integer,
  p_expected_day integer, p_expected_month integer, p_expected_year integer
) returns void language plpgsql security definer set search_path = '' as $$
declare v_day integer; v_month integer; v_year integer;
begin
  if not private.can_read_person_private(p_org, p_person) then raise exception 'Forbidden' using errcode = '42501'; end if;
  perform 1 from public.people where org_id = p_org and id = p_person for no key update;
  select day, month, year into v_day, v_month, v_year
    from public.person_birthdays where org_id = p_org and person_id = p_person;
  if v_day is distinct from p_expected_day or v_month is distinct from p_expected_month or v_year is distinct from p_expected_year then
    raise exception 'Person data changed' using errcode = 'CU529';
  end if;
  perform private.save_person_birthday(p_org, p_person, p_day, p_month, p_year);
end $$;
revoke all on function private.save_person_birthday_guarded(uuid, uuid, integer, integer, integer, integer, integer, integer) from public, anon;
grant execute on function private.save_person_birthday_guarded(uuid, uuid, integer, integer, integer, integer, integer, integer) to authenticated;

create or replace function public.set_person_note_guarded(p_org uuid, p_person uuid, p_note text, p_expected text) returns void
language sql security invoker set search_path = '' as $$
  select private.save_person_note_guarded(p_org, p_person, p_note, p_expected)
$$;
revoke all on function public.set_person_note_guarded(uuid, uuid, text, text) from public, anon;
grant execute on function public.set_person_note_guarded(uuid, uuid, text, text) to authenticated;

create or replace function public.set_person_birthday_guarded(
  p_org uuid, p_person uuid, p_day integer, p_month integer, p_year integer,
  p_expected_day integer, p_expected_month integer, p_expected_year integer
) returns void language sql security invoker set search_path = '' as $$
  select private.save_person_birthday_guarded(p_org, p_person, p_day, p_month, p_year, p_expected_day, p_expected_month, p_expected_year)
$$;
revoke all on function public.set_person_birthday_guarded(uuid, uuid, integer, integer, integer, integer, integer, integer) from public, anon;
grant execute on function public.set_person_birthday_guarded(uuid, uuid, integer, integer, integer, integer, integer, integer) to authenticated;

revoke all on function public.set_person_note(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.set_person_birthday(uuid, uuid, integer, integer, integer) from public, anon, authenticated;
