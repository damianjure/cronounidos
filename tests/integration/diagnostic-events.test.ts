import { beforeAll, afterAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
let db: PGlite;
const id = (n: number) =>
  `96000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  otherOrg = id(101),
  meetingA = id(300),
  foreignMeeting = id(301);
async function as(n: number | null, sql: string) {
  await db.exec(
    `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
  );
  try {
    return await db.query(sql);
  } finally {
    await db.exec("reset role");
  }
}
const record = (
  orgId: string,
  event: string,
  meeting: string | null = null,
  value: number | null = null,
  device = "android",
) =>
  `select public.record_diagnostic_event('${orgId}','${event}','live','TypeError',null,${meeting ? `'${meeting}'` : "null"},${value ?? "null"},'${device}')`;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  for (const f of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Diag','diag-a'),('${otherOrg}','Otra','diag-b');
insert into auth.users(id) values ${[1, 3, 7, 9].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values('${org}','${id(1)}','approved'),('${org}','${id(3)}','approved'),('${otherOrg}','${id(7)}','approved'),('${org}','${id(9)}','pending');
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(1)}','administer',null),('${org}','${id(3)}','operate_live',null),('${otherOrg}','${id(7)}','administer',null);
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meetingA}','${org}','Piloto','2026-11-01','10:00'),('${foreignMeeting}','${otherOrg}','Ajena','2026-11-01','10:00');`);
});
afterAll(async () => db?.close());

it("stores an event from an approved member without any user id", async () => {
  await as(3, record(org, "live_advance", meetingA, 420));
  const rows = await db.query<Record<string, unknown>>(
    "select * from private.diagnostic_events",
  );
  expect(rows.rows).toHaveLength(1);
  expect(rows.rows[0]).toMatchObject({
    org_id: org,
    event: "live_advance",
    meeting_id: meetingA,
    value_ms: 420,
    device: "android",
  });
  expect(Object.keys(rows.rows[0])).not.toContain("user_id");
});

it("rejects anonymous, pending and foreign-org writers", async () => {
  await expect(as(null, record(org, "client_error"))).rejects.toThrow(
    /permission denied/,
  );
  await expect(as(9, record(org, "client_error"))).rejects.toThrow(
    /Forbidden/,
  );
  await expect(as(7, record(org, "client_error"))).rejects.toThrow(
    /Forbidden/,
  );
});

it("rejects a meeting from another organization and unknown events", async () => {
  await expect(
    as(3, record(org, "live_advance", foreignMeeting, 10)),
  ).rejects.toThrow(/Invalid meeting/);
  await expect(as(3, record(org, "made_up"))).rejects.toThrow(/check/);
  await expect(
    as(3, record(org, "live_advance", meetingA, 999_999_999)),
  ).rejects.toThrow(/check/);
});

it("keeps the table closed to API roles", async () => {
  await expect(
    as(1, "select * from private.diagnostic_events"),
  ).rejects.toThrow(/permission denied/);
});

it("only an administrator reads the grouped backlog", async () => {
  await expect(
    as(3, `select public.diagnostic_backlog('${org}',7)`),
  ).rejects.toThrow(/Forbidden/);
  await expect(
    as(7, `select public.diagnostic_backlog('${org}',7)`),
  ).rejects.toThrow(/Forbidden/);
});

it("groups errors and summarizes metrics per meeting and period", async () => {
  await db.exec("delete from private.diagnostic_events");
  await as(3, record(org, "client_error", null, null, "ios"));
  await as(3, record(org, "client_error", null, null, "android"));
  await as(3, record(org, "client_error", null, null, "android"));
  for (const value of [100, 200, 300, 400, 1000])
    await as(3, record(org, "live_advance", meetingA, value));
  await as(7, record(otherOrg, "client_error"));
  await db.exec(
    `update private.diagnostic_events set created_at=now()-interval '10 days' where value_ms=1000`,
  );
  const result = await as(1, `select public.diagnostic_backlog('${org}',7) b`);
  const backlog = (result.rows[0] as { b: Record<string, unknown> }).b;
  expect(backlog.errors).toEqual([
    expect.objectContaining({
      event: "client_error",
      area: "live",
      name: "TypeError",
      count: 3,
      devices: ["android", "ios"],
    }),
  ]);
  expect(backlog.metrics).toEqual([
    {
      meetingId: meetingA,
      meetingTitle: "Piloto",
      event: "live_advance",
      n: 4,
      p50: 250,
      p95: 385,
      max: 400,
    },
  ]);
});

it("clamps the period to between 1 and 90 days", async () => {
  await expect(
    as(1, `select public.diagnostic_backlog('${org}',0)`),
  ).rejects.toThrow(/Invalid period/);
  await expect(
    as(1, `select public.diagnostic_backlog('${org}',91)`),
  ).rejects.toThrow(/Invalid period/);
});
