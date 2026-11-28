import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
import { beforeAll, afterAll, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { emptyBlock, snapshotSchema } from "@/lib/editor/model";
import { liveSnapshot, type LiveSnapshot } from "@/lib/live/model";
let db: PGlite;
const id = (n: number) =>
  `90000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = "10000000-0000-4000-8000-000000000001",
  admin = id(1),
  reader = id(2),
  operator = id(3),
  scoped = id(4),
  pending = id(5),
  outsider = id(6),
  other = id(99);
async function rpc(user: string | null, name: string, args: unknown[]) {
  await db.exec(
    `set role ${user ? "authenticated" : "anon"};select set_config('request.jwt.claim.sub','${user ?? ""}',false)`,
  );
  try {
    const r = await db.query<{ result: unknown }>(
      `select public.${name}(${args.map((_, i) => `$${i + 1}`).join(",")}) result`,
      args,
    );
    return r.rows[0].result;
  } finally {
    await db.exec("reset role");
  }
}

const blockKey = (n: number) =>
  `b0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
async function meeting() {
  const meta = {
    title: "Reunión con participantes",
    date: "2029-10-01",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  const s = snapshotSchema.parse(
    await rpc(admin, "create_editor_meeting", [org, meta, null]),
  );
  return snapshotSchema.parse(
    await rpc(admin, "publish_editor_snapshot", [
      s.meetingId,
      s.version,
      meta,
      [
        {
          ...emptyBlock("Bienvenida"),
          clientKey: blockKey(1),
          durationSeconds: 300,
        },
        {
          ...emptyBlock("Alabanza"),
          clientKey: blockKey(2),
          durationSeconds: 600,
        },
      ],
    ]),
  );
}
const person = (n: number) =>
  `c0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [production, referent, self, stranger] = [id(11), id(12), id(13), id(14)];
const [pSelf, pReferent, pNoAccount, pForeign] = [
  person(1),
  person(2),
  person(3),
  person(4),
];
beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  // Historical window: Producción cannot exist after the cleanup migration.
  for (const file of readdirSync("supabase/migrations").sort())
    if (file < PRODUCTION_CLEANUP)
      await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  await db.exec(
    `insert into public.organizations(id,name,slug) values('${other}','Otra org ficticia','live-other');insert into auth.users(id,email) values ${[admin, reader, operator, scoped, pending, outsider].map((user, i) => `('${user}','live-${i}@example.invalid')`).join(",")};update public.profiles set approved_at=now() where user_id<>'${pending}';insert into public.memberships(org_id,user_id,status) values ${[admin, reader, operator, scoped, pending].map((user) => `('${org}','${user}','${user === pending ? "pending" : "approved"}')`).join(",")},('${other}','${outsider}','approved');insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${admin}','administer',null),('${org}','${reader}','read_agenda',null),('${org}','${operator}','operate_live',null),('${org}','${scoped}','operate_live','10000000-0000-4000-8000-000000000201'),('${other}','${outsider}','administer',null);`,
  );

  await db.exec(`insert into auth.users(id,email) values ${[production, referent, self, stranger].map((u, i) => `('${u}','p-${i}@example.invalid')`).join(",")};
update public.profiles set approved_at=now() where user_id in (${[production, referent, self, stranger].map((u) => `'${u}'`).join(",")});
insert into public.memberships(org_id,user_id,status) values ${[production, referent, self, stranger].map((u) => `('${org}','${u}','approved')`).join(",")};
insert into public.people(id,org_id,first_name,last_name) values ('${pSelf}','${org}','Ana','Propia'),('${pReferent}','${org}','Rita','Referente'),('${pNoAccount}','${org}','Nora','SinCuenta');
insert into public.people(id,org_id,first_name,last_name) values ('${pForeign}','${other}','Otra','Persona');`);
  await rpc(admin, "save_member_access", [
    org,
    production,
    null,
    "production",
    "[]",
  ]);
  await rpc(admin, "save_member_access", [
    org,
    referent,
    pReferent,
    null,
    "[]",
  ]);
  await rpc(admin, "save_member_access", [org, self, pSelf, null, "[]"]);
  await rpc(admin, "save_member_access", [org, stranger, null, null, "[]"]);
  // Slice 7 (S8): only the Responsable de Programa or Admin start and close
  // the live, so the operator of this suite is a Responsable de Programa.
  await db.exec(`select private.ensure_base_teams('${org}');
insert into public.area_roles(org_id,user_id,team_id,level) select '${org}',u,id,'responsible' from unnest(array['${operator}','${production}']::uuid[]) u, public.teams where org_id='${org}' and area_key='program'`);
});
afterAll(async () => db.close());

