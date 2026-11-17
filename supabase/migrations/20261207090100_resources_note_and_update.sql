-- Optional note of a resource ("when to use it"). Additive nullable column;
-- INSERT keeps using resources.insert_rows (plan). Resources are never
-- updated directly (UPDATE is revoked since 20261016024704), so editing goes
-- through a new, narrower 5-argument overload with the same guards as the
-- 4-argument function: Forbidden without plan+read_content, refused when the
-- resource is a file or already linked, same URL/type validation.
alter table public.resources
  add column note text check (note is null or char_length(note) <= 500);

create function public.update_unlinked_url_resource(
  p_resource uuid, p_title text, p_url text, p_resource_type text, p_note text
) returns void language plpgsql security definer set search_path = '' as $$
declare r public.resources;
begin
  select * into r from public.resources where id = p_resource for update;
  if r.id is null or not private.can(r.org_id, 'plan') or not private.can(r.org_id, 'read_content') then
    raise exception 'Forbidden';
  end if;
  if r.storage_path is not null or exists(select 1 from public.resource_links where resource_id=r.id) then
    raise exception 'Resource in use';
  end if;
  if length(trim(p_title)) not between 1 and 200 or length(p_url) > 2048
    or p_url !~ '^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?([/?#][^[:space:]]*)?$'
    or p_resource_type not in ('link','image','slide','document')
    or char_length(coalesce(p_note, '')) > 500 then
    raise exception 'Invalid resource';
  end if;
  update public.resources
     set title=trim(p_title), url=p_url, resource_type=p_resource_type,
         note=nullif(trim(coalesce(p_note, '')), '')
   where id=r.id;
end
$$;
revoke all on function public.update_unlinked_url_resource(uuid,text,text,text,text) from public,anon;
grant execute on function public.update_unlinked_url_resource(uuid,text,text,text,text) to authenticated;
