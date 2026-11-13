-- V2 E16 T7: an account that already exists.
--
-- Raising a level (Integrante → Responsable) or adding a team through an
-- invitation is an OFFER (20261122100000: the additive claim now applies only
-- Administración and Pastor). The opposite direction is not an offer: lowering
-- a level or leaving a team through Administración's access editor applies at
-- once and the person is told by an internal notice, no email (acta L661).
--
-- public.save_member_access keeps its signature, grants, permission check and
-- effect (effective definition: 20261112120000). It only compares the account's
-- team levels before and after and notices every team that was lost or lowered;
-- raising, adding or repeating a level notices nothing. Administración's own
-- editor is the explicit grant tool and is not turned into an offer.
create or replace function public.save_member_access(p_org uuid, p_user uuid, p_person uuid, p_special text, p_areas jsonb, p_pastor boolean default null)
returns void language plpgsql security definer set search_path = '' as $$
declare before_roles jsonb; r record; v_who text;
begin
  if not private.can(p_org, 'administer') then raise exception 'Forbidden'; end if;
  select coalesce(jsonb_object_agg(team_id::text, level), '{}'::jsonb) into before_roles
    from public.area_roles where org_id = p_org and user_id = p_user;
  perform private.save_member_access_core(p_org, p_user, p_person, p_special, p_areas, auth.uid(), p_pastor);
  if p_user is distinct from auth.uid() then
    v_who := coalesce(private.person_label(p_org, auth.uid()), 'Administración');
    for r in
      select b.key as team_id, t.name
        from jsonb_each_text(before_roles) b
        join public.teams t on t.id = b.key::uuid and t.org_id = p_org
        left join public.area_roles a on a.org_id = p_org and a.user_id = p_user and a.team_id = b.key::uuid
       where a.team_id is null or (b.value = 'responsible' and a.level = 'collaborator')
    loop
      insert into public.assignment_notifications(org_id, user_id, meeting_id, kind, payload_json)
      values (p_org, p_user, null, 'access_reduced',
              jsonb_build_object('title', 'Acceso a ' || r.name, 'date', to_char(current_date, 'YYYY-MM-DD'), 'team', r.name, 'person', v_who));
    end loop;
  end if;
end $$;
revoke all on function public.save_member_access(uuid, uuid, uuid, text, jsonb, boolean) from public, anon;
grant execute on function public.save_member_access(uuid, uuid, uuid, text, jsonb, boolean) to authenticated;
