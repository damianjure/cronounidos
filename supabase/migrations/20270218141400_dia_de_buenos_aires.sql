-- The database runs in UTC, so current_date is already tomorrow from 21:00 in
-- Buenos Aires: a post in tonight's meeting left «Servís acá», Mi servicio,
-- Inicio and the calendar, today's rehearsal could not be answered, and notices
-- were dated the next day. Every function that reads current_date now runs with
-- the church's time zone, the same one the other functions already spell out.
-- Only current_date changes: these functions compare no other local time, and an
-- instant is the same in any zone. No body, grant or stored data changes.
--
-- «create or replace function» drops this setting: whoever replaces one of them
-- has to write «set timezone» again (tests/integration/dia-de-buenos-aires).
--
-- To go back: the same list with «reset timezone».

alter function public.add_unavailability(p_person uuid, p_starts date, p_ends date, p_note text) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.calendar_feed(p_token text) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.complete_my_profile(p_first text, p_last text, p_phone text, p_birth date, p_avatar_path text, p_clear_avatar boolean, p_photo_shared boolean) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.create_worship_draft_program(p_org uuid, p_date date, p_meeting_type uuid) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.list_my_availability_requests() set timezone = 'America/Argentina/Buenos_Aires';
alter function public.list_offered_days(p_person uuid) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.my_assignment_calendar() set timezone = 'America/Argentina/Buenos_Aires';
alter function public.my_rehearsal_invitations() set timezone = 'America/Argentina/Buenos_Aires';
alter function public.offer_days(p_person uuid, p_days date[]) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.remove_unavailability(p_id uuid) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.request_account_review() set timezone = 'America/Argentina/Buenos_Aires';
alter function public.request_availability(p_team uuid, p_dates date[], p_people uuid[], p_functions jsonb) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.respond_rehearsal_invitation(p_invitation uuid, p_accept boolean, p_date date) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.respond_team_responsible(p_proposal uuid, p_accept boolean) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.save_member_access(p_org uuid, p_user uuid, p_person uuid, p_special text, p_areas jsonb, p_pastor boolean) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.set_day_answers(p_person uuid, p_can date[], p_cannot date[], p_clear date[]) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.set_primary_function(p_team uuid, p_person uuid, p_role uuid) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.set_team_responsible(p_team uuid, p_user uuid, p_enabled boolean) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.song_last_played(p_org uuid, p_ids uuid[]) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.team_absences(p_team uuid) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.team_asked_days(p_team uuid) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.team_availability(p_team uuid, p_dates date[]) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.team_cross_assignments(p_team uuid, p_dates date[]) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.team_day_posts(p_team uuid, p_dates date[]) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.team_offered_days(p_team uuid) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.team_ready_meetings(p_team uuid) set timezone = 'America/Argentina/Buenos_Aires';
alter function public.withdraw_rehearsal_team(p_invitation uuid) set timezone = 'America/Argentina/Buenos_Aires';
alter function private.advance_candidates(p_adv uuid) set timezone = 'America/Argentina/Buenos_Aires';
alter function private.calendar_person_assignments(p_org uuid, p_person uuid) set timezone = 'America/Argentina/Buenos_Aires';
alter function private.close_duplicate_offers(p_offer uuid, p_accepted boolean) set timezone = 'America/Argentina/Buenos_Aires';
alter function private.note_access_on_confirmation() set timezone = 'America/Argentina/Buenos_Aires';
alter function private.note_notice(p_note uuid, p_kind assignment_notice_kind, p_users uuid[], p_person text) set timezone = 'America/Argentina/Buenos_Aires';
alter function private.notify_activation(p_request uuid) set timezone = 'America/Argentina/Buenos_Aires';
alter function private.notify_answer(p_org uuid, p_user uuid, p_meeting uuid, p_assignment uuid, p_kind assignment_notice_kind, p_payload jsonb) set timezone = 'America/Argentina/Buenos_Aires';
alter function private.notify_invitation(p_org uuid, p_user uuid, p_kind assignment_notice_kind, p_person text, p_team text) set timezone = 'America/Argentina/Buenos_Aires';
alter function private.notify_program_teams_managed(p_org uuid, p_user uuid) set timezone = 'America/Argentina/Buenos_Aires';
alter function private.notify_team_manager_change(p_org uuid, p_team uuid, p_except uuid) set timezone = 'America/Argentina/Buenos_Aires';
alter function private.notify_team_person(p_org uuid, p_user uuid, p_kind assignment_notice_kind, p_title text, p_team text, p_message text) set timezone = 'America/Argentina/Buenos_Aires';
alter function private.settle_team_person_requests(p_org uuid) set timezone = 'America/Argentina/Buenos_Aires';
alter function private.tell_availability_answered() set timezone = 'America/Argentina/Buenos_Aires';
alter function private.tell_person_request_leads(p_org uuid, p_team uuid) set timezone = 'America/Argentina/Buenos_Aires';
