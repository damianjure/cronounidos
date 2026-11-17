import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// Paso 6 · enlaces en el bloque y Contenidos: messages.slides_url,
// resources.note and who may create/edit resources. Nothing here widens a
// permission: the same `plan` rule guards the Contenidos form and the block.
let db: PGlite;
const id = (n: number) =>
  `71000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(1),
  other = id(2);
const U = { admin: 11, planner: 12, viewer: 13, outsider: 14 };
async function as(n: number | null, sql: string, params: unknown[] = []) {
  await db.exec(
    `set role ${n === null ? "anon" : "authenticated"}; select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
  );
  try {
    return await db.query<Record<string, unknown>>(sql, params);
  } finally {
    await db.exec("reset role");
  }
}
const fails = async (n: number | null, sql: string, params: unknown[] = []) =>
  as(n, sql, params).then(
    () => null,
    (e: Error) => e.message,
  );

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
    create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`);
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  const users = Object.values(U);
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Prueba','enlaces'),('${other}','Otra','enlaces-otra');
    insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
    update public.profiles set approved_at=now();
    insert into public.memberships(org_id,user_id,status) values
      ${[U.admin, U.planner, U.viewer].map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${other}','${id(U.outsider)}','approved');
    insert into public.permission_grants(org_id,subject_user_id,permission) values
      ('${org}','${id(U.admin)}','administer'),
      ('${org}','${id(U.planner)}','plan'),('${org}','${id(U.planner)}','read_content'),
      ('${org}','${id(U.viewer)}','read_content'),
      ('${other}','${id(U.outsider)}','administer');`);
});
afterAll(async () => await db.close());

describe("messages.slides_url", () => {
  const insert = (n: number, url: string | null) =>
    as(
      n,
      "insert into public.messages(org_id,title,slides_url) values($1,'Fe en acción',$2) returning id",
      [org, url],
    );
  it("accepts an HTTPS link or none, for those who plan", async () => {
    expect(
      (await insert(U.planner, "https://www.canva.com/design/abc/view")).rows,
    ).toHaveLength(1);
    expect((await insert(U.planner, null)).rows).toHaveLength(1);
  });
  it("rejects http, other schemes, credentials and spaces", async () => {
    for (const bad of [
      "http://www.canva.com/x",
      "javascript:alert(1)",
      "https://user:pw@canva.com/x",
      "https://canva.com/a b",
      `https://canva.com/${"a".repeat(2100)}`,
    ])
      expect(await insert(U.planner, bad).catch((e) => e.message)).toMatch(
        /check|violates/i,
      );
  });
  it("is not writable by someone who only reads content", async () => {
    expect(
      await insert(U.viewer, "https://canva.com/x").catch((e) => e.message),
    ).toMatch(/row-level security/);
  });
  it("is readable with read_content, not by anonymous or another org", async () => {
    const q =
      "select slides_url from public.messages where slides_url is not null";
    expect((await as(U.viewer, q)).rows.length).toBeGreaterThan(0);
    expect((await as(U.outsider, q)).rows).toHaveLength(0);
    expect(await fails(null, q)).toMatch(/permission denied/);
  });
});

