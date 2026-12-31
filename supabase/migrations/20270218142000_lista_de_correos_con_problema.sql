-- Administración › Diagnóstico says how many mails failed or need review; this
-- says which: the kind, for whom, why and since when. Same audience and same
-- mails as public.mail_provider_status. Never an address, a meeting title or what
-- the mail said.
-- Additive: only one new function, no row changes. Safe to run again.
-- reverse> drop function public.mail_problems(uuid);

create or replace function public.mail_problems(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare list jsonb;
begin
 if not private.can(p_org,'administer') then raise exception 'Forbidden' using errcode='42501';end if;
 select coalesce(jsonb_agg(jsonb_build_object('kind',l.kind,'status',l.status,'reason',l.last_error,
  'person',nullif(btrim(l.display_name),''),'at',l.created_at) order by l.created_at desc,l.kind),'[]') into list
 from(
  select q.kind,q.status,q.last_error,q.created_at,p.display_name
  from(
   select 'feedback' kind,f.status,f.last_error,f.created_at,r.user_id
    from private.feedback_email_outbox f join private.feedback_requests r on r.id=f.request_id where r.org_id=p_org
   union all select a.kind,a.status,a.last_error,a.created_at,a.user_id from private.assignment_email_outbox a where a.org_id=p_org
   union all select m.kind,m.status,m.last_error,m.created_at,m.user_id from private.mail_outbox m
    where exists(select 1 from public.memberships ms where ms.user_id=m.user_id and ms.org_id=p_org)
  ) q left join public.profiles p on p.user_id=q.user_id
  where q.status in('failed','review')
  order by q.created_at desc,q.kind limit 50
 ) l;
 return list;
end $$;
revoke all on function public.mail_problems(uuid) from public,anon;
grant execute on function public.mail_problems(uuid) to authenticated;
