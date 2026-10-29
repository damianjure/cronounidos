import { localPostgresEnvironment } from "../../scripts/lib/local-postgres.mjs";
import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Per-test accounts (e2e-member-*, e2e-reader-*, e2e-operator-*, ...). The
// shared e2e-admin account is reused by setup and is never deleted here.
export const disposableUserEmail = /^e2e-[a-z]+-.+@cronounidos\.invalid$/;
// Account rows that also belong to the retained e2e-admin; only the rows of
// disposable users are removed from them.
const accountTables = ["profiles", "memberships", "permission_grants"];

/**
 * Builds the single transaction that removes every fixture row of one
 * organization. Immutable-history triggers are bypassed only while deleting
 * (replica role also skips FK checks), so the same transaction then deletes the
 * disposable auth users under normal FK rules and fails if any foreign key in
 * public/private is left dangling or any org row survives.
 */
export function cleanupSql(orgId: string, userIds: string[]): string {
  if (!uuid.test(orgId) || !userIds.every((id) => uuid.test(id)))
    throw new Error("Identificadores de fixture inválidos.");
  const org = `'${orgId}'::uuid`;
  const users = `array[${userIds.map((id) => `'${id}'`).join(",")}]::uuid[]`;
  const meetings = `select id from public.meetings where org_id=${org}`;
  const assignments = `select id from public.assignments where org_id=${org}`;
  const requests = `select id from private.feedback_requests where org_id=${org}`;
  return `begin;
set local session_replication_role=replica;
delete from private.feedback_email_attempts where request_id in(${requests});
delete from private.feedback_email_outbox where request_id in(${requests});
delete from private.assignment_decline_reasons where assignment_id in(${assignments});
delete from private.block_replacements where old_assignment in(${assignments}) or new_assignment in(${assignments});
${[
  "block_executions",
  "part_executions",
  "live_control",
  "live_control_events",
  "live_participants",
  "meeting_live_events",
]
  .map(
    (table) => `delete from private.${table} where meeting_id in(${meetings});`,
  )
  .join("\n")}
do $cleanup$ declare t record; begin
  for t in select c.table_schema, c.table_name from information_schema.columns c
      join information_schema.tables b using(table_schema, table_name)
     where c.column_name='org_id' and b.table_type='BASE TABLE'
       and c.table_schema in('public','private')
       and c.table_name not in(${accountTables.map((t) => `'${t}'`).join(",")})
  loop
    execute format('delete from %I.%I where org_id=$1', t.table_schema, t.table_name) using ${org};
  end loop;
end $cleanup$;
update public.profiles set person_id=null where org_id=${org};
delete from public.permission_grants where org_id=${org} and (subject_user_id=any(${users}) or granted_by=any(${users}));
delete from public.memberships where org_id=${org} and user_id=any(${users});
delete from public.profiles where org_id=${org} and user_id=any(${users});
set local session_replication_role=origin;
delete from auth.users where id=any(${users});
do $verify$ declare fk record; cols text; eq text; n bigint; t record; begin
  for fk in select oid, conrelid, confrelid, conkey, confkey from pg_constraint
            where contype='f' and connamespace in('public'::regnamespace,'private'::regnamespace)
  loop
    select string_agg(format('ch.%I is not null', a.attname), ' and '),
           string_agg(format('pa.%I=ch.%I', p.attname, a.attname), ' and ')
      into cols, eq
      from unnest(fk.conkey, fk.confkey) k(child, parent)
      join pg_attribute a on a.attrelid=fk.conrelid and a.attnum=k.child
      join pg_attribute p on p.attrelid=fk.confrelid and p.attnum=k.parent;
    execute format('select count(*) from %s ch where %s and not exists(select 1 from %s pa where %s)',
      fk.conrelid::regclass, cols, fk.confrelid::regclass, eq) into n;
    if n>0 then raise exception 'cleanup left % dangling rows in %', n, fk.conrelid::regclass; end if;
  end loop;
  for t in select c.table_schema, c.table_name from information_schema.columns c
      join information_schema.tables b using(table_schema, table_name)
     where c.column_name='org_id' and b.table_type='BASE TABLE'
       and c.table_schema in('public','private')
       and c.table_name not in(${accountTables.map((t) => `'${t}'`).join(",")})
  loop
    execute format('select count(*) from %I.%I where org_id=$1', t.table_schema, t.table_name) using ${org} into n;
    if n>0 then raise exception 'cleanup left % rows in %.%', n, t.table_schema, t.table_name; end if;
  end loop;
end $verify$;
commit;`;
}

function psql(dbUrl: string, env: NodeJS.ProcessEnv, sql: string) {
  return execFileSync(
    "psql",
    ["--no-psqlrc", dbUrl, "-v", "ON_ERROR_STOP=1", "-Atq", "-c", sql],
    { encoding: "utf8", env, stdio: "pipe" },
  ).trim();
}

export default async function cleanup() {
  const dbUrl = process.env.E2E_DB_URL!;
  const localEnv = localPostgresEnvironment(dbUrl);
  if (
    !/^postgresql?:\/\/[^@]+@127\.0\.0\.1:54322\/postgres(?:\?.*)?$/.test(
      dbUrl,
    ) ||
    process.env.E2E_SUPABASE_URL !== "http://127.0.0.1:54321"
  )
    throw new Error(
      "El teardown solo puede limpiar el fixture en Supabase local.",
    );
  let orgId: string;
  let userRows: string;
  let objects: string;
  try {
    orgId = psql(
      dbUrl,
      localEnv,
      "select id from public.organizations where slug='crono-e2e'",
    );
    if (!uuid.test(orgId)) throw new Error();
    // A disposable account that also belongs to another organization is not
    // fixture-only data; refuse instead of deleting it.
    userRows = psql(
      dbUrl,
      localEnv,
      `select u.id||'|'||coalesce(bool_and(m.org_id='${orgId}'::uuid),true) from auth.users u
         left join public.memberships m on m.user_id=u.id
        where u.email ~ '${disposableUserEmail.source}'
        group by u.id`,
    );
    objects = psql(
      dbUrl,
      localEnv,
      `select name from storage.objects where bucket_id='crono-resources' and name like '${orgId}/%'`,
    );
  } catch {
    throw new Error("No se pudo identificar el fixture E2E local con psql.");
  }
  const users = userRows
    ? userRows.split("\n").map((row) => row.split("|"))
    : [];
  if (users.some(([, ownOrgOnly]) => ownOrgOnly !== "t"))
    throw new Error(
      "Una cuenta E2E descartable pertenece a otra organización; no se limpia.",
    );
  const admin = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  // Delete stored bytes through the Storage API (nested paths included) before
  // the catalog rows that reference them disappear.
  const paths = objects ? objects.split("\n") : [];
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await admin.storage
      .from("crono-resources")
      .remove(paths.slice(i, i + 100));
    if (error) throw error;
  }
  try {
    psql(
      dbUrl,
      localEnv,
      cleanupSql(
        orgId,
        users.map(([id]) => id),
      ),
    );
  } catch (error) {
    const detail = String((error as { stderr?: string }).stderr ?? "")
      .split("\n")
      .find((line) => /ERROR/.test(line));
    throw new Error(
      `No se pudo limpiar el fixture E2E local; la transacción se revirtió.${detail ? ` ${detail}` : ""}`,
    );
  }
}