describe("resources.note and creating a link from a block", () => {
  const insert = (n: number, note: string | null, title = "Video") =>
    as(
      n,
      "insert into public.resources(org_id,title,url,resource_type,note) values($1,$2,'https://youtu.be/abc','link',$3) returning id",
      [org, title, note],
    );
  it("lets whoever holds plan (every editor) create a link with a note", async () => {
    const created = await insert(U.planner, "Arrancar en el minuto 0:10");
    expect(created.rows).toHaveLength(1);
    expect((await insert(U.admin, null)).rows).toHaveLength(1);
  });
  it("does not let a reader or another org create resources", async () => {
    expect(await insert(U.viewer, null).catch((e) => e.message)).toMatch(
      /row-level security/,
    );
    expect(await insert(U.outsider, null).catch((e) => e.message)).toMatch(
      /row-level security/,
    );
    expect(await fails(null, "select 1 from public.resources")).toMatch(
      /permission denied/,
    );
  });
  it("limits the note to 500 characters", async () => {
    expect(
      await insert(U.planner, "n".repeat(501)).catch((e) => e.message),
    ).toMatch(/check|violates/i);
    expect((await insert(U.planner, "n".repeat(500))).rows).toHaveLength(1);
  });
  it("edits an unlinked URL resource with the 5-argument function, same guards", async () => {
    const { rows } = await insert(U.planner, null, "Antes");
    const rid = rows[0].id as string;
    await as(
      U.planner,
      "select public.update_unlinked_url_resource($1,'Después','https://youtu.be/xyz','link','Nota nueva')",
      [rid],
    );
    const row = (
      await as(
        U.planner,
        "select title,url,note from public.resources where id=$1",
        [rid],
      )
    ).rows[0];
    expect(row).toEqual({
      title: "Después",
      url: "https://youtu.be/xyz",
      note: "Nota nueva",
    });
    expect(
      await fails(
        U.viewer,
        "select public.update_unlinked_url_resource($1,'x','https://a.b','link',null)",
        [rid],
      ),
    ).toMatch(/Forbidden/);
    expect(
      await fails(
        U.outsider,
        "select public.update_unlinked_url_resource($1,'x','https://a.b','link',null)",
        [rid],
      ),
    ).toMatch(/Forbidden/);
    expect(
      await fails(
        U.planner,
        "select public.update_unlinked_url_resource($1,'x','http://a.b','link',null)",
        [rid],
      ),
    ).toMatch(/Invalid resource/);
    expect(
      await fails(
        U.planner,
        "select public.update_unlinked_url_resource($1,'x','https://a.b','link',$2)",
        [rid, "n".repeat(501)],
      ),
    ).toMatch(/Invalid resource/);
    expect(
      await fails(
        null,
        "select public.update_unlinked_url_resource($1,'x','https://a.b','link',null)",
        [rid],
      ),
    ).toMatch(/permission denied/);
  });
  it("keeps the 4-argument function working and leaves the note alone", async () => {
    const { rows } = await insert(U.planner, "Conservar", "Cuatro");
    const rid = rows[0].id as string;
    await as(
      U.planner,
      "select public.update_unlinked_url_resource($1,'Cuatro 2','https://youtu.be/q','link')",
      [rid],
    );
    expect(
      (
        await as(U.planner, "select note from public.resources where id=$1", [
          rid,
        ])
      ).rows[0].note,
    ).toBe("Conservar");
  });
  it("never lets a file resource be edited through the note function", async () => {
    await db.exec(
      `insert into public.resources(id,org_id,title,storage_path,resource_type) values('${id(900)}','${org}','Archivo','${org}/a.pdf','document')`,
    );
    expect(
      await fails(
        U.planner,
        "select public.update_unlinked_url_resource($1,'x','https://a.b','link',null)",
        [id(900)],
      ),
    ).toMatch(/Resource in use/);
  });
  it("stores a blank note as none and refuses a resource already linked", async () => {
    const { rows } = await insert(U.planner, "x", "Con nota");
    const rid = rows[0].id as string;
    await as(
      U.planner,
      "select public.update_unlinked_url_resource($1,'Con nota','https://a.b','link','   ')",
      [rid],
    );
    expect(
      (
        await as(U.planner, "select note from public.resources where id=$1", [
          rid,
        ])
      ).rows[0].note,
    ).toBeNull();
    // A link to a block makes the resource «in use»: it can no longer change.
    await db.exec(`
      insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(910)}','${org}','Reunión','2026-12-01','10:00');
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start)
        values('${id(911)}','${org}','${id(910)}',1,'${id(U.admin)}','2026-12-01 13:00+00');
      insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds) values('${id(912)}','${org}','${id(911)}',0,'Bienvenida',180);
      insert into public.resource_links(org_id,resource_id,block_id) values('${org}','${rid}','${id(912)}');`);
    expect(
      await fails(
        U.planner,
        "select public.update_unlinked_url_resource($1,'x','https://a.b','link','n')",
        [rid],
      ),
    ).toMatch(/Resource in use/);
  });
  it("keeps the note off direct updates and slides off anonymous writes", async () => {
    expect(
      await fails(U.planner, "update public.resources set note='directo'"),
    ).toMatch(/permission denied/);
    expect(
      await fails(
        null,
        "update public.messages set slides_url='https://a.b/c'",
      ),
    ).toMatch(/permission denied/);
    expect(
      await fails(
        null,
        "insert into public.messages(org_id,title,slides_url) values($1,'x','https://a.b/c')",
        [org],
      ),
    ).toMatch(/permission denied/);
    const before = (
      await as(
        U.admin,
        "select count(*)::int n from public.messages where slides_url='https://hack.example/x'",
      )
    ).rows[0].n;
    await as(
      U.viewer,
      "update public.messages set slides_url='https://hack.example/x'",
    );
    await as(
      U.outsider,
      "update public.messages set slides_url='https://hack.example/x'",
    );
    expect(
      (
        await as(
          U.admin,
          "select count(*)::int n from public.messages where slides_url='https://hack.example/x'",
        )
      ).rows[0].n,
    ).toBe(before);
  });
});
