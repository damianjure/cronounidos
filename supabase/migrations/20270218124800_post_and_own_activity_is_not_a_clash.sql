-- Owner decision 23/12/2026: holding a post of a meeting and also doing one of
-- its activities is not an overlap. A post lasts the whole meeting, so every
-- guitarist who also leads a song was reported (38 in the test meeting) and the
-- real ones were lost among them.
--
-- Still an overlap: two meetings at once, two activities of the same meeting at
-- the same time, and two posts of the same meeting.
--
-- Same signature and grants; only one condition is added. The automatic load on
-- «puedo» and the confirmation kept when a meeting moves read this function too,
-- and follow the same rule. No tables or data touched.
--
-- Reverse: recreate private.staffing_pairs from 20270127100000.

create or replace function private.staffing_pairs(p_meeting uuid)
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
 and (a.meeting_id<>b.meeting_id or (a.kind='Puesto de reunión')=(b.kind='Puesto de reunión'))
$$;
