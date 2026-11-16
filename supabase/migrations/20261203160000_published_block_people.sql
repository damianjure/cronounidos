-- COMP-8: the team PDF («Versión publicada n.º N») took the people of each block
-- from the live assignments, so after a reassignment an old published version
-- showed the current people. A published version now keeps its own copy of the
-- people (name and role as they were at publication), written by a trigger the
-- moment a revision becomes published, so every publication path is covered.
--
-- Visibility: the copy is readable by whoever can share the program
-- (`can_share_program`, which includes an area Responsable without the `assign`
-- permission, who used to get blocks without people) and only for blocks that
-- the reader already sees under the RLS of meeting_blocks. Nobody can write it:
-- only the trigger function (security definer) inserts.
--
-- Only assignments linked through block_assignment_links are copied, exactly
-- what the PDF read before. People renamed later keep the name they had.

create table public.published_block_people(
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null,
  block_id uuid not null,
  sort_order integer not null,
  person_name text not null,
  role_name text,
  unique(block_id, sort_order),
  foreign key(org_id, block_id) references public.meeting_blocks(org_id, id) on delete cascade
);
create index published_block_people_block_idx on public.published_block_people(org_id, block_id);
alter table public.published_block_people enable row level security;
revoke all on public.published_block_people from public, anon, authenticated;
grant select on public.published_block_people to authenticated;
create policy read_published_people on public.published_block_people for select to authenticated
  using (
    (select public.can_share_program(org_id))
    and exists(select 1 from public.meeting_blocks b where b.id = published_block_people.block_id)
  );

create function private.snapshot_published_people(p_revision uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.published_block_people(org_id, block_id, sort_order, person_name, role_name)
  select b.org_id, b.id,
    (row_number() over (partition by b.id order by p.first_name, p.last_name, l.id))::integer,
    p.first_name || ' ' || p.last_name, r.name
  from public.meeting_blocks b
  join public.block_assignment_links l on l.block_id = b.id and l.org_id = b.org_id
  join public.assignments a on a.id = l.assignment_id and a.org_id = l.org_id
  join public.people p on p.id = a.person_id and p.org_id = a.org_id
  left join public.roles r on r.id = a.role_id and r.org_id = a.org_id
  where b.revision_id = p_revision
$$;
revoke all on function private.snapshot_published_people(uuid) from public, anon, authenticated;

create function private.snapshot_people_on_publish() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.snapshot_published_people(new.id);
  return new;
end
$$;
revoke all on function private.snapshot_people_on_publish() from public, anon, authenticated;
create trigger snapshot_people_on_publish
  after update of published_at on public.meeting_revisions
  for each row when (old.published_at is null and new.published_at is not null)
  execute function private.snapshot_people_on_publish();

-- Versions already published: what is shown today is the only truth available.
-- Only the current published revision of each meeting is copied; the PDF never
-- reads an older one.
select private.snapshot_published_people(m.published_revision_id)
from public.meetings m where m.published_revision_id is not null;
