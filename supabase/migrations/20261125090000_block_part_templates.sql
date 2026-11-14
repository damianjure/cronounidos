-- E19 T3 (S3): reusable block templates (a block with its own parts, notes and
-- live note). A template is a detached copy: applying it to a meeting copies
-- the JSON into the draft, and editing a part there never touches this table.
-- Only the editor roles read or write it, and writes go through the RPCs.
create table public.block_templates(
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id),
  name text not null check (length(btrim(name)) between 1 and 200),
  definition_json jsonb not null check (jsonb_typeof(definition_json) = 'object'),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (org_id, id)
);
create index block_templates_org_idx on public.block_templates(org_id);
alter table public.block_templates enable row level security;
revoke all on public.block_templates from public, anon, authenticated;
grant select on public.block_templates to authenticated;
create policy read_rows on public.block_templates for select to authenticated
  using (private.editor_allowed(org_id));

create function public.save_block_template(p_org uuid, p_name text, p_definition jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  part jsonb;
  total integer := 0;
  new_id uuid;
begin
  if not private.editor_allowed(p_org) then raise exception 'Forbidden'; end if;
  if p_name is null or length(btrim(p_name)) not between 1 and 200
    or jsonb_typeof(p_definition) is distinct from 'object'
    or jsonb_typeof(coalesce(p_definition -> 'parts', '[]')) <> 'array'
    or jsonb_array_length(coalesce(p_definition -> 'parts', '[]')) > 30
    or coalesce((p_definition ->> 'durationSeconds')::integer, -1) not between 0 and 86400
    or length(coalesce(p_definition ->> 'notes', '')) > 12000
    or length(coalesce(p_definition ->> 'liveNote', '')) > 140 then
    raise exception 'Invalid block template';
  end if;
  for part in select value from jsonb_array_elements(coalesce(p_definition -> 'parts', '[]')) loop
    if jsonb_typeof(part) <> 'object'
      or length(btrim(coalesce(part ->> 'title', ''))) not between 1 and 200
      or coalesce((part ->> 'durationSeconds')::integer, -1) not between 0 and 86400
      or length(coalesce(part ->> 'note', '')) > 500 then
      raise exception 'Invalid block template';
    end if;
    total := total + (part ->> 'durationSeconds')::integer;
  end loop;
  if jsonb_array_length(coalesce(p_definition -> 'parts', '[]')) > 0
    and total <> (p_definition ->> 'durationSeconds')::integer then
    raise exception 'Invalid block template';
  end if;
  -- Parts carry no person: a template suggests nobody (people change).
  insert into public.block_templates(org_id, name, definition_json, created_by)
  values (p_org, btrim(p_name),
    jsonb_set(p_definition, '{parts}', coalesce((
      select jsonb_agg(x - 'personId') from jsonb_array_elements(coalesce(p_definition -> 'parts', '[]')) x), '[]')),
    auth.uid())
  returning id into new_id;
  return new_id;
end $$;

create function public.delete_block_template(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.block_templates;
begin
  select * into t from public.block_templates where id = p_id;
  if t.id is null or not private.editor_allowed(t.org_id) then raise exception 'Forbidden'; end if;
  delete from public.block_templates where id = p_id;
end $$;

revoke all on function public.save_block_template(uuid, text, jsonb), public.delete_block_template(uuid)
  from public, anon;
grant execute on function public.save_block_template(uuid, text, jsonb), public.delete_block_template(uuid)
  to authenticated;
