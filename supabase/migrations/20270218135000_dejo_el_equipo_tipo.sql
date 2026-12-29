-- «Ana dejó el equipo Música» (team_left_posts): one notice with every post a
-- person left. Alone in its file because a new enum value cannot be used in the
-- transaction that adds it; the notices are created by 20270218135100.
-- Goes out after the code that reads the kind: an older build hides the notice.
-- Reverse: nothing to undo; a value of an enum cannot be dropped, and one that
-- nobody writes changes nothing.
alter type public.assignment_notice_kind add value if not exists 'team_left_posts';
