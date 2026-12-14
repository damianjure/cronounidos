import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(1),
  other = id(2),
  admin = id(9001),
  pending = id(9002),
  member = id(9003),
  otherAdmin = id(9004);
const metadata = {
  title: "Encuentro ficticio",
  date: "2026-10-18",
  startLocalTime: "10:00",
  timezone: "America/Argentina/Buenos_Aires",
  meetingTypeId: id(401),
  seriesId: null,
};
async function actor(user: string | null, sql: string, params: unknown[] = []) {
  await db.exec(
    `set role ${user ? "authenticated" : "anon"};select set_config('request.jwt.claim.sub','${user ?? ""}',false)`,
  );
  try {
    return await db.query<{ result: unknown }>(sql, params);
  } finally {
    await db.exec("reset role");
  }
}
async function rpc(user: string, name: string, params: unknown[]) {
  const placeholders = params.map((_, i) => `$${i + 1}`).join(",");
  const result = await actor(
    user,
    `select public.${name}(${placeholders}) result`,
    params,
  );
  return result.rows[0]?.result;
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync("supabase/migrations/" + f, "utf8"));
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  await db.exec(
    `insert into public.organizations(id,name,slug) values('${other}','Otra org ficticia','otra-org');insert into auth.users(id,email,raw_user_meta_data) values('${admin}','admin@example.invalid','{}'),('${pending}','pendiente@example.invalid','{"admin":true}'),('${member}','miembro@example.invalid','{}'),('${otherAdmin}','otro@example.invalid','{}');update public.profiles set approved_at=now() where user_id<>'${pending}';update public.profiles set org_id='${org}',person_id='${id(101)}' where user_id='${member}';insert into public.memberships(org_id,user_id,status) values('${org}','${admin}','approved'),('${org}','${pending}','pending'),('${org}','${member}','approved'),('${other}','${otherAdmin}','approved');insert into public.permission_grants(org_id,subject_user_id,permission) values('${org}','${admin}','administer'),('${org}','${member}','read_agenda'),('${other}','${otherAdmin}','administer');insert into public.resources(id,org_id,title,url,resource_type) values('${id(901)}','${org}','Enlace ficticio','https://example.invalid','link');insert into public.songs(id,org_id,title) values('${id(902)}','${other}','Canción de otra org');`,
  );
});
afterAll(async () => db.close());
const count = async () =>
  (
    await db.query<{ n: number }>(
      "select count(*)::int n from public.meetings where org_id=$1 and title='Serie ficticia'",
      [org],
    )
  ).rows[0].n;
const series = { ...metadata, title: "Serie ficticia" };
it("creates every meeting of the series in one transaction", async () => {
  const ids = (await rpc(admin, "create_meeting_series", [
    org,
    series,
    null,
    ["2029-11-04", "2029-11-11", "2029-11-18"],
  ])) as string[];
  expect(ids).toHaveLength(3);
  const dates = (
    await db.query<{ date: string }>(
      "select date::text from public.meetings where id = any($1::uuid[]) order by date",
      [ids],
    )
  ).rows.map((r) => r.date);
  expect(dates).toEqual(["2029-11-04", "2029-11-11", "2029-11-18"]);
  expect(await count()).toBe(3);
});
it("all or nothing: a bad date, a duplicate or a member's call creates none", async () => {
  await expect(
    rpc(admin, "create_meeting_series", [
      org,
      series,
      null,
      ["2029-12-02", "2029-12-02"],
    ]),
  ).rejects.toThrow(/Invalid series/);
  await expect(
    rpc(admin, "create_meeting_series", [
      org,
      { ...series, timezone: "Not/AZone" },
      null,
      ["2029-12-02", "2029-12-09"],
    ]),
  ).rejects.toThrow();
  await expect(
    rpc(admin, "create_meeting_series", [
      org,
      series,
      null,
      Array.from(
        { length: 13 },
        (_, i) => `2030-01-${String(i + 1).padStart(2, "0")}`,
      ),
    ]),
  ).rejects.toThrow(/Invalid series/);
  await expect(
    rpc(member, "create_meeting_series", [
      org,
      series,
      null,
      ["2029-12-02", "2029-12-09"],
    ]),
  ).rejects.toThrow(/Forbidden/);
  expect(await count()).toBe(3);
});

