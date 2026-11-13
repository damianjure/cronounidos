-- E12 audit fix: ensure_my_person no longer invents the provisional name
-- «Sin nombre». An account without a first name (profile placeholder
-- «Nueva cuenta» and no first_name) gets reason 'needs_name' and NO person; the
-- app sends it to «Completá tus datos» first, and the person is created once the
-- name exists. Everything else is unchanged (same guards, same grants).

create or replace function public.ensure_my_person() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  prof public.profiles;
  v_org uuid;
  v_n integer;
  v_first text;
  v_last text;
  v_person uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into prof from public.profiles where user_id = auth.uid() for update;
  if prof.user_id is null then return jsonb_build_object('linked', false, 'reason', 'no_profile'); end if;
  if prof.person_id is not null then
    return jsonb_build_object('linked', true, 'reason', 'already_linked', 'personId', prof.person_id);
  end if;

  select count(*) into v_n from public.memberships where user_id = auth.uid() and status = 'approved';
  if v_n = 0 then return jsonb_build_object('linked', false, 'reason', 'not_approved'); end if;
  if v_n > 1 then return jsonb_build_object('linked', false, 'reason', 'ambiguous'); end if;
  select org_id into v_org from public.memberships where user_id = auth.uid() and status = 'approved';

  if public.my_person_suggestion() is not null then
    return jsonb_build_object('linked', false, 'reason', 'suggestion');
  end if;

  v_first := nullif(btrim(prof.first_name), '');
  v_last := nullif(btrim(prof.last_name), '');
  -- «Nueva cuenta» is the profile's placeholder, not a name.
  if v_first is null and btrim(prof.display_name) not in ('', 'Nueva cuenta') then
    v_first := nullif(split_part(btrim(prof.display_name), ' ', 1), '');
    v_last := coalesce(v_last, nullif(btrim(substr(btrim(prof.display_name), length(v_first) + 1)), ''));
  end if;
  if v_first is null then
    return jsonb_build_object('linked', false, 'reason', 'needs_name');
  end if;
  v_first := left(v_first, 60);
  v_last := left(coalesce(v_last, ''), 60);

  insert into public.people(org_id, first_name, last_name) values (v_org, v_first, v_last)
  returning id into v_person;
  perform private.link_member_person_core(v_org, auth.uid(), v_person);
  return jsonb_build_object('linked', true, 'reason', 'created', 'personId', v_person);
end $$;
revoke all on function public.ensure_my_person() from public, anon;
grant execute on function public.ensure_my_person() to authenticated;
