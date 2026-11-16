import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// PGlite does not go through PostgREST, so an ambiguous embed (PGRST201) is
// invisible to the other tests (production incident of 28/10/2026). This
// mirrors PostgREST's relationship search: direct FKs in either direction plus
// many-to-many through any table whose primary key covers a FK to both sides
// (a plain `id` PK table such as swap_requests is not a junction). An embed is safe
// only when exactly one relationship exists, or when it names its FK.
let db: PGlite;
type Fk = { name: string; from: string; to: string; inPk: boolean };
let fks: Fk[] = [];

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  fks = (
    await db.query<Fk>(
      `select c.conname as name, c.conrelid::regclass::text as "from", c.confrelid::regclass::text as "to",
         coalesce((select c.conkey <@ p.conkey from pg_constraint p where p.conrelid = c.conrelid and p.contype = 'p'), false) as "inPk"
       from pg_constraint c join pg_namespace n on n.oid = c.connamespace
       where c.contype = 'f' and n.nspname = 'public'`,
    )
  ).rows.map((r) => ({
    name: r.name,
    from: r.from.replace(/^public\./, ""),
    to: r.to.replace(/^public\./, ""),
    inPk: r.inPk,
  }));
});
afterAll(async () => await db.close());

function relationships(a: string, b: string) {
  const direct = fks.filter(
    (f) => (f.from === a && f.to === b) || (f.from === b && f.to === a),
  );
  const tables = new Set(fks.map((f) => f.from));
  const junctions = [...tables].filter(
    (t) =>
      t !== a &&
      t !== b &&
      fks.some((f) => f.from === t && f.to === a && f.inPk) &&
      fks.some((f) => f.from === t && f.to === b && f.inPk),
  );
  return { direct, junctions };
}

// [parent, embedded] pairs used by plain (unnamed) embeds in src/.
const plainEmbeds: [string, string][] = [
  ["meeting_blocks", "teams"], // src/lib/agenda/server.ts
  ["assignments", "teams"],
  ["assignments", "people"],
  ["area_roles", "teams"], // src/lib/nav-context.ts
  ["team_memberships", "people"], // src/app/(interno)/mi-area/page.tsx
  ["memberships", "profiles"],
  ["block_songs", "songs"], // agenda snapshot; repertoire_items also references songs
  ["meeting_blocks", "block_songs"],
  // Every unnamed embed of the consultation read (src/lib/agenda/server.ts) and
  // of the share-program read (src/lib/share-program/server.ts).
  ["meeting_blocks", "block_guests"],
  ["meeting_blocks", "block_details"],
  ["meeting_blocks", "block_announcements"],
  ["block_announcements", "announcements"],
  ["meeting_blocks", "block_messages"],
  ["block_messages", "messages"],
  ["meeting_blocks", "resource_links"],
  ["resource_links", "resources"],
  ["meeting_blocks", "block_assignment_links"],
  ["block_assignment_links", "assignments"],
  ["assignments", "roles"],
  ["meeting_blocks", "published_block_people"], // COMP-8
  ["meeting_blocks", "block_subactivities"],
  ["block_subactivities", "people"],
];

describe("PostgREST embeds stay unambiguous", () => {
  it.each(plainEmbeds)("%s -> %s has exactly one relationship", (a, b) => {
    const { direct, junctions } = relationships(a, b);
    expect({ direct: direct.map((f) => f.name), junctions }).toSatisfy(
      () => direct.length + junctions.length === 1,
    );
  });

  it("pins the FK named by the memberships -> organizations embed", () => {
    // area_roles also references memberships and organizations, so this embed
    // must be named: organizations!memberships_org_id_fkey(name).
    const { direct, junctions } = relationships("memberships", "organizations");
    expect(direct.map((f) => f.name)).toContain("memberships_org_id_fkey");
    expect(direct.length + junctions.length).toBeGreaterThan(1);
  });

  it("keeps teams -> organizations ambiguous on purpose: any such embed must name its FK", () => {
    // teams_org_id_fkey plus the area_roles junction give two relationships, so a
    // plain teams(organizations(...)) embed would fail with PGRST201.
    const { direct, junctions } = relationships("teams", "organizations");
    expect(direct.length + junctions.length).toBeGreaterThan(1);
  });
});
