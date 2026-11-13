-- V2 E16 T10: a reference or nickname on the one-use link (acta L643). It is
-- how whoever creates the link tells it apart in their own list; it is not sent
-- to anyone. At most 80 characters; blank means none. Read like the rest of the
-- link: only by who may manage it (policy read_links, unchanged).
-- create_member_link keeps its effective body (20261114130000) and gains an
-- optional third argument, so the previous two-argument call still resolves.
alter table public.member_invite_links
  add column reference text check (reference is null or char_length(reference) <= 80);

drop function public.create_member_link(uuid, uuid);
create function public.create_member_link(p_org uuid, p_team uuid, p_reference text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_token text; v_id uuid; v_exp timestamptz; v_ref text := nullif(btrim(p_reference), '');
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if v_ref is not null and char_length(v_ref) > 80 then raise exception 'Reference too long'; end if;
  if not exists(select 1 from public.teams where id = p_team and org_id = p_org and active) then
    raise exception 'Invalid team';
  end if;
  if not private.may_manage_link(p_org, p_team) then raise exception 'Forbidden'; end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.member_invite_links(org_id, team_id, token_hash, created_by, reference)
  values (p_org, p_team, encode(sha256(convert_to(v_token, 'utf8')), 'hex'), auth.uid(), v_ref)
  returning id, expires_at into v_id, v_exp;
  return jsonb_build_object('id', v_id, 'token', v_token, 'expiresAt', v_exp);
end $$;
revoke all on function public.create_member_link(uuid, uuid, text) from public, anon;
grant execute on function public.create_member_link(uuid, uuid, text) to authenticated;
