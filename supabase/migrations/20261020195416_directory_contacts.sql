-- Contact data is not part of the broadly readable name directory or Auth.
create table public.person_contacts (
  org_id uuid not null,
  person_id uuid not null,
  email text check (email is null or (length(email) <= 254 and email = btrim(email) and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')),
  phone text check (phone is null or (phone = btrim(phone) and length(phone) between 7 and 30 and phone ~ '^\+?[0-9 ().-]+$' and length(regexp_replace(phone, '[^0-9]', '', 'g')) between 7 and 15)),
  primary key (org_id, person_id),
  foreign key (org_id, person_id) references public.people(org_id, id) on delete cascade
);
alter table public.person_contacts enable row level security;
revoke all on public.person_contacts from public, anon, authenticated;
grant select, insert, update, delete on public.person_contacts to authenticated;

-- A team grant alone never grants organization-wide contact access.
create policy contact_read on public.person_contacts for select to authenticated
using (
  private.can(org_id, 'administer') or private.can(org_id, 'plan')
  or exists (
    select 1 from public.team_memberships tm
    where tm.org_id = person_contacts.org_id
      and tm.person_id = person_contacts.person_id
      and private.can(tm.org_id, 'read_people', tm.team_id)
      and private.can(tm.org_id, 'assign', tm.team_id)
  )
);
create policy contact_insert on public.person_contacts for insert to authenticated
with check (private.can(org_id, 'administer') or private.can(org_id, 'plan'));
create policy contact_update on public.person_contacts for update to authenticated
using (private.can(org_id, 'administer') or private.can(org_id, 'plan'))
with check (private.can(org_id, 'administer') or private.can(org_id, 'plan'));
create policy contact_delete on public.person_contacts for delete to authenticated
using (private.can(org_id, 'administer') or private.can(org_id, 'plan'));