async function snapshot(user: string, meetingId: string) {
  return liveSnapshot.parse(await rpc(user, "get_live_snapshot", [meetingId]));
}
async function transition(s: LiveSnapshot, command: string, user = operator) {
  return liveSnapshot.parse(
    await rpc(user, "transition_live", [
      s.meetingId,
      s.version,
      crypto.randomUUID(),
      command,
    ]),
  );
}

async function running() {
  const m = await meeting();
  const ready = await snapshot(operator, m.meetingId);
  const s = await transition(ready, "start", operator);
  return { m, s };
}
const control = async (u: string, meetingId: string) =>
  (await rpc(u, "get_live_control", [meetingId])) as {
    isMe: boolean;
    hasController: boolean;
  };
// E15 T9: handing over is an offer; the recipient accepts with one tap.
const offer = (u: string | null, meetingId: string, to: string) =>
  rpc(u, "hand_over_live_control", [meetingId, to]);
const accept = (u: string, meetingId: string) =>
  rpc(u, "accept_live_handover", [meetingId]);
async function handOver(u: string | null, meetingId: string, to: string) {
  const r = await offer(u, meetingId, to);
  await accept(to, meetingId);
  return r;
}

it("the controller hands control to a Producción account and the console follows", async () => {
  const { m, s } = await running();
  await handOver(operator, m.meetingId, production);
  expect((await control(production, m.meetingId)).isMe).toBe(true);
  expect((await control(operator, m.meetingId)).isMe).toBe(false);
  await expect(transition(s, "finish_block", operator)).rejects.toThrow(
    /Another operator has control/,
  );
  const events = await db.query<{ action: string }>(
    `select action from private.live_control_events where meeting_id='${m.meetingId}' order by id`,
  );
  expect(events.rows.map((r) => r.action)).toEqual([
    "start",
    "handover_offer",
    "handover",
  ]);
});
it("only Producción or Admin accounts can receive control (A25)", async () => {
  const { m } = await running();
  for (const to of [reader, scoped, stranger, outsider, self])
    await expect(handOver(operator, m.meetingId, to)).rejects.toThrow(
      /Invalid recipient/,
    );
  await handOver(operator, m.meetingId, admin);
  expect((await control(admin, m.meetingId)).isMe).toBe(true);
});
it("only the controller or Admin hands over, never anon, and only a running meeting", async () => {
  const { m } = await running();
  await expect(handOver(production, m.meetingId, admin)).rejects.toThrow(
    /Not the controller/,
  );
  await expect(handOver(null, m.meetingId, production)).rejects.toThrow();
  await expect(handOver(reader, m.meetingId, production)).rejects.toThrow(
    /Forbidden/,
  );
  await handOver(admin, m.meetingId, production);
  expect((await control(production, m.meetingId)).isMe).toBe(true);
  const idle = await meeting();
  await expect(handOver(admin, idle.meetingId, production)).rejects.toThrow(
    /not running/i,
  );
});
it("lists only Producción and Admin accounts as candidates, for those who operate", async () => {
  const { m } = await running();
  const rows = (await rpc(operator, "live_control_candidates", [
    m.meetingId,
  ])) as { userId: string }[];
  // VIVO-3: quien cede (operator) no se ofrece a sí mismo.
  expect(rows.map((r) => r.userId).sort()).toEqual([admin, production].sort());
  for (const who of [reader, stranger, outsider, null])
    await expect(
      rpc(who, "live_control_candidates", [m.meetingId]),
    ).rejects.toThrow();
});
it("a Responsable de Programa receives control and is listed as a candidate; a Colabora does not (S1)", async () => {
  const [lead, helper] = [id(15), id(16)];
  await db.exec(`insert into auth.users(id,email) values ('${lead}','prog-0@example.invalid'),('${helper}','prog-1@example.invalid');
update public.profiles set approved_at=now() where user_id in ('${lead}','${helper}');
insert into public.memberships(org_id,user_id,status) values ('${org}','${lead}','approved'),('${org}','${helper}','approved');
select private.ensure_base_teams('${org}');`);
  const program = (
    await db.query<{ id: string }>(
      `select id from public.teams where org_id='${org}' and area_key='program'`,
    )
  ).rows[0].id;
  await rpc(admin, "save_member_access", [
    org,
    lead,
    null,
    null,
    JSON.stringify([{ team: program, level: "responsible" }]),
  ]);
  await rpc(admin, "save_member_access", [
    org,
    helper,
    null,
    null,
    JSON.stringify([{ team: program, level: "collaborator" }]),
  ]);
  const { m } = await running();
  const rows = (await rpc(operator, "live_control_candidates", [
    m.meetingId,
  ])) as { userId: string }[];
  expect(rows.map((r) => r.userId)).toContain(lead);
  expect(rows.map((r) => r.userId)).not.toContain(helper);
  await expect(handOver(operator, m.meetingId, helper)).rejects.toThrow(
    /Invalid recipient/,
  );
  await handOver(operator, m.meetingId, lead);
  expect((await control(lead, m.meetingId)).isMe).toBe(true);
});

