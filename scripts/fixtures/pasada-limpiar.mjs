// SQL for `pasada-android.mjs --limpiar`, kept apart so it can be tested
// without a running stack. One transaction: it deletes the pasada org and the
// @pasada.invalid accounts that belong only to it, and rolls back entirely if
// anything still references them.

const slugPattern = /^[a-z0-9-]+$/;
const domainPattern = /^[a-z0-9.-]+$/;

/**
 * Builds the cleanup transaction for the pasada org `slug`.
 *
 * Accounts with an email at `domain` are deleted only when they have no
 * profile or membership in another organization; an account of another church
 * that happens to use the same domain is left untouched. Rows of the org's
 * meetings that have no `org_id` are swept by the ids captured up front, and a
 * final pass deletes anything left pointing at a missing parent, so deleting
 * the accounts never trips a foreign key from a leftover row.
 */
export function limpiarSql(slug, domain) {
  if (!slugPattern.test(slug) || !domainPattern.test(domain))
    throw new Error("Slug o dominio de la pasada inválidos.");
  const sweep = (column, ids) => `
  for t in select c.table_schema, c.table_name from information_schema.columns c
      join information_schema.tables x on x.table_schema=c.table_schema and x.table_name=c.table_name and x.table_type='BASE TABLE'
     where c.column_name='${column}' and c.table_schema in ('public','private') loop
    execute format('delete from %I.%I where ${column}=any($1)', t.table_schema, t.table_name) using ${ids};
  end loop;`;
  return `begin;
set local session_replication_role = replica;
create temp table pasada_users on commit drop as
  select u.id from auth.users u
   where u.email like '%@${domain}'
     and not exists (select 1 from public.profiles p where p.user_id=u.id and p.org_id is not null
                       and p.org_id is distinct from (select id from public.organizations where slug='${slug}'))
     and not exists (select 1 from public.memberships m where m.user_id=u.id
                       and m.org_id is distinct from (select id from public.organizations where slug='${slug}'));
do $limpiar$
declare
  o uuid := (select id from public.organizations where slug='${slug}');
  t record;
  meetings uuid[];
  revisions uuid[];
  blocks uuid[];
  assignments uuid[];
  requests uuid[];
begin
  if o is not null then
    select coalesce(array_agg(id),'{}') into meetings from public.meetings where org_id=o;
    select coalesce(array_agg(id),'{}') into revisions from public.meeting_revisions where meeting_id=any(meetings);
    select coalesce(array_agg(id),'{}') into blocks from public.meeting_blocks where revision_id=any(revisions);
    select coalesce(array_agg(id),'{}') into assignments from public.assignments where org_id=o;
    select coalesce(array_agg(id),'{}') into requests from private.feedback_requests where org_id=o;
    delete from private.block_replacements where old_assignment=any(assignments) or new_assignment=any(assignments);
${sweep("meeting_id", "meetings")}${sweep("revision_id", "revisions")}${sweep("block_id", "blocks")}${sweep("assignment_id", "assignments")}${sweep("request_id", "requests")}${sweep("org_id", "array[o]")}
    delete from public.organizations where id=o;
  end if;
  delete from public.profiles where user_id in (select id from pasada_users);
end $limpiar$;
-- Rows without org_id (notes, live, meeting children) survive the sweep above:
-- delete whatever now points at a missing parent, until nothing is left.
do $orphans$
declare fk record; cols text; eq text; n bigint; total bigint;
begin
  loop
    total := 0;
    for fk in select conrelid, confrelid, conkey, confkey from pg_constraint
              where contype='f' and connamespace in('public'::regnamespace,'private'::regnamespace)
                and confrelid<>'auth.users'::regclass
    loop
      select string_agg(format('ch.%I is not null', a.attname), ' and '),
             string_agg(format('pa.%I=ch.%I', p.attname, a.attname), ' and ')
        into cols, eq
        from unnest(fk.conkey, fk.confkey) k(child, parent)
        join pg_attribute a on a.attrelid=fk.conrelid and a.attnum=k.child
        join pg_attribute p on p.attrelid=fk.confrelid and p.attnum=k.parent;
      execute format('delete from %s ch where %s and not exists(select 1 from %s pa where %s)',
        fk.conrelid::regclass, cols, fk.confrelid::regclass, eq);
      get diagnostics n = row_count;
      total := total + n;
    end loop;
    exit when total = 0;
  end loop;
end $orphans$;
-- Accounts are deleted under normal FK rules so Auth cleans its own tables and
-- any row still pointing at them aborts the whole transaction.
set local session_replication_role = origin;
delete from auth.users where id in (select id from pasada_users);
select count(*) from auth.users where email like '%@${domain}';
commit;`;
}
