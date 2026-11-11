-- V2 etapa 3 (2/2): the one-use link for Integrantes.
-- A link carries no email and no person: whoever signs in with a VERIFIED email
-- and confirms joins the team as Integrante and nothing else. Opening it
-- consumes nothing; only redeem_member_link does, once. It lasts 30 days and can
-- be cancelled. The Programa team is excluded: an Integrante de Programa derives
-- plan and edit_schedule for the whole organization, too much for a link with
-- no name on it (that invitation goes by email, to a named person).
-- Only the sha256 of the token is stored; the token is shown once, at creation.
-- Redeeming re-checks that the creator may still give it (user_may_invite).
create table public.member_invite_links (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  team_id uuid not null,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  cancelled_at timestamptz,
  redeemed_by uuid references auth.users(id),
  redeemed_at timestamptz,
  foreign key (org_id, team_id) references public.teams(org_id, id),
  check ((redeemed_at is null) = (redeemed_by is null))
);
create index member_invite_links_team_idx on public.member_invite_links(org_id, team_id);
alter table public.member_invite_links enable row level security;

create function private.may_manage_link(p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.user_may_invite(p_org, auth.uid(), null,
    jsonb_build_array(jsonb_build_object('team', p_team, 'level', 'collaborator')), null)
$$;
revoke all on function private.may_manage_link(uuid, uuid) from public, anon;
grant execute on function private.may_manage_link(uuid, uuid) to authenticated;
create policy read_links on public.member_invite_links for select to authenticated
using (private.may_manage_link(org_id, team_id));
revoke all on public.member_invite_links from public, anon, authenticated;
grant select on public.member_invite_links to authenticated;

create function public.create_member_link(p_org uuid, p_team uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_token text; v_id uuid; v_exp timestamptz;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.teams where id = p_team and org_id = p_org and active and area_key is distinct from 'program') then
    raise exception 'Invalid team';
  end if;
  if not private.may_manage_link(p_org, p_team) then raise exception 'Forbidden'; end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.member_invite_links(org_id, team_id, token_hash, created_by)
  values (p_org, p_team, encode(sha256(convert_to(v_token, 'utf8')), 'hex'), auth.uid())
  returning id, expires_at into v_id, v_exp;
  return jsonb_build_object('id', v_id, 'token', v_token, 'expiresAt', v_exp);
end $$;

create function public.cancel_member_link(p_org uuid, p_link uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare l public.member_invite_links;
begin
  select * into l from public.member_invite_links where id = p_link and org_id = p_org for update;
  if not found then return false; end if;
  if not private.may_manage_link(l.org_id, l.team_id) then raise exception 'Forbidden'; end if;
  update public.member_invite_links set cancelled_at = now()
   where id = l.id and cancelled_at is null and redeemed_at is null;
  return found;
end $$;

-- What a signed-in visitor sees on opening the link. Consumes nothing. Anonymous
-- callers cannot ask (the project's contract keeps anon off every definer
-- function): a visitor who is not signed in sees a generic page and the
-- details appear after signing in. A valid link reveals only the team and
-- organization names.
create function public.peek_member_link(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare l public.member_invite_links;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_token is null or length(p_token) not between 20 and 200 then return jsonb_build_object('state', 'invalid'); end if;
  select * into l from public.member_invite_links where token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex');
  if not found then return jsonb_build_object('state', 'invalid'); end if;
  if l.redeemed_at is not null then return jsonb_build_object('state', 'accepted'); end if;
  if l.cancelled_at is not null then return jsonb_build_object('state', 'cancelled'); end if;
  if l.expires_at < now() then return jsonb_build_object('state', 'expired'); end if;
  return jsonb_build_object('state', 'pending',
    'team', (select t.name from public.teams t where t.id = l.team_id),
    'org', (select o.name from public.organizations o where o.id = l.org_id));
end $$;

create function public.redeem_member_link(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u record; l public.member_invite_links; mem public.member_status; prof public.profiles; v_person uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select lower(email) as email, email_confirmed_at into u from auth.users where id = auth.uid();
  if u.email is null or u.email_confirmed_at is null then return jsonb_build_object('joined', false, 'reason', 'unverified'); end if;
  if p_token is null or length(p_token) not between 20 and 200 then return jsonb_build_object('joined', false, 'reason', 'invalid'); end if;
  -- The row lock makes two accounts that redeem at once take turns: the second
  -- one finds it used.
  select * into l from public.member_invite_links where token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex') for update;
  if not found then return jsonb_build_object('joined', false, 'reason', 'invalid'); end if;
  if l.redeemed_at is not null then return jsonb_build_object('joined', false, 'reason', 'used'); end if;
  if l.cancelled_at is not null then return jsonb_build_object('joined', false, 'reason', 'cancelled'); end if;
  if l.expires_at < now() then return jsonb_build_object('joined', false, 'reason', 'expired'); end if;
  if not exists(select 1 from public.teams where id = l.team_id and org_id = l.org_id and active and area_key is distinct from 'program') then
    return jsonb_build_object('joined', false, 'reason', 'invalid');
  end if;
  if not private.may_manage_link_as(l.created_by, l.org_id, l.team_id) then
    return jsonb_build_object('joined', false, 'reason', 'inviter_revoked');
  end if;
  insert into public.memberships(org_id, user_id) values (l.org_id, auth.uid()) on conflict (org_id, user_id) do nothing;
  select status into mem from public.memberships where org_id = l.org_id and user_id = auth.uid();
  if mem = 'suspended' then return jsonb_build_object('joined', false, 'reason', 'suspended'); end if;
  select * into prof from public.profiles where user_id = auth.uid() for update;
  if prof.person_id is not null and prof.org_id is distinct from l.org_id then
    return jsonb_build_object('joined', false, 'reason', 'identity_conflict');
  end if;
  if exists(select 1 from public.area_roles where org_id = l.org_id and user_id = auth.uid() and team_id = l.team_id) then
    return jsonb_build_object('joined', false, 'reason', 'already_member');
  end if;
  v_person := prof.person_id;
  if v_person is null then
    insert into public.people(org_id, first_name, last_name)
    values (l.org_id,
            coalesce(nullif(btrim(prof.first_name), ''), nullif(btrim(prof.display_name), ''), 'Nueva persona'),
            coalesce(nullif(btrim(prof.last_name), ''), '(sin apellido)'))
    returning id into v_person;
  end if;
  insert into public.team_memberships(org_id, team_id, person_id) values (l.org_id, l.team_id, v_person)
  on conflict (team_id, person_id) do nothing;
  perform private.apply_access_additive(l.org_id, auth.uid(), v_person, null,
    jsonb_build_array(jsonb_build_object('team', l.team_id, 'level', 'collaborator')), l.created_by);
  update public.member_invite_links set redeemed_by = auth.uid(), redeemed_at = now() where id = l.id;
  return jsonb_build_object('joined', true, 'orgId', l.org_id, 'teamId', l.team_id);
end $$;

create function private.may_manage_link_as(p_user uuid, p_org uuid, p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.user_may_invite(p_org, p_user, null,
    jsonb_build_array(jsonb_build_object('team', p_team, 'level', 'collaborator')), null)
$$;
revoke all on function private.may_manage_link_as(uuid, uuid, uuid) from public, anon, authenticated;

revoke all on function public.create_member_link(uuid, uuid), public.cancel_member_link(uuid, uuid),
  public.peek_member_link(text), public.redeem_member_link(text) from public, anon;
grant execute on function public.create_member_link(uuid, uuid), public.cancel_member_link(uuid, uuid),
  public.peek_member_link(text), public.redeem_member_link(text) to authenticated;
