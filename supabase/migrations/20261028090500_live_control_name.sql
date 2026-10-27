-- Name the live controller (pending list 27/10/2026): consoles showed only
-- "another person". The display name is readable by whoever may already read
-- the control state; the user id still never leaves the private table.
create or replace function public.get_live_control(p_meeting uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare m public.meetings; c private.live_control; holder text;
begin
 select * into m from public.meetings where id=p_meeting;
 if not found or not(private.can(m.org_id,'read_agenda') or private.can(m.org_id,'plan') or private.can(m.org_id,'operate_live')) then raise exception 'Forbidden';end if;
 select * into c from private.live_control where meeting_id=m.id;
 if c.controller_user_id is not null then
  select display_name into holder from public.profiles where user_id=c.controller_user_id;
 end if;
 return jsonb_build_object('hasController',c.controller_user_id is not null,
  'isMe',c.controller_user_id is not null and c.controller_user_id=auth.uid(),'takenAt',c.taken_at,
  'controllerName',holder);
end $$;