// ---- E15 T9: handover needs the recipient's tap (P15) ----
type HandoverState = {
  pending: boolean;
  toMe: boolean;
  byMe: boolean;
  toName: string | null;
  secondsLeft: number;
};
const handoverOf = async (u: string, meetingId: string) =>
  (
    (await rpc(u, "get_live_relay", [meetingId])) as {
      handover: HandoverState;
    }
  ).handover;
const ageOffer = (meetingId: string, seconds: number) =>
  db.exec(
    `update private.live_handover_offers set offered_at = offered_at - interval '${seconds} seconds' where meeting_id='${meetingId}'`,
  );
let nextUser = 200;
// A Responsable of another team (not Programa) with the live faculty on.
async function teamResponsible(name: string, email: string) {
  const user = id(nextUser++);
  const personId = person(nextUser);
  await db.exec(`insert into auth.users(id,email) values ('${user}','${email}');
update public.profiles set approved_at=now(), display_name='${name}' where user_id='${user}';
insert into public.memberships(org_id,user_id,status) values ('${org}','${user}','approved');
insert into public.people(id,org_id,first_name,last_name) values ('${personId}','${org}','${name}','Equipo');
update public.profiles set org_id='${org}', person_id='${personId}' where user_id='${user}';
insert into public.area_roles(org_id,user_id,team_id,level) select '${org}','${user}',id,'responsible' from public.teams where org_id='${org}' and area_key='music';
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values ('${org}','${user}','operate_live',null)`);
  return { user, personId };
}
const confirmPerson = (meetingId: string, personId: string) =>
  db.exec(
    `insert into public.assignments(org_id,meeting_id,block_id,person_id,status) select '${org}','${meetingId}',b.id,'${personId}','confirmed' from public.meeting_blocks b join public.meetings m on m.published_revision_id=b.revision_id where m.id='${meetingId}' order by b.sort_order limit 1`,
  );

