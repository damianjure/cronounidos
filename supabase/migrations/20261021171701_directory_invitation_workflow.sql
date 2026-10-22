-- Claim once before the external Auth call. Uncertain responses never cause an
-- automatic resend or deletion of an existing identity.
create function public.claim_directory_invitation(p_org uuid,p_request uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.directory_access_requests; attempt uuid;
begin
 if not private.can(p_org,'administer') then raise exception 'Forbidden';end if;
 select * into r from public.directory_access_requests where org_id=p_org and id=p_request for update;
 if r.id is null then raise exception 'Request unavailable';end if;
 if r.status='sending' and r.attempted_at < now()-interval '5 minutes' then
   update public.directory_access_requests set status='needs_review' where id=r.id;
   return jsonb_build_object('ready',false,'status','needs_review','userId',r.user_id);
 end if;
 if r.status<>'draft' then return jsonb_build_object('ready',false,'status',r.status,'userId',r.user_id);end if;
 if r.email is null then raise exception 'Invitation email required';end if;
 attempt=gen_random_uuid();
 update public.directory_access_requests set status='sending',attempt_id=attempt,attempted_at=now() where id=r.id;
 return jsonb_build_object('ready',true,'status','sending','attemptId',attempt,'email',r.email,'personId',r.person_id);
end $$;
create function public.finish_directory_invitation(p_org uuid,p_request uuid,p_attempt uuid,p_user uuid,p_registered boolean)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if not private.can(p_org,'administer') then raise exception 'Forbidden';end if;
 if p_registered and (p_user is null or not exists(select 1 from public.memberships where org_id=p_org and user_id=p_user)) then raise exception 'Membership unavailable';end if;
 update public.directory_access_requests set user_id=p_user,status=case when p_registered then 'pending' else 'needs_review' end
 where org_id=p_org and id=p_request and status in ('sending','needs_review') and attempt_id=p_attempt
 and (user_id is null or user_id=p_user);
 return found;
end $$;
create function public.resume_directory_membership(p_org uuid,p_request uuid)
returns void language plpgsql security invoker set search_path='' as $$
declare r public.directory_access_requests;
begin
 if not private.can(p_org,'administer') then raise exception 'Forbidden';end if;
 select * into r from public.directory_access_requests where org_id=p_org and id=p_request for update;
 if r.status<>'needs_review' or r.user_id is null then raise exception 'Reconciliation required';end if;
 perform public.register_invited_member(p_org,r.user_id);
 update public.directory_access_requests set status='pending' where id=r.id;
end $$;
-- Narrow privileged operation: lock profiles without granting general profile UPDATE.
create function private.approve_directory_access(p_org uuid,p_request uuid)
returns void language plpgsql security definer set search_path='' as $$
declare r public.directory_access_requests; existing public.profiles;
begin
 if not private.can(p_org,'administer') then raise exception 'Forbidden';end if;
 select * into r from public.directory_access_requests where org_id=p_org and id=p_request for update;
 if r.status='approved' then return;end if;
 if r.status<>'pending' or r.user_id is null then raise exception 'Invitation is not pending';end if;
 select * into existing from public.profiles where user_id=r.user_id for update;
 if existing.person_id is not null and (existing.person_id<>r.person_id or existing.org_id<>p_org) then raise exception 'Identity already linked';end if;
 -- Link and approve only at this explicit administrative confirmation, not by email.
 perform public.link_member_person(p_org,r.user_id,r.person_id);
 perform public.approve_member(p_org,r.user_id,r.requested_role,r.team_id);
 update public.directory_access_requests set status='approved' where id=r.id;
end $$;
revoke all on function private.approve_directory_access(uuid,uuid) from public,anon;
grant execute on function private.approve_directory_access(uuid,uuid) to authenticated;
create function public.approve_directory_access(p_org uuid,p_request uuid)
returns void language sql security invoker set search_path='' as $$
 select private.approve_directory_access(p_org,p_request)
$$;
revoke all on function public.claim_directory_invitation(uuid,uuid), public.finish_directory_invitation(uuid,uuid,uuid,uuid,boolean), public.resume_directory_membership(uuid,uuid), public.approve_directory_access(uuid,uuid) from public,anon;
grant execute on function public.claim_directory_invitation(uuid,uuid), public.finish_directory_invitation(uuid,uuid,uuid,uuid,boolean), public.resume_directory_membership(uuid,uuid), public.approve_directory_access(uuid,uuid) to authenticated;
