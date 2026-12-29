import type { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { migratedDb } from "../integration/support/migrated-db";
import { setMailQuiet } from "./mail-quiet";

// PGlite world for the V2 access suites: every migration applied, two orgs,
// the base teams and one user per access of the plan's matrix. Fictitious data.
export const id = (n: number) =>
  `97000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const org = id(100),
  otherOrg = id(101);
export const U = {
  admin: 1,
  programResp: 2,
  programCollab: 3,
  musicResp: 4,
  musicCollab: 5,
  soundResp: 6,
  soundCollab: 7,
  pastor: 8,
  plain: 9,
  foreignAdmin: 10,
  foreignResp: 11,
  viewer: 12,
  other: 13,
} as const;

const PRELUDE = `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}',banned_until timestamptz);create table auth.identities(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,provider text not null);create table auth.sessions(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`;

export class World {
  db!: PGlite;
  teams: Record<string, string> = {};
  foreignTeam = id(400);

  /** `stopBefore`: apply only migrations that sort before it (to rehearse one migration over old data). */
  static async create(extraUsers = 0, stopBefore?: string): Promise<World> {
    const w = new World();
    w.db = await migratedDb(
      PRELUDE,
      stopBefore ? (f) => f < stopBefore : undefined,
    );
    const users = Array.from({ length: 13 + extraUsers }, (_, i) => i + 1);
    const home = users.filter(
      (n) => n !== U.foreignAdmin && n !== U.foreignResp,
    );
    await w.db
      .exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','v2-acc'),('${otherOrg}','Otra','v2-otra');
 insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now(),profile_completed_at=now();
 insert into public.memberships(org_id,user_id,status) values ${home.map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${otherOrg}','${id(U.foreignAdmin)}','approved'),('${otherOrg}','${id(U.foreignResp)}','approved');
 insert into public.teams(id,org_id,name) values('${w.foreignTeam}','${otherOrg}','Foráneo');
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(U.admin)}','administer',null),('${otherOrg}','${id(U.foreignAdmin)}','administer',null);
 select private.ensure_base_teams('${org}');`);
    for (const r of (
      await w.db.query<{ area_key: string; id: string }>(
        `select area_key,id from public.teams where org_id='${org}' and area_key is not null`,
      )
    ).rows)
      w.teams[r.area_key] = r.id;
    return w;
  }

  /** Applies the migrations from `first` on (the ones `create` held back). */
  /** Applies the migrations from `first` on, up to `before` (not included). */
  async applyFrom(first: string, before = "9") {
    for (const f of readdirSync("supabase/migrations").sort())
      if (f >= first && f < before)
        await this.db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
    await setMailQuiet(this.db);
  }

  async as<T = Record<string, unknown>>(n: number | null, sql: string) {
    await this.db.exec(
      `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
    );
    try {
      return await this.db.query<T>(sql);
    } finally {
      await this.db.exec(
        "reset role;select set_config('request.jwt.claim.sub','',false)",
      );
    }
  }

  /** Admin saves a person's access: special role + areas (+ optional extras). */
  save(
    user: number,
    special: string | null,
    areas: { team: string; level: string }[] = [],
    by: number = U.admin,
  ) {
    return this.as(
      by,
      `select public.save_member_access('${org}','${id(user)}',null,${special ? `'${special}'` : "null"},'${JSON.stringify(areas)}'::jsonb)`,
    );
  }

  async can(user: number, permission: string, team?: string) {
    const r = await this.as<{ ok: boolean }>(
      user,
      `select public.has_permission('${org}','${permission}'${team ? `,'${team}'` : ""}) as ok`,
    );
    return r.rows[0].ok;
  }

  /** Effective grants of a user as "permission" (org) or "permission@team". */
  async grants(user: number) {
    const key = Object.fromEntries(
      Object.entries(this.teams).map(([k, v]) => [v, k]),
    );
    return (
      await this.db.query<{ permission: string; team_id: string | null }>(
        `select permission::text,team_id from public.permission_grants where org_id='${org}' and subject_user_id='${id(user)}' order by 1,2`,
      )
    ).rows.map((g) =>
      g.team_id
        ? `${g.permission}@${key[g.team_id] ?? g.team_id}`
        : g.permission,
    );
  }
}
