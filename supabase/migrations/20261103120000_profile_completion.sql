-- Profile completion: first entry asks for the data the sign-in did not bring.
-- Google (scopes openid/email/profile only) supplies name, email and picture;
-- the phone is never available from it, so every account is asked once.
-- phone, birth_date and the photo are readable only by the account itself and by
-- administrators of an organization the account belongs to (read_profiles /
-- private.shared_profile). Nothing here is exposed to anon or to other members.
alter table public.profiles
  add column first_name text check (first_name is null or char_length(first_name) between 1 and 60),
  add column last_name text check (last_name is null or char_length(last_name) between 1 and 60),
  add column phone text check (phone is null or (phone = btrim(phone) and length(phone) between 7 and 30 and phone ~ '^\+?[0-9 ().-]+$' and length(regexp_replace(phone, '[^0-9]', '', 'g')) between 7 and 15)),
  add column birth_date date check (birth_date is null or birth_date >= date '1900-01-01'),
  -- Path inside the private «avatars» bucket: always <user_id>/avatar.<ext>.
  add column avatar_path text,
  add column profile_completed_at timestamptz;
alter table public.profiles add constraint profiles_avatar_path_own
  check (avatar_path is null or avatar_path ~ ('^' || user_id::text || '/avatar\.(jpg|png|webp)$'));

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
-- p_avatar_path sets the photo (the file is uploaded by the caller's own session
-- beforehand); p_clear_avatar removes it; neither keeps the current one.
create function public.complete_my_profile(
  p_first text, p_last text, p_phone text default null, p_birth date default null,
  p_avatar_path text default null, p_clear_avatar boolean default false
) returns void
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
  if p_birth is not null and (p_birth < date '1900-01-01' or p_birth > current_date) then raise exception 'Invalid birth date'; end if;
  if p_avatar_path is not null and p_avatar_path !~ ('^' || auth.uid()::text || '/avatar\.(jpg|png|webp)$') then raise exception 'Invalid avatar path'; end if;
  update public.profiles
     set first_name = f, last_name = l, phone = ph, birth_date = p_birth,
         avatar_path = case when p_clear_avatar then null else coalesce(p_avatar_path, avatar_path) end,
         display_name = left(f || ' ' || l, 100),
         profile_completed_at = coalesce(profile_completed_at, now())
   where user_id = auth.uid();
  if not found then raise exception 'Profile unavailable'; end if;
end $$;
revoke all on function public.complete_my_profile(text, text, text, date, text, boolean) from public, anon;
grant execute on function public.complete_my_profile(text, text, text, date, text, boolean) to authenticated;

-- Who may read an avatar object: its owner, or an administrator of an
-- organization the owner belongs to. The uuid cast is guarded by the regex so a
-- malformed object name returns false instead of raising.
create function private.avatar_readable(p_name text) returns boolean
language sql stable set search_path = '' as $$
  select case
    when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then split_part(p_name, '/', 1)::uuid = auth.uid() or private.shared_profile(split_part(p_name, '/', 1)::uuid)
    else false end
$$;
revoke all on function private.avatar_readable(text) from public, anon;
grant execute on function private.avatar_readable(text) to authenticated;

-- Private bucket. The DO guard keeps PGlite schema tests independent of Supabase
-- Storage; hosted/local Supabase installs the real policies. Each person writes
-- only inside their own folder, only one of three image types, up to 1 MB (the
-- browser shrinks photos to a few dozen KB before sending).
do $setup$
begin
  if to_regclass('storage.objects') is null then return; end if;
  insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
  values ('avatars', 'avatars', false, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
  execute 'drop policy if exists avatars_read on storage.objects';
  execute 'drop policy if exists avatars_insert on storage.objects';
  execute 'drop policy if exists avatars_update on storage.objects';
  execute 'drop policy if exists avatars_delete on storage.objects';
  execute $sql$create policy avatars_read on storage.objects for select to authenticated
    using (bucket_id = 'avatars' and private.avatar_readable(name))$sql$;
  execute $sql$create policy avatars_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'avatars' and name ~ ('^' || (select auth.uid())::text || '/avatar\.(jpg|png|webp)$'))$sql$;
  execute $sql$create policy avatars_update on storage.objects for update to authenticated
    using (bucket_id = 'avatars' and name ~ ('^' || (select auth.uid())::text || '/avatar\.(jpg|png|webp)$'))
    with check (bucket_id = 'avatars' and name ~ ('^' || (select auth.uid())::text || '/avatar\.(jpg|png|webp)$'))$sql$;
  execute $sql$create policy avatars_delete on storage.objects for delete to authenticated
    using (bucket_id = 'avatars' and split_part(name, '/', 1) = (select auth.uid())::text)$sql$;
end
$setup$;
