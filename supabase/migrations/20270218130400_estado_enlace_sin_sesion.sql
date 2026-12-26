-- `/unirse` without a session: a used, expired or unknown link said «Te
-- invitaron a unirte a un equipo» and only failed after the account was made.
--
-- One narrow read for anon: a state word for a token the caller already holds,
-- never the team, the organization, the person or the level. The checks mirror
-- public.peek_member_link (20270218130100); the ones about the record of a
-- person link, or about whoever made it, collapse into «unusable».
-- peek_member_link is unchanged and stays closed to anon.
--
-- Additive: one new function. Reverse:
--   drop function public.member_link_state(text);

create or replace function public.member_link_state(p_token text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare l public.member_invite_links;
begin
  if p_token is null or length(p_token) not between 20 and 200 then return 'invalid'; end if;
  select * into l from public.member_invite_links where token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex');
  if not found then return 'invalid'; end if;
  if l.redeemed_at is not null then return 'accepted'; end if;
  if l.cancelled_at is not null then return 'cancelled'; end if;
  if l.expires_at < now() then return 'expired'; end if;
  if l.person_id is not null and (
    not exists(select 1 from public.people where id = l.person_id and org_id = l.org_id and active)
    or exists(select 1 from public.profiles where person_id = l.person_id)
    -- The person's own pending invitation is not «reserved» for them, and
    -- without a session nobody knows who asks: redeeming decides.
    or (auth.uid() is not null and private.person_record_reserved(l.person_id))
    or not private.may_manage_link_as(l.created_by, l.org_id, l.team_id)
    or not private.may_link_person(l.created_by, l.org_id, l.team_id, l.person_id)
  ) then
    return 'unusable';
  end if;
  return 'pending';
end $$;
revoke all on function public.member_link_state(text) from public;
grant execute on function public.member_link_state(text) to anon, authenticated;
