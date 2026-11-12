-- Instantánea de conteos y accesos efectivos por cuenta (solo lectura).
\pset format unaligned
\pset tuples_only on
select 'COUNT organizations|'||count(*) from public.organizations;
select 'COUNT memberships|'||count(*) from public.memberships;
select 'COUNT teams|'||count(*) from public.teams;
select 'COUNT people|'||count(*) from public.people;
select 'COUNT area_roles level='||level||'|'||count(*) from public.area_roles group by level order by 1;
select 'COUNT special_roles '||role||'|'||count(*) from public.special_roles group by role order by 1;
select 'COUNT directory_access_requests|'||count(*) from public.directory_access_requests;
select 'COUNT messages|'||count(*) from public.messages;
select 'COUNT meetings|'||count(*) from public.meetings;
select 'COUNT meeting_revisions|'||count(*) from public.meeting_revisions;
select 'COUNT meeting_blocks|'||count(*) from public.meeting_blocks;
select 'COUNT block_messages|'||count(*) from public.block_messages;
select 'COUNT meeting_live_state finished|'||count(*) from public.meeting_live_state where status='finished';
-- Permisos concedidos por cuenta: permiso[@equipo].
select 'GRANT '||p.email||'|'||coalesce(string_agg(g.permission::text||coalesce('@'||t.area_key,''),', ' order by g.permission::text,t.area_key),'-')
from public.profiles p
left join public.permission_grants g on g.subject_user_id=p.user_id and g.permission::text <> 'read_agenda'
left join public.teams t on t.id=g.team_id
where p.email like 'ensayo%' group by p.email order by p.email;
select 'READ_AGENDA|'||count(distinct subject_user_id) from public.permission_grants where permission::text='read_agenda';