it("E15 T9: an offer does not move the control until the recipient accepts", async () => {
  const { m } = await running();
  await offer(operator, m.meetingId, production);
  expect((await control(operator, m.meetingId)).isMe).toBe(true);
  expect((await control(production, m.meetingId)).isMe).toBe(false);
  expect(await handoverOf(production, m.meetingId)).toMatchObject({
    pending: true,
    toMe: true,
    byMe: false,
  });
  expect(await handoverOf(operator, m.meetingId)).toMatchObject({
    pending: true,
    toMe: false,
    byMe: true,
  });
  await accept(production, m.meetingId);
  expect((await control(production, m.meetingId)).isMe).toBe(true);
  expect((await handoverOf(operator, m.meetingId)).pending).toBe(false);
});
it("E15 T9: only the recipient accepts; someone else changes nothing", async () => {
  const { m } = await running();
  await offer(operator, m.meetingId, production);
  for (const who of [admin, operator, reader]) {
    const r = (await accept(who, m.meetingId).catch(() => ({ ok: false }))) as {
      ok: boolean;
    };
    expect(r.ok).toBe(false);
  }
  expect((await control(operator, m.meetingId)).isMe).toBe(true);
});
it("E15 T9: declining or cancelling leaves the control with who offered", async () => {
  const { m } = await running();
  await offer(operator, m.meetingId, production);
  await rpc(production, "decline_live_handover", [m.meetingId]);
  expect((await control(operator, m.meetingId)).isMe).toBe(true);
  expect((await handoverOf(operator, m.meetingId)).pending).toBe(false);
  await expect(accept(production, m.meetingId)).resolves.toMatchObject({
    ok: false,
  });
  await offer(operator, m.meetingId, production);
  await rpc(operator, "decline_live_handover", [m.meetingId]);
  expect((await handoverOf(production, m.meetingId)).pending).toBe(false);
  await expect(
    rpc(reader, "decline_live_handover", [m.meetingId]),
  ).rejects.toThrow();
});
it("E15 T9: without an answer the offer expires after 2 minutes and the control stays", async () => {
  const { m } = await running();
  await offer(operator, m.meetingId, production);
  await ageOffer(m.meetingId, 100);
  const left = (await handoverOf(operator, m.meetingId)).secondsLeft;
  expect(left).toBeGreaterThan(0);
  expect(left).toBeLessThanOrEqual(20);
  await ageOffer(m.meetingId, 30);
  expect((await handoverOf(operator, m.meetingId)).pending).toBe(false);
  await expect(accept(production, m.meetingId)).resolves.toMatchObject({
    ok: false,
    reason: "no_offer",
  });
  expect((await control(operator, m.meetingId)).isMe).toBe(true);
});
it("E15 T9: anyone enabled can still take the control while an offer is pending, and the offer dies", async () => {
  const { m } = await running();
  await offer(operator, m.meetingId, production);
  await rpc(admin, "take_live_control", [m.meetingId]);
  expect((await control(admin, m.meetingId)).isMe).toBe(true);
  expect((await handoverOf(production, m.meetingId)).pending).toBe(false);
  await expect(accept(production, m.meetingId)).resolves.toMatchObject({
    ok: false,
  });
  expect((await control(admin, m.meetingId)).isMe).toBe(true);
});
it("E15 T9: a new offer replaces the previous one", async () => {
  const { m } = await running();
  await offer(operator, m.meetingId, production);
  await offer(operator, m.meetingId, admin);
  await expect(accept(production, m.meetingId)).resolves.toMatchObject({
    ok: false,
  });
  await accept(admin, m.meetingId);
  expect((await control(admin, m.meetingId)).isMe).toBe(true);
});
it("E15 T9: a Responsable of another team is a candidate only once confirmed in that meeting", async () => {
  const { user, personId } = await teamResponsible("Rita", "rita@ejemplo.test");
  const { m } = await running();
  const ids = async () =>
    (
      (await rpc(operator, "live_control_candidates", [m.meetingId])) as {
        userId: string;
      }[]
    ).map((r) => r.userId);
  expect(await ids()).not.toContain(user);
  await expect(offer(operator, m.meetingId, user)).rejects.toThrow(
    /Invalid recipient/,
  );
  await confirmPerson(m.meetingId, personId);
  expect(await ids()).toContain(user);
  await handOver(operator, m.meetingId, user);
  expect((await control(user, m.meetingId)).isMe).toBe(true);
  // Confirmed in another meeting does not count.
  const other2 = await running();
  await expect(offer(operator, other2.m.meetingId, user)).rejects.toThrow(
    /Invalid recipient/,
  );
});
it("E15 T9: two candidates with the same name are told apart by team and masked email", async () => {
  const a = await teamResponsible("Sofía", "sofia.uno@ejemplo.test");
  const b = await teamResponsible("Sofía", "otra.sofia@ejemplo.test");
  const { m } = await running();
  await confirmPerson(m.meetingId, a.personId);
  await confirmPerson(m.meetingId, b.personId);
  const rows = (await rpc(operator, "live_control_candidates", [
    m.meetingId,
  ])) as { userId: string; name: string; detail: string }[];
  const sofias = rows.filter((r) => r.name === "Sofía");
  expect(sofias).toHaveLength(2);
  expect(new Set(sofias.map((r) => r.detail)).size).toBe(2);
  for (const s of sofias) {
    expect(s.detail).toContain("***@ejemplo.test");
    expect(s.detail).not.toContain("sofia.uno");
    expect(s.detail).not.toContain("otra.sofia");
  }
});
it("E15 T9: Administración can offer a free control; outsiders learn nothing; anon has no access", async () => {
  const { m } = await running();
  await rpc(operator, "release_live_control", [m.meetingId]);
  await expect(offer(admin, m.meetingId, production)).resolves.toBeTruthy();
  await accept(production, m.meetingId);
  expect((await control(production, m.meetingId)).isMe).toBe(true);
  // Someone with no access to this meeting sees the same error either way.
  await expect(accept(outsider, m.meetingId)).rejects.toThrow(/Forbidden/);
  const idle = await meeting();
  await expect(accept(outsider, idle.meetingId)).rejects.toThrow(/Forbidden/);
  for (const fn of ["accept_live_handover", "decline_live_handover"])
    await expect(rpc(null, fn, [m.meetingId])).rejects.toThrow();
  await expect(
    db.query("select * from private.live_handover_offers"),
  ).resolves.toBeTruthy();
});
it("E15 T9: the recipient's name is hidden from readers who do not operate the live", async () => {
  const { m } = await running();
  await offer(operator, m.meetingId, production);
  expect((await handoverOf(reader, m.meetingId)).toName).toBeNull();
  expect((await handoverOf(operator, m.meetingId)).toName).not.toBeNull();
  await expect(
    rpc(reader, "live_control_candidates", [m.meetingId]),
  ).rejects.toThrow();
});

it("E15 T10: a Responsable of another team who stops being confirmed loses the control", async () => {
  const { user, personId } = await teamResponsible(
    "Rita",
    "rita2@ejemplo.test",
  );
  const { m } = await running();
  await confirmPerson(m.meetingId, personId);
  await handOver(operator, m.meetingId, user);
  expect((await control(user, m.meetingId)).isMe).toBe(true);
  await db.exec(
    `update public.assignments set status='unavailable' where meeting_id='${m.meetingId}' and person_id='${personId}'`,
  );
  const c = await control(user, m.meetingId);
  expect(c.isMe).toBe(false);
  expect(c.hasController).toBe(false);
});
