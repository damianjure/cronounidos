import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { PRODUCTION_CLEANUP } from "./legacy-production";

// Shared PGlite world for the step 5 suites: two orgs, the four areas and every
// role combination that matters for visibility. Fictitious data only.
export const id = (n: number) =>
  `96000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const org = id(100),
  otherOrg = id(101),
  music = id(200),
  sound = id(201),
  stream = id(202),
  multimedia = id(203),
  foreignMusic = id(204),
  meeting = id(300),
  foreignMeeting = id(301),
  rev = id(310),
  block = id(320),
  blockKey = id(321),
  block2Key = id(323);
// users
export const U = {
  admin: 1,
  musicResp: 2,
  musicCollab: 3,
  musicViewer: 4,
  mmResp: 5,
  mmCollab: 6,
  soundResp: 7,
  production: 8,
  pastor: 9,
  plain: 10,
  foreignResp: 11,
  assigned: 12,
  streamCollab: 13,
} as const;
export type Db = PGlite;

/**
 * `stopBefore`: apply only migrations that sort before it. Only a window that
 * ends at or before the Producción cleanup keeps a Producción account; over
 * the full set `U.production` is a plain member (the role no longer exists).
 */
export async function createWorld(stopBefore?: string): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    if (!stopBefore || f < stopBefore)
      await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  const legacyProduction =
    stopBefore !== undefined && stopBefore <= PRODUCTION_CLEANUP;
  const users = Object.values(U);
  const mine = users.filter((n) => n !== U.foreignResp);
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','m-demo'),('${otherOrg}','Otra','m-otra');
 insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now(),profile_completed_at=now();
 insert into public.memberships(org_id,user_id,status) values ${mine.map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${otherOrg}','${id(U.foreignResp)}','approved');
 insert into public.teams(id,org_id,name) values('${music}','${org}','Música'),('${sound}','${org}','Sonido'),('${stream}','${org}','Stream'),('${multimedia}','${org}','Multimedia'),('${foreignMusic}','${otherOrg}','Música');
 insert into public.people(id,org_id,first_name,last_name) values ${users.map((n) => `('${id(n + 1000)}','${n === U.foreignResp ? otherOrg : org}','Persona','N${n}')`).join(",")};
 insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${id(U.admin)}','administer'),('${otherOrg}','${id(U.foreignResp)}','administer');`);
  const save = (u: number, special: string | null, areas: object[]) =>
    db.exec(
      `set role authenticated;select set_config('request.jwt.claim.sub','${id(U.admin)}',false);select public.save_member_access('${org}','${id(u)}','${id(u + 1000)}',${special ? `'${special}'` : "null"},'${JSON.stringify(areas)}'::jsonb);reset role`,
    );
  await save(U.musicResp, null, [{ team: music, level: "responsible" }]);
  await save(U.musicCollab, null, [{ team: music, level: "collaborator" }]);
  // «Observa» was retired in V2: this account is a plain member without area.
  await save(U.musicViewer, null, []);
  await save(U.mmResp, null, [{ team: multimedia, level: "responsible" }]);
  await save(U.mmCollab, null, [{ team: multimedia, level: "collaborator" }]);
  await save(U.soundResp, null, [{ team: sound, level: "responsible" }]);
  await save(U.production, legacyProduction ? "production" : null, []);
  await save(U.pastor, "consulta", []);
  await save(U.plain, null, []);
  await save(U.assigned, null, [{ team: sound, level: "collaborator" }]);
  await save(U.streamCollab, null, [{ team: stream, level: "collaborator" }]);
  await db.exec(`insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Celebración',current_date+3,'10:00'),('${foreignMeeting}','${otherOrg}','Otra',current_date+3,'10:00');
 insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev}','${org}','${meeting}',1,'${id(U.admin)}',now()+interval '3 days','Celebración',current_date+3,'10:00');
 insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${block}','${org}','${rev}',0,'Alabanza',1200,'${blockKey}'),('${id(322)}','${org}','${rev}',1,'Prédica',1800,'${block2Key}');
 insert into public.assignments(org_id,meeting_id,block_id,person_id,team_id,status) values('${org}','${meeting}','${block}','${id(U.assigned + 1000)}','${sound}','confirmed');`);
  return db;
}

export async function as(db: PGlite, n: number | null, sql: string) {
  await db.exec(
    `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
  );
  try {
    return await db.query<Record<string, any>>(sql); // eslint-disable-line @typescript-eslint/no-explicit-any
  } finally {
    await db.exec("reset role");
  }
}
