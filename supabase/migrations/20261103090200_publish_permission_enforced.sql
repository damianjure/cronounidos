-- Depends on earlier migrations by TEXT REPLACEMENT, not by redefinition: the
-- DO block below rewrites the live function bodies with pg_get_functiondef and
-- fails loudly if the expected text is gone. It expects:
--   publish_revision      as defined by 20261014042412_meeting_editor.sql (plan guard)
--                         with the version guard from 20261016024704_repair_sprint2_contracts.sql
--   approve_member        as defined by 20261021164630_editor_contact_contract.sql
--                         (planner and editor presets)
--   save_member_access    as defined by 20261028091000_area_roles.sql (production preset)
-- Any later migration that redefines one of them must be applied after this one
-- keeping `publish` in its guard/preset, or this file must be updated first.

-- Editing the draft and publishing it become separate permissions.
-- Drafting keeps using editor_allowed (plan + read_content + read_people +
-- assign|edit_schedule); publishing now also needs `publish` (added to the
-- enum by 20261103090100). `administer` satisfies it through private.can.

-- Nobody loses today's ability to publish: every org-wide `plan` holder gets
-- `publish`, keeping the origin (`source`) of the plan grant so a Producción
-- resync still owns it. Team-scoped plan grants never satisfied private.can
-- without a team, so they publish nothing today and receive nothing here.
insert into public.permission_grants(org_id,subject_user_id,team_id,permission,granted_by,source)
select org_id,subject_user_id,null,'publish',granted_by,source
from public.permission_grants where permission='plan' and team_id is null
on conflict do nothing;

do $$
declare definition text; old_text text; new_text text;
begin
  -- publish_revision is the only place that moves published_revision_id;
  -- publish_editor_snapshot reaches it, so one guard covers both entry points.
  definition = pg_catalog.pg_get_functiondef('public.publish_revision(uuid,uuid,integer)'::regprocedure);
  old_text = 'not private.can(m.org_id,''plan'') then raise exception ''Forbidden'';end if;';
  new_text = old_text || E'\n if not private.can(m.org_id,''publish'') then raise exception ''Publish permission required'';end if;';
  if position(old_text in definition) = 0 then raise exception 'Expected plan guard not found in publish_revision'; end if;
  execute replace(definition, old_text, new_text);

  definition = pg_catalog.pg_get_functiondef('public.approve_member(uuid,uuid,text,uuid)'::regprocedure);
  old_text = '''read_content'',''operate_live'',''manage_contacts'']::public.permission_action[]';
  if position(old_text in definition) = 0 then raise exception 'Expected planner preset not found in approve_member'; end if;
  definition = replace(definition, old_text, '''read_content'',''operate_live'',''manage_contacts'',''publish'']::public.permission_action[]');
  old_text = '''plan'',''edit_schedule'',''read_people'',''read_content'']::public.permission_action[]';
  if position(old_text in definition) = 0 then raise exception 'Expected editor preset not found in approve_member'; end if;
  execute replace(definition, old_text, '''plan'',''edit_schedule'',''read_people'',''read_content'',''publish'']::public.permission_action[]');

  definition = pg_catalog.pg_get_functiondef('public.save_member_access(uuid,uuid,uuid,text,jsonb)'::regprocedure);
  old_text = 'when ''production'' then array[''plan'',''assign'',''edit_roles'',''confirm'',''read_people'',''read_content'',''operate_live'']';
  if position(old_text in definition) = 0 then raise exception 'Expected production preset not found in save_member_access'; end if;
  execute replace(definition, old_text, 'when ''production'' then array[''plan'',''assign'',''edit_roles'',''confirm'',''read_people'',''read_content'',''operate_live'',''publish'']');
end $$;

-- UI helper: mirrors the database check so the editor can hide "Publicar".
create function public.can_publish_meetings(p_org uuid) returns boolean
language sql stable security invoker set search_path='' as $$
 select private.can(p_org,'plan') and private.can(p_org,'publish')
$$;
revoke all on function public.can_publish_meetings(uuid) from public,anon;
grant execute on function public.can_publish_meetings(uuid) to authenticated;
