-- Profile completion: first entry asks for the data the sign-in did not bring.
-- Google (scopes openid/email/profile only) supplies name and email; the phone
-- is never available from it, so every account is asked once.
-- phone is readable only by the account itself and by administrators of an
-- organization the account belongs to (read_profiles / private.shared_profile).
alter table public.profiles
  add column first_name text check (first_name is null or char_length(first_name) between 1 and 60),
  add column last_name text check (last_name is null or char_length(last_name) between 1 and 60),
  add column phone text check (phone is null or (phone = btrim(phone) and length(phone) between 7 and 30 and phone ~ '^\+?[0-9 ().-]+$' and length(regexp_replace(phone, '[^0-9]', '', 'g')) between 7 and 15)),
  add column profile_completed_at timestamptz;

-- Accounts that already work are not sent back through the form.
update public.profiles set profile_completed_at = approved_at where approved_at is not null;

-- Google puts full_name/name/given_name/family_name in raw_user_meta_data; the
-- email form puts display_name. Before this, a Google account was left as
-- «Nueva cuenta». The values only prefill the form; nothing here grants access.
create or replace function private.new_profile() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  full_name text := coalesce(nullif(btrim(m->>'display_name'), ''), nullif(btrim(m->>'full_name'), ''), nullif(btrim(m->>'name'), ''));
  given text := nullif(btrim(left(btrim(m->>'given_name'), 60)), '');
  family text := nullif(btrim(left(btrim(m->>'family_name'), 60)), '');
begin
  insert into public.profiles(user_id, display_name, email, first_name, last_name)
  values (new.id, left(coalesce(full_name, 'Nueva cuenta'), 100), new.email, given, family);
  return new;
end $$;

-- Only the caller's own profile, and only these columns: there is no UPDATE
-- policy on profiles, so this is the single way a person writes their data.
create function public.complete_my_profile(p_first text, p_last text, p_phone text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  f text := btrim(coalesce(p_first, ''));
  l text := btrim(coalesce(p_last, ''));
  ph text := nullif(btrim(coalesce(p_phone, '')), '');
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if char_length(f) not between 1 and 60 or char_length(l) not between 1 and 60 then raise exception 'Invalid name'; end if;
  if ph is not null and not (length(ph) between 7 and 30 and ph ~ '^\+?[0-9 ().-]+$' and length(regexp_replace(ph, '[^0-9]', '', 'g')) between 7 and 15) then
    raise exception 'Invalid phone';
  end if;
  update public.profiles
     set first_name = f, last_name = l, phone = ph,
         display_name = left(f || ' ' || l, 100),
         profile_completed_at = coalesce(profile_completed_at, now())
   where user_id = auth.uid();
  if not found then raise exception 'Profile unavailable'; end if;
end $$;
revoke all on function public.complete_my_profile(text, text, text) from public, anon;
grant execute on function public.complete_my_profile(text, text, text) to authenticated;
