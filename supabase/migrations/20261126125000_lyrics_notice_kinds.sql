-- V2 E20 T6 y T7: notice kinds for lyric corrections (own file: enum value rule).
alter type public.assignment_notice_kind add value if not exists 'lyrics_updated';
alter type public.assignment_notice_kind add value if not exists 'lyrics_review_pending';
