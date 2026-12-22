-- What Admin reads about mail (Inicio and Diagnóstico): since when the provider
-- has it blocked and how many sends ended failed or wait for review. Counts
-- only: no address, no content. The feedback and assignment queues are counted
-- for the organisation; mail_outbox has no organisation, so it counts whole.
create or replace function public.mail_provider_status(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare since timestamptz; zone text; counts record;
begin
 if not private.can(p_org,'administer') then raise exception 'Forbidden' using errcode='42501';end if;
 select blocked_since into since from private.mail_provider_block;
 select timezone into zone from public.organizations where id=p_org;
 select count(*) filter(where q.status='failed') failed,count(*) filter(where q.status='review') review into counts
 from(
  select f.status from private.feedback_email_outbox f join private.feedback_requests r on r.id=f.request_id where r.org_id=p_org
  union all select a.status from private.assignment_email_outbox a where a.org_id=p_org
  union all select m.status from private.mail_outbox m
 ) q;
 return jsonb_build_object('blockedSince',since,'timezone',zone,'failed',counts.failed,'review',counts.review);
end $$;
revoke all on function public.mail_provider_status(uuid) from public,anon;
grant execute on function public.mail_provider_status(uuid) to authenticated;
