-- People management, tanda 3 (docs/PLAN-GESTION-PERSONAS.md): an overlap says
-- who it is and, when it comes from another meeting, which one and when.
--
-- Additive: the overlap rule does not change. `staffing_pairs` keeps its body
-- and returns two more columns (the other meeting and when the person starts
-- there); `get_staffing_conflicts` adds `personId` and `otherMeeting`. The
-- title and start of the other meeting are sent only to whoever already sees
-- that side of the overlap.
--
-- Reverse: recreate `private.staffing_pairs` from 20261016161906 and remove the
-- two added keys from `get_staffing_conflicts`. No tables or data touched.

drop function private.staffing_pairs(uuid);
create function private.staffing_pairs(p_meeting uuid)
returns table(org_id uuid,fingerprint text,person_id uuid,first_team uuid,second_team uuid,starts_at timestamptz,ends_at timestamptz,first_kind text,second_kind text,other_meeting uuid,other_starts_at timestamptz)
language sql stable security definer set search_path='' as $$
 with m as(select org_id from public.meetings where id=p_meeting),slots as(select s.* from m cross join lateral private.staffing_slots(m.org_id,p_meeting) s)
 select m.org_id,md5(a.slot_key||'|'||b.slot_key||'|'||a.person_id::text||'|'||extract(epoch from a.starts_at)::text||'|'||extract(epoch from a.ends_at)::text||'|'||extract(epoch from b.starts_at)::text||'|'||extract(epoch from b.ends_at)::text),a.person_id,
 case when a.meeting_id=p_meeting then a.team_id else b.team_id end,
 case when a.meeting_id=p_meeting then b.team_id else a.team_id end,
 greatest(a.starts_at,b.starts_at),least(a.ends_at,b.ends_at),a.kind,b.kind,
 case when a.meeting_id<>p_meeting then a.meeting_id when b.meeting_id<>p_meeting then b.meeting_id end,
 case when a.meeting_id<>p_meeting then a.starts_at when b.meeting_id<>p_meeting then b.starts_at end
 from slots a join slots b on a.person_id=b.person_id and a.slot_key<b.slot_key and a.starts_at<b.ends_at and b.starts_at<a.ends_at cross join m
 where (a.meeting_id=p_meeting or b.meeting_id=p_meeting)
$$;
revoke all on function private.staffing_pairs(uuid) from public,anon,authenticated;

-- Patched from the live definition so the rehearsal audience gate stays.
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.get_staffing_conflicts(uuid)'::regprocedure);
  n := replace(d, '''fingerprint'',c.fingerprint,', '''fingerprint'',c.fingerprint,''personId'',c.person_id,
 ''otherMeeting'',case when c.other_meeting is null then null
   when private.can(c.org_id,''assign'',c.second_team) and private.can(c.org_id,''read_people'',c.second_team) and private.rehearsal_ok(c.other_meeting)
   then (select jsonb_build_object(''title'',o.title,''startsAt'',c.other_starts_at) from (select * from public.meetings where private.rehearsal_ok(id)) o where o.id=c.other_meeting)
   else jsonb_build_object(''title'',null,''startsAt'',null) end,');
  if n = d then raise exception 'get_staffing_conflicts patch did not apply'; end if;
  execute n;
end $$;
