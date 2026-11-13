-- V2 E16 T2: a team in an invitation is an OFFER the invited person accepts.
--
--  * public.invitation_team_offers: one row per (invitation or link, team) with
--    the level offered, its state (pending/accepted/rejected/cancelled/expired),
--    its own expiry (30 days, the invitation's original one when converted) and
--    who answered and when. A link redemption has no invitation: link_id.
--  * Read: the invited account, whoever created the invitation, Administración.
--    Nobody writes the table directly: every change goes through a definer
--    function (the next migrations); anon has no access at all.
--  * private.create_offers_for_request: the one place offers are made from an
--    invitation. Administración by invitation stays direct (owner decision P2),
--    so it has none; Pastor is a special access, not a team, and stays direct.
--  * Owner decision P4: invitations that are pending today (account registered,
--    not yet claimed) become offers, keeping their original expiry.
-- Additive: a new table, a new function, rows inserted from existing pending
-- invitations; no existing row or function is changed here.

create table public.invitation_team_offers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  request_id uuid references public.directory_access_requests(id) on delete cascade,
  link_id uuid references public.member_invite_links(id) on delete cascade,
  person_id uuid not null references public.people(id),
  user_id uuid not null references auth.users(id),
  team_id uuid not null,
  level text not null check (level in ('responsible', 'collaborator')),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'cancelled', 'expired')),
  expires_at timestamptz not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  responded_by uuid references auth.users(id),
  responded_at timestamptz,
  foreign key (org_id, team_id) references public.teams(org_id, id),
  check ((request_id is null) <> (link_id is null)),
  check ((responded_at is null) = (responded_by is null) or status in ('cancelled', 'expired'))
);
create unique index invitation_team_offers_pending_request_team
  on public.invitation_team_offers(request_id, team_id) where status = 'pending' and request_id is not null;
create unique index invitation_team_offers_pending_link_team
  on public.invitation_team_offers(link_id, team_id) where status = 'pending' and link_id is not null;
create index invitation_team_offers_user_idx on public.invitation_team_offers(user_id, status);
create index invitation_team_offers_creator_idx on public.invitation_team_offers(created_by);

alter table public.invitation_team_offers enable row level security;
revoke all on public.invitation_team_offers from public, anon, authenticated;
grant select on public.invitation_team_offers to authenticated;
-- user_is_admin is not executable by the caller, so the policy goes through a
-- definer wrapper (same pattern as private.may_manage_request).
create function private.may_read_offer(p_org uuid, p_user uuid, p_created_by uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user = auth.uid() or p_created_by = auth.uid() or private.user_is_admin(p_org, auth.uid())
$$;
revoke all on function private.may_read_offer(uuid, uuid, uuid) from public, anon;
grant execute on function private.may_read_offer(uuid, uuid, uuid) to authenticated;
create policy offers_read on public.invitation_team_offers for select to authenticated
using (private.may_read_offer(org_id, user_id, created_by));

-- Offers for the teams of an invitation that is pending with a registered
-- account. Idempotent (a team that already has a pending offer is skipped).
create function private.create_offers_for_request(p_request uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare r public.directory_access_requests; n integer;
begin
  select * into r from public.directory_access_requests where id = p_request;
  if r.id is null or r.status <> 'pending' or r.user_id is null or r.requested_role is not null
     or r.special_role = 'admin' or r.expires_at is null then
    return 0;
  end if;
  insert into public.invitation_team_offers(org_id, request_id, person_id, user_id, team_id, level, status, expires_at, created_by)
  select r.org_id, r.id, r.person_id, r.user_id, (e ->> 'team')::uuid, e ->> 'level',
         case when r.expires_at < now() then 'expired' else 'pending' end, r.expires_at, r.created_by
    from jsonb_array_elements(r.area_levels) e
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function private.create_offers_for_request(uuid) from public, anon, authenticated;

-- P4: invitations pending today become offers with their original expiry.
select private.create_offers_for_request(id)
  from public.directory_access_requests
 where status = 'pending' and user_id is not null and requested_role is null;