// V2 etapa 1 (S5): every date of the series gets the same template copy as an
// individual creation: area tasks always, indications only when asked.
describe("series from a template", () => {
  const media = id(201);
  const template = id(777);
  const dates = ["2031-03-02", "2031-03-09"];
  const stats = async (ids: string[]) =>
    (
      await db.query<{ tasks: number; indications: number; note: number }>(
        `select
           (select count(*)::int from public.area_tasks where meeting_id = any($1::uuid[])) tasks,
           (select count(*)::int from public.block_indications where meeting_id = any($1::uuid[]) and team_id is not null) indications,
           (select count(*)::int from public.meeting_blocks b join public.meetings m on m.draft_revision_id = b.revision_id
              where m.id = any($1::uuid[]) and b.live_note is not null) note`,
        [ids],
      )
    ).rows[0];
  beforeAll(async () => {
    const defn = JSON.stringify({
      blocks: [
        {
          name: "Bienvenida",
          durationSeconds: 300,
          liveNote: "General de plantilla",
          areaIndications: { [media]: "Logo en pantalla" },
        },
      ],
    });
    await db.exec(
      `insert into public.meeting_templates(id,org_id,name,definition_json) values('${template}','${org}','Domingo serie','${defn}');
       insert into public.template_area_tasks(org_id,template_id,team_id,title,required) values('${org}','${template}','${media}','Preparar proyector',true)`,
    );
  });
  it("copies tasks and indications to every date by default", async () => {
    const ids = (await rpc(admin, "create_meeting_series", [
      org,
      { ...series, title: "Serie con plantilla" },
      template,
      dates,
    ])) as string[];
    expect(await stats(ids)).toEqual({ tasks: 2, indications: 2, note: 2 });
  });
  it("«Empezar vacías» keeps the tasks but drops indications and the general note", async () => {
    const ids = (await rpc(admin, "create_meeting_series", [
      org,
      { ...series, title: "Serie vacía" },
      template,
      ["2031-04-06", "2031-04-13"],
      false,
    ])) as string[];
    expect(await stats(ids)).toEqual({ tasks: 2, indications: 0, note: 0 });
  });
  // The path the form takes with «Repetir cada semana» (audit F03).
  it("the app's weekly call copies the team tasks to every date", async () => {
    const before = await db.query<{ n: number }>(
      `select count(*)::int n from public.area_tasks`,
    );
    await rpc(admin, "create_meeting_series_once", [
      org,
      id(779),
      { ...series, title: "Serie desde el formulario" },
      template,
      ["2031-05-04", "2031-05-11"],
      true,
    ]);
    const after = await db.query<{ n: number }>(
      `select count(*)::int n from public.area_tasks`,
    );
    expect(after.rows[0].n - before.rows[0].n).toBe(2);
  });
  it("anon cannot call it, and a member without editor access creates nothing", async () => {
    await expect(
      actor(
        null,
        `select public.create_meeting_series($1,$2::jsonb,$3,$4::date[],false) result`,
        [org, series, template, dates],
      ),
    ).rejects.toThrow();
    const before = await count();
    await expect(
      rpc(member, "create_meeting_series", [
        org,
        { ...series, title: "Serie ficticia" },
        template,
        ["2031-06-01", "2031-06-08"],
        true,
      ]),
    ).rejects.toThrow(/Forbidden/);
    expect(await count()).toBe(before);
  });
  it("an invalid template rolls the whole series back", async () => {
    const before = await count();
    await expect(
      rpc(admin, "create_meeting_series", [
        org,
        { ...series, title: "Serie ficticia" },
        id(778),
        ["2031-07-06", "2031-07-13"],
        true,
      ]),
    ).rejects.toThrow(/Invalid template/);
    expect(await count()).toBe(before);
  });
  it("without a template nothing is copied", async () => {
    const ids = (await rpc(admin, "create_meeting_series", [
      org,
      { ...series, title: "Serie sin plantilla" },
      null,
      ["2031-05-04", "2031-05-11"],
      false,
    ])) as string[];
    expect(await stats(ids)).toEqual({ tasks: 0, indications: 0, note: 0 });
  });
});
