-- Pasada Android (14/11/2026), rls-reviewer: create_member_link checked that
-- the team existed ("Invalid team") before checking the caller's permission
-- ("Forbidden"), so any signed-in user could tell an active team from a missing
-- one. Permission now comes first; the body is otherwise unchanged from
-- 20261122160000_invitation_reference.sql. Additive: create or replace keeps the
-- signature and the grants.
create or replace function public.create_member_link(p_org uuid, p_team uuid, p_reference text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_token text; v_id uuid; v_exp timestamptz; v_ref text := nullif(btrim(p_reference), '');
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not private.may_manage_link(p_org, p_team) then raise exception 'Forbidden'; end if;
  if v_ref is not null and char_length(v_ref) > 80 then raise exception 'Reference too long'; end if;
  if not exists(select 1 from public.teams where id = p_team and org_id = p_org and active) then
    raise exception 'Invalid team';
  end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.member_invite_links(org_id, team_id, token_hash, created_by, reference)
  values (p_org, p_team, encode(sha256(convert_to(v_token, 'utf8')), 'hex'), auth.uid(), v_ref)
  returning id, expires_at into v_id, v_exp;
  return jsonb_build_object('id', v_id, 'token', v_token, 'expiresAt', v_exp);
end $$;
