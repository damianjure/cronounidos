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
  "live_heartbeat",
  "live_substitute",
  "live_interruptions",
  "live_pending_changes",
  "live_change_events",
  "live_control_loss",
  "live_handover_offers",
  "meeting_live_events",
  "setlist_adopted",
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
delete from public.first_steps_dismissals where user_id=any(${users});
delete from private.mail_outbox where user_id=any(${users});
delete from private.mail_preferences where user_id=any(${users});
set local session_replication_role=origin;
-- Deleting auth users fires ON DELETE CASCADE/SET NULL; refuse if any of those
-- rows still belongs to a disposable user outside the fixture org.
do $owners$ declare fk record; col text; n bigint; begin
  for fk in select conrelid, conkey from pg_constraint
            where contype='f' and confrelid='auth.users'::regclass and confdeltype in('c','n')
              and connamespace in('public'::regnamespace,'private'::regnamespace)
  loop
    select attname into col from pg_attribute where attrelid=fk.conrelid and attnum=fk.conkey[1];
    if exists(select 1 from pg_attribute where attrelid=fk.conrelid and attname='org_id' and not attisdropped) then
      execute format('select count(*) from %s where %I=any($1) and org_id<>$2', fk.conrelid::regclass, col)
        using ${users}, ${org} into n;
    else
      execute format('select count(*) from %s where %I=any($1)', fk.conrelid::regclass, col) using ${users} into n;
    end if;
    if n>0 then raise exception 'disposable users still own % rows in % outside the fixture', n, fk.conrelid::regclass; end if;
  end loop;
end $owners$;
delete from auth.users where id=any(${users});
do $verify$ declare fk record; cols text; eq text; n bigint; t record; begin
  for fk in select conname, conrelid, confrelid, conkey, confkey from pg_constraint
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
    if n>0 then raise exception 'cleanup left % dangling rows in % (%)', n, fk.conrelid::regclass, fk.conname; end if;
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

/**
 * Builds the transaction that removes exactly one meeting and the rows it owns,
 * by id, so a spec that publishes a meeting leaves the fixture as it found it.
 * Same two steps as `cleanupSql`: the replica role skips the immutable-history
 * triggers (freeze_revision/freeze_block) and the foreign keys, so every child
 * table is deleted explicitly from the ids captured up front. Nothing is
 * deleted by org, date or title pattern.
 */
export function meetingCleanupSql(meetingId: string): string {
  if (!uuid.test(meetingId))
    throw new Error("Identificador de reunión inválido.");
  // Every meeting-scoped child table reaches the meeting through one of these
  // columns; the sweep is the same shape as the org sweep above.
  const sweep = (column: string, ids: string) => `
  for t in select c.table_schema, c.table_name from information_schema.columns c
      join information_schema.tables b using(table_schema, table_name)
     where c.column_name='${column}' and b.table_type='BASE TABLE'
       and c.table_schema in('public','private')
  loop
    execute format('delete from %I.%I where ${column}=any($1)', t.table_schema, t.table_name) using ${ids};
  end loop;`;
  return `begin;
set local session_replication_role=replica;
do $meeting$ declare
  t record;
  mid uuid := '${meetingId}';
  revisions uuid[];
  blocks uuid[];
  assignments uuid[];
begin
  select coalesce(array_agg(id),'{}') into revisions
    from public.meeting_revisions where meeting_id=mid;
  select coalesce(array_agg(id),'{}') into blocks
    from public.meeting_blocks where revision_id=any(revisions);
  select coalesce(array_agg(id),'{}') into assignments
    from public.assignments where meeting_id=mid;
${sweep("meeting_id", "array[mid]")}${sweep("revision_id", "revisions")}
  delete from private.block_replacements
    where old_assignment=any(assignments) or new_assignment=any(assignments);
${sweep("block_id", "blocks")}${sweep("assignment_id", "assignments")}
  delete from public.meetings where id=mid;
  if exists(select 1 from public.meetings where id=mid) then
    raise exception 'La reunión % sigue publicada', mid;
  end if;
end $meeting$;
commit;`;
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
  } catch {
    throw new Error("No se pudo identificar el fixture E2E local con psql.");
  }
  if (!orgId) {
    // Setup never created the fixture; do not mask its original failure.
    console.warn("Teardown E2E omitido: no existe la organización crono-e2e.");
    return;
  }
  try {
    if (!uuid.test(orgId)) throw new Error();
    // Only accounts attached to the fixture org; the SQL refuses to delete any
    // of them that still owns rows in another organization.
    userRows = psql(
      dbUrl,
      localEnv,
      `select u.id from auth.users u
        where u.email ~ '${disposableUserEmail.source}'
          and (exists(select 1 from public.memberships m where m.user_id=u.id and m.org_id='${orgId}'::uuid)
            or exists(select 1 from public.profiles p where p.user_id=u.id and p.org_id='${orgId}'::uuid))`,
    );
    objects = psql(
      dbUrl,
      localEnv,
      `select name from storage.objects where bucket_id='crono-resources' and name like '${orgId}/%'`,
    );
  } catch {
    throw new Error("No se pudo identificar el fixture E2E local con psql.");
  }
  const users = userRows ? userRows.split("\n") : [];
  const admin = createClient(
    process.env.E2E_SUPABASE_URL!,
    process.env.E2E_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  try {
    psql(dbUrl, localEnv, cleanupSql(orgId, users));
  } catch (error) {
    const detail = String((error as { stderr?: string }).stderr ?? "")
      .split("\n")
      .find((line) => /ERROR/.test(line));
    throw new Error(
      `No se pudo limpiar el fixture E2E local; la transacción se revirtió.${detail ? ` ${detail}` : ""}`,
    );
  }
  // Remove stored bytes (nested paths included) only after the catalog rows
  // are gone, so a rolled-back transaction never leaves broken references.
  const paths = objects ? objects.split("\n") : [];
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await admin.storage
      .from("crono-resources")
      .remove(paths.slice(i, i + 100));
    if (error) throw error;
  }
}
