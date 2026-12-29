-- request_team_person only calls ask_team_person, which checks who asks. It has
-- no need of the owner's privileges: it runs with those of the caller, who may
-- already execute ask_team_person. Same signature, answer and errors.
--
-- No data is touched.
-- Reverse: alter function public.request_team_person(uuid, uuid, text, text, text, uuid) security definer;
alter function public.request_team_person(uuid, uuid, text, text, text, uuid) security invoker;
