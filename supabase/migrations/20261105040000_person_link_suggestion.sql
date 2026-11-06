-- Friction-free account linking (owner request of 05/11/2026).
-- Linking an account to its directory person is NOT a permission: it only lets
-- the person see their own assignments and availability. Rules:
--   * never link on an email coincidence alone: the account's email must be
--     verified (Google, or the invitation link);
--   * an invitation for an admin / editor still waits for an administrator, but
--     the verified account is linked to the person it was invited as;
--   * an account without an invitation is only SUGGESTED a person (unique match
--     on the directory contact email) and links on explicit confirmation;
--   * nobody links to an arbitrary person: the server recomputes the suggestion.

create or replace function public.claim_my_invitation() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u record; r public.directory_access_requests; v_linked boolean := false;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select lower(email) as email, email_confirmed_at into u from auth.users where id = auth.uid();
  if u.email is null or u.email_confirmed_at is null then return jsonb_build_object('approved', false, 'reason', 'unverified'); end if;
  select * into r from public.directory_access_requests
   where user_id = auth.uid() and lower(email) = u.email and status = 'pending'
   order by invited_at desc nulls last limit 1 for update;
  if r.id is null then return jsonb_build_object('approved', false, 'reason', 'none'); end if;
  if r.expires_at is null or r.expires_at < now() then return jsonb_build_object('approved', false, 'reason', 'expired'); end if;
  if r.requested_role in ('admin', 'editor', 'planner') or r.special_role = 'admin' then
    -- Link, never grant: the access stays with an administrator.
    if exists(select 1 from public.memberships where org_id = r.org_id and user_id = auth.uid() and status <> 'suspended')
       and exists(select 1 from public.profiles where user_id = auth.uid() and (person_id is null or person_id = r.person_id))
       and not exists(select 1 from public.profiles where person_id = r.person_id and user_id <> auth.uid()) then
      perform private.link_member_person_core(r.org_id, auth.uid(), r.person_id);
      v_linked := true;
    end if;
    return jsonb_build_object('approved', false, 'reason', 'needs_admin', 'linked', v_linked);
  end if;
  if not exists(select 1 from public.memberships where org_id = r.org_id and user_id = auth.uid() and status = 'pending') then
    return jsonb_build_object('approved', false, 'reason', 'no_membership');
  end if;
  perform private.approve_directory_request(r.org_id, r.id, 'invitation', r.created_by);
  return jsonb_build_object('approved', true, 'orgId', r.org_id);
end $$;
revoke all on function public.claim_my_invitation() from public, anon;
grant execute on function public.claim_my_invitation() to authenticated;

create function public.my_person_suggestion() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u record; v_org uuid; v_person uuid; v_source text; v_n integer; v_name text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select lower(email) as email, email_confirmed_at into u from auth.users where id = auth.uid();
  if u.email is null or u.email_confirmed_at is null then return null; end if;
  if exists(select 1 from public.profiles where user_id = auth.uid() and person_id is not null) then return null; end if;

  select r.org_id, r.person_id into v_org, v_person
  from public.directory_access_requests r
  join public.memberships m on m.org_id = r.org_id and m.user_id = auth.uid() and m.status <> 'suspended'
  where r.user_id = auth.uid() and lower(r.email) = u.email and r.status = 'pending'
    and r.expires_at > now()
  order by r.invited_at desc nulls last limit 1;
  if found then
    v_source := 'invitation';
  else
    -- Exactly one active person with that contact email, in an org of the account.
    select count(*) into v_n
    from public.person_contacts pc
    join public.people p on p.org_id = pc.org_id and p.id = pc.person_id and p.active
    join public.memberships m on m.org_id = pc.org_id and m.user_id = auth.uid() and m.status <> 'suspended'
    where lower(pc.email) = u.email;
    if v_n <> 1 then return null; end if;
    select pc.org_id, pc.person_id into v_org, v_person
    from public.person_contacts pc
    join public.people p on p.org_id = pc.org_id and p.id = pc.person_id and p.active
    join public.memberships m on m.org_id = pc.org_id and m.user_id = auth.uid() and m.status <> 'suspended'
    where lower(pc.email) = u.email;
    v_source := 'contact_email';
  end if;

  if exists(select 1 from public.profiles where person_id = v_person) then return null; end if;
  -- A person with a live invitation for another account is that account's.
  if v_source = 'contact_email' and exists(
    select 1 from public.directory_access_requests r
    where r.person_id = v_person and r.status in ('pending', 'sending')
      and r.user_id is distinct from auth.uid() and (r.expires_at is null or r.expires_at > now())
  ) then return null; end if;
  select p.first_name || ' ' || p.last_name into v_name from public.people p where p.id = v_person;
  return jsonb_build_object('orgId', v_org, 'personId', v_person, 'name', v_name, 'source', v_source);
end $$;
revoke all on function public.my_person_suggestion() from public, anon;
grant execute on function public.my_person_suggestion() to authenticated;

-- One click. No arguments on purpose: the person comes from the server's own
-- suggestion, never from the client.
create function public.accept_my_person_suggestion() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s jsonb;
begin
  s := public.my_person_suggestion();
  if s is null then raise exception 'No suggestion'; end if;
  perform private.link_member_person_core((s ->> 'orgId')::uuid, auth.uid(), (s ->> 'personId')::uuid);
  return s;
end $$;
revoke all on function public.accept_my_person_suggestion() from public, anon;
grant execute on function public.accept_my_person_suggestion() to authenticated;
