import { beforeAll, afterAll, it, expect } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { emptyBlock, snapshotSchema } from "@/lib/editor/model";
import { liveSnapshot, type LiveSnapshot } from "@/lib/live/model";
import { migratedDb } from "./support/migrated-db";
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
async function meeting(publish = true, empty = false) {
  const meta = {
    title: "Reunión ficticia en vivo",
    date: "2029-10-01",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  let s = snapshotSchema.parse(
    await rpc(admin, "create_editor_meeting", [org, meta, null]),
  );
  if (publish)
    s = snapshotSchema.parse(
      await rpc(admin, "publish_editor_snapshot", [
        s.meetingId,
        s.version,
        meta,
        empty
          ? []
          : [
              {
                ...emptyBlock("Primera actividad"),
                durationSeconds: 600,
                notes: "Nota privada nunca pública",
              },
              { ...emptyBlock("Segunda actividad"), durationSeconds: 300 },
            ],
      ]),
    );
  return s;
}
async function snapshot(user: string, meetingId: string) {
  return liveSnapshot.parse(await rpc(user, "get_live_snapshot", [meetingId]));
}
async function transition(
  s: LiveSnapshot,
  command: string,
  user = operator,
  request = crypto.randomUUID(),
) {
  return liveSnapshot.parse(
    await rpc(user, "transition_live", [
      s.meetingId,
      s.version,
      request,
      command,
    ]),
  );
}
beforeAll(async () => {
  db = await migratedDb(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));
  await db.exec(
    `insert into public.organizations(id,name,slug) values('${other}','Otra org ficticia','live-other');insert into auth.users(id,email) values ${[admin, reader, operator, scoped, pending, outsider].map((user, i) => `('${user}','live-${i}@example.invalid')`).join(",")};update public.profiles set approved_at=now() where user_id<>'${pending}';insert into public.memberships(org_id,user_id,status) values ${[admin, reader, operator, scoped, pending].map((user) => `('${org}','${user}','${user === pending ? "pending" : "approved"}')`).join(",")},('${other}','${outsider}','approved');insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${admin}','administer',null),('${org}','${reader}','read_agenda',null),('${org}','${operator}','operate_live',null),('${org}','${scoped}','operate_live','10000000-0000-4000-8000-000000000201'),('${other}','${outsider}','administer',null);`,
  );
  // Slice 7 (S8): only the Responsable de Programa or Admin start and close
  // the live, so the operator of this suite is a Responsable de Programa.
  await db.exec(`select private.ensure_base_teams('${org}');
insert into public.area_roles(org_id,user_id,team_id,level) select '${org}','${operator}',id,'responsible' from public.teams where org_id='${org}' and area_key='program'`);
});
afterAll(async () => db.close());
it("solo publicados y operador global aprobado; snapshot sin datos privados", async () => {
  const m = await meeting();
  const s = await snapshot(reader, m.meetingId);
  expect(s.status).toBe("ready");
  expect(s.canOperate).toBe(false);
  expect(JSON.stringify(s)).not.toContain("Nota privada");
  for (const user of [null, pending, outsider, scoped])
    await expect(
      rpc(user, "get_live_snapshot", [m.meetingId]),
    ).rejects.toThrow();
  for (const user of [reader, pending, outsider, scoped])
    await expect(transition(s, "start", user)).rejects.toThrow(/Forbidden/);
  const draft = await meeting(false);
  await expect(snapshot(operator, draft.meetingId)).rejects.toThrow(
    /Published/,
  );
  const empty = await meeting(true, true);
  await expect(
    transition(await snapshot(operator, empty.meetingId), "start"),
  ).rejects.toThrow(/no activities/);
});
it("iniciar/avanzar/finalizar/cerrar: instantes reales y reintentos idempotentes", async () => {
  const m = await meeting();
  const initial = await snapshot(operator, m.meetingId);
  const request = crypto.randomUUID();
  let s = await transition(initial, "start", operator, request);
  expect(s.version).toBe(1);
  expect(s.activeBlockId).toBe(s.blocks[0].id);
  expect(s.blocks[0].actualStart).toBe(s.startedAt);
  const retry = await transition(initial, "start", operator, request);
  expect(retry.version).toBe(1);
  expect(retry.startedAt).toBe(s.startedAt);
  await expect(transition(initial, "next")).rejects.toThrow(/version conflict/);
  await expect(
    transition({ ...s, version: initial.version }, "next", operator, request),
  ).rejects.toThrow(/Request conflict/);
  s = await transition(s, "next");
  expect(s.blocks[0].actualEnd).toBe(s.blocks[1].actualStart);
  expect(s.blocks[0].status).toBe("finished");
  s = await transition(s, "finish_block");
  expect(s.activeBlockId).toBeNull();
  expect(s.status).toBe("running");
  expect(s.closedAt).toBeNull();
  await expect(transition(s, "next")).rejects.toThrow(/No pending/);
  s = await transition(s, "close");
  expect(s.status).toBe("finished");
  expect(s.closedAt).not.toBeNull();
  expect(s.activeBlockId).toBeNull();
  const row = await db.query<{ status: string; closed_at: Date }>(
    "select status,closed_at from public.meetings where id=$1",
    [m.meetingId],
  );
  expect(row.rows[0].status).toBe("finished");
  expect(new Date(row.rows[0].closed_at).toISOString()).toBe(
    new Date(s.closedAt!).toISOString(),
  );
  await expect(transition(s, "start")).rejects.toThrow();
  await expect(transition(s, "close")).rejects.toThrow(/not running/);
  const events = await db.query<{ n: number }>(
    "select count(*)::int n from private.meeting_live_events where meeting_id=$1",
    [m.meetingId],
  );
  expect(events.rows[0].n).toBe(4);
});
it("espera entre actividades y cierre anticipado no fabrican ejecuciones pendientes", async () => {
  const m = await meeting();
  let s = await transition(await snapshot(operator, m.meetingId), "start");
  s = await transition(s, "finish_block");
  expect(s.blocks[1].actualStart).toBeNull();
  s = await transition(s, "next");
  expect(s.blocks[1].status).toBe("running");
  const second = await meeting();
  let early = await transition(
    await snapshot(operator, second.meetingId),
    "start",
  );
  early = await transition(early, "close");
  expect(early.blocks[0].actualEnd).toBe(early.closedAt);
  expect(early.blocks[1].status).toBe("pending");
  expect(early.blocks[1].actualStart).toBeNull();
});
it("congela publicación/cancelación mientras permite guardar borrador sin alterar ejecución", async () => {
  let m = await meeting();
  const s = await transition(await snapshot(operator, m.meetingId), "start");
  m = snapshotSchema.parse(
    await rpc(admin, "get_editor_snapshot", [m.meetingId]),
  );
  const blocks = m.blocks.map((b) => ({ ...b, name: "Nombre en borrador" }));
  m = snapshotSchema.parse(
    await rpc(admin, "save_editor_snapshot", [
      m.meetingId,
      m.version,
      m.metadata,
      blocks,
    ]),
  );
  expect((await snapshot(operator, m.meetingId)).blocks[0].name).toBe(
    "Primera actividad",
  );
  await expect(
    rpc(admin, "publish_editor_snapshot", [
      m.meetingId,
      m.version,
      m.metadata,
      blocks,
    ]),
  ).rejects.toThrow(/frozen/);
  await expect(
    rpc(admin, "cancel_editor_meeting", [m.meetingId, m.version]),
  ).rejects.toThrow(/frozen/);
  expect((await snapshot(operator, m.meetingId)).revisionId).toBe(s.revisionId);
});
it("RLS y grants protegen tablas, incluso con un JWT válido de otra organización", async () => {
  const m = await meeting();
  await transition(await snapshot(operator, m.meetingId), "start");
  await db.exec(
    `set role authenticated;select set_config('request.jwt.claim.sub','${outsider}',false)`,
  );
  try {
    expect(
      (await db.query("select * from public.meeting_live_state")).rows,
    ).toEqual([]);
    await expect(
      db.exec(
        `update public.meeting_live_state set version=900 where meeting_id='${m.meetingId}'`,
      ),
    ).rejects.toThrow(/permission/);
    await expect(
      db.exec("select * from private.block_executions"),
    ).rejects.toThrow(/permission/);
  } finally {
    await db.exec("reset role");
  }
  await expect(
    rpc(operator, "transition_live", [
      m.meetingId,
      null,
      crypto.randomUUID(),
      "next",
    ]),
  ).rejects.toThrow(/Invalid/);
  await expect(
    rpc(operator, "transition_live", [m.meetingId, 1, null, "next"]),
  ).rejects.toThrow(/Invalid/);
});

it("captura participantes del publicado y responsables sin duplicar roles ni perder reemplazados", async () => {
  const meta = {
    title: "Participantes ficticios",
    date: "2029-10-25",
    startLocalTime: "10:00",
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId: null,
  };
  const person = "10000000-0000-4000-8000-000000000101",
    replacement = "10000000-0000-4000-8000-000000000102",
    hidden = "10000000-0000-4000-8000-000000000103",
    team = "10000000-0000-4000-8000-000000000201",
    role = "10000000-0000-4000-8000-000000000301";
  await db.exec(
    `insert into public.people(id,org_id,first_name,last_name) values('${hidden}','${org}','Persona borrador','Ficticia');update public.profiles set org_id='${org}',person_id='${person}' where user_id='${scoped}';insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${team}','${replacement}') on conflict do nothing;insert into public.permission_grants(org_id,subject_user_id,team_id,permission) values('${org}','${scoped}','${team}','assign'),('${org}','${scoped}','${team}','confirm') on conflict do nothing;`,
  );
  let m = snapshotSchema.parse(
    await rpc(admin, "create_editor_meeting", [org, meta, null]),
  );
  const block = {
    ...emptyBlock("Ficticia"),
    teamId: team,
    durationSeconds: 600,
    responsibles: [
      { assignmentId: null, personId: person, teamId: team, roleId: role },
    ],
  };
  m = snapshotSchema.parse(
    await rpc(admin, "publish_editor_snapshot", [
      m.meetingId,
      m.version,
      meta,
      [block, { ...block, clientKey: crypto.randomUUID() }],
    ]),
  );
  await rpc(admin, "configure_meeting_position", [
    m.meetingId,
    m.version,
    team,
    role,
    "required",
    1,
  ]);
  const positions = await db.query<{ id: string }>(
    "select id from public.meeting_required_positions where meeting_id=$1",
    [m.meetingId],
  );
  await rpc(admin, "staff_meeting_position", [
    positions.rows[0].id,
    m.version + 1,
    person,
    null,
    null,
    null,
  ]);
  m = snapshotSchema.parse(
    await rpc(admin, "get_editor_snapshot", [m.meetingId]),
  );
  await rpc(admin, "save_editor_snapshot", [
    m.meetingId,
    m.version,
    meta,
    [
      {
        ...block,
        responsibles: [
          { assignmentId: null, personId: hidden, teamId: team, roleId: role },
        ],
      },
    ],
  ]);
  let live = await transition(await snapshot(operator, m.meetingId), "start");
  const before = await db.query<{
    person_id: string | null;
    user_id: string | null;
  }>(
    "select person_id,user_id from private.live_participants where meeting_id=$1",
    [m.meetingId],
  );
  expect(before.rows).toHaveLength(2);
  expect(before.rows.filter((p) => p.person_id === person)).toHaveLength(1);
  expect(before.rows.some((p) => p.person_id === hidden)).toBe(false);
  expect(before.rows.filter((p) => p.user_id === scoped)).toHaveLength(1);
  expect(before.rows.filter((p) => p.user_id === operator)).toHaveLength(1);
  const staffing = await db.query<{
    version: number;
    id: string;
    status: string;
  }>(
    "select m.version,a.id,a.status from public.meetings m join public.assignments a on a.meeting_id=m.id where m.id=$1 and a.position_id=$2 and a.replaced_by_id is null",
    [m.meetingId, positions.rows[0].id],
  );
  await rpc(admin, "staff_meeting_position", [
    positions.rows[0].id,
    staffing.rows[0].version,
    replacement,
    staffing.rows[0].id,
    staffing.rows[0].status,
    null,
  ]);
  live = await transition(live, "next");
  await transition(live, "close");
  const final = await db.query<{
    person_id: string | null;
    user_id: string | null;
  }>(
    "select person_id,user_id from private.live_participants where meeting_id=$1",
    [m.meetingId],
  );
  expect(final.rows.filter((p) => p.person_id === person)).toHaveLength(1);
  expect(final.rows.filter((p) => p.person_id === replacement)).toHaveLength(1);
  expect(final.rows.filter((p) => p.user_id === operator)).toHaveLength(1);
  expect(final.rows.some((p) => p.person_id === hidden)).toBe(false);
});

it("Realtime puede descubrir la columna filtro sin obtener filas ni otras columnas", async () => {
  const metadata = await db.query<{ visible: boolean }>(
    "select has_column_privilege('supabase_realtime_admin','public.meeting_live_state','meeting_id','SELECT') visible",
  );
  expect(metadata.rows[0].visible).toBe(true);
  await db.exec("set role supabase_realtime_admin");
  try {
    expect(
      (
        await db.query(
          "select column_name from information_schema.columns where table_schema='public' and table_name='meeting_live_state'",
        )
      ).rows,
    ).toEqual([{ column_name: "meeting_id" }]);
    expect(
      (await db.query("select meeting_id from public.meeting_live_state")).rows,
    ).toEqual([]);
    await expect(
      db.query("select org_id from public.meeting_live_state"),
    ).rejects.toThrow(/permission/);
  } finally {
    await db.exec("reset role");
  }
});

it("feedback: cierre efectivo +10 min, avisos idempotentes y comentarios solo admin", async () => {
  const m = await meeting();
  const s = await transition(await snapshot(operator, m.meetingId), "start");
  // The operator is captured automatically, without relying on any browser.
  await db.exec("select private.dispatch_due_feedback()");
  expect(await rpc(operator, "my_feedback_requests", [org])).toEqual([]);
  await transition(s, "close");
  await db.exec("select private.dispatch_due_feedback()");
  expect(await rpc(operator, "my_feedback_requests", [org])).toEqual([]);
  // SQL test time travel only, never exposed as a dispatcher argument/API.
  await db.query(
    "update public.meeting_live_state set closed_at=clock_timestamp()-interval '9 minutes 59 seconds' where meeting_id=$1",
    [m.meetingId],
  );
  await db.exec("select private.dispatch_due_feedback()");
  expect(await rpc(operator, "my_feedback_requests", [org])).toEqual([]);
  await db.query(
    "update public.meeting_live_state set closed_at=clock_timestamp()-interval '10 minutes 1 second' where meeting_id=$1",
    [m.meetingId],
  );
  await db.exec(
    "select private.dispatch_due_feedback();select private.dispatch_due_feedback()",
  );
  const requests = (await rpc(operator, "my_feedback_requests", [org])) as {
    id: string;
    meetingId: string;
    submittedAt: string | null;
  }[];
  const request = requests.find((r) => r.meetingId === m.meetingId)!;
  expect(request).toBeDefined();
  // D2: la propia respuesta vuelve (category/comment, null mientras no hay).
  expect(Object.keys(request).sort()).toEqual([
    "category",
    "comment",
    "dueAt",
    "id",
    "meetingId",
    "submittedAt",
    "title",
  ]);
  const notices = await db.query<{ n: number }>(
    "select count(*)::int n from public.personal_notifications where feedback_request_id=$1",
    [request.id],
  );
  expect(notices.rows[0].n).toBe(1);
  await expect(
    rpc(reader, "submit_meeting_feedback", [
      request.id,
      "problem",
      "Secreto ficticio",
    ]),
  ).rejects.toThrow(/Forbidden/);
  for (const user of [pending, outsider, scoped, reader, operator])
    await expect(
      rpc(user, "admin_meeting_feedback", [org, m.meetingId]),
    ).rejects.toThrow(/Forbidden/);
  await expect(rpc(null, "my_feedback_requests", [org])).rejects.toThrow(
    /permission denied/,
  );
  await expect(
    rpc(operator, "submit_meeting_feedback", [request.id, "other", null]),
  ).rejects.toThrow(/Invalid/);
  await expect(
    rpc(operator, "submit_meeting_feedback", [
      request.id,
      "problem",
      "x".repeat(501),
    ]),
  ).rejects.toThrow(/Invalid/);
  await rpc(operator, "submit_meeting_feedback", [
    request.id,
    "problem",
    "Secreto ficticio",
  ]);
  await rpc(operator, "submit_meeting_feedback", [
    request.id,
    "problem",
    "Secreto ficticio",
  ]);
  await expect(
    rpc(operator, "submit_meeting_feedback", [request.id, "all_good", null]),
  ).rejects.toThrow(/Already submitted/);
  const own = JSON.stringify(
    await rpc(operator, "my_feedback_requests", [org]),
  );
  // D2: la autora ve su propia respuesta, solo lectura.
  expect(own).toMatch(/Secreto ficticio/);
  expect(own).toMatch(/problem/);
  expect(
    (
      (await rpc(operator, "my_feedback_requests", [org])) as typeof requests
    ).find((r) => r.id === request.id)?.submittedAt,
  ).not.toBeNull();
  expect(
    JSON.stringify(
      await rpc(admin, "admin_meeting_feedback", [org, m.meetingId]),
    ),
  ).toContain("Secreto ficticio");
  for (const user of [operator, reader, pending, outsider]) {
    await db.exec(
      `set role authenticated;select set_config('request.jwt.claim.sub','${user}',false)`,
    );
    try {
      await expect(
        db.exec("select * from private.meeting_feedback"),
      ).rejects.toThrow(/permission denied/);
      const n = await db.query<{ user_id: string }>(
        "select * from public.personal_notifications",
      );
      expect(n.rows.every((r) => r.user_id === user)).toBe(true);
      if (user !== operator) expect(n.rows).toHaveLength(0);
      await expect(
        db.exec("select private.dispatch_due_feedback()"),
      ).rejects.toThrow(/permission denied/);
    } finally {
      await db.exec("reset role");
    }
  }
  await db.query(
    "update public.memberships set status='suspended' where org_id=$1 and user_id=$2",
    [org, operator],
  );
  expect(await rpc(operator, "my_feedback_requests", [org])).toEqual([]);
  await expect(
    rpc(operator, "submit_meeting_feedback", [
      request.id,
      "problem",
      "Secreto ficticio",
    ]),
  ).rejects.toThrow(/Forbidden/);
  await db.query(
    "update public.memberships set status='approved' where org_id=$1 and user_id=$2",
    [org, operator],
  );
});

it("solicitudes sin cuenta se vinculan solo por identidad aprobada y no se transfieren", async () => {
  const m = await meeting();
  const s = await transition(await snapshot(operator, m.meetingId), "start");
  const person = crypto.randomUUID();
  await db.query(
    "insert into public.people(id,org_id,first_name,last_name) values($1,$2,'Feedback','Ficticio')",
    [person, org],
  );
  await db.query("select private.capture_live_participant($1,$2)", [
    m.meetingId,
    person,
  ]);
  await transition(s, "close");
  await db.query(
    "update public.meeting_live_state set closed_at=clock_timestamp()-interval '11 minutes' where meeting_id=$1",
    [m.meetingId],
  );
  await db.exec("select private.dispatch_due_feedback()");
  const original = await db.query<{ id: string; user_id: string | null }>(
    "select id,user_id from private.feedback_requests where meeting_id=$1 and person_id=$2",
    [m.meetingId, person],
  );
  expect(original.rows).toHaveLength(1);
  expect(original.rows[0].user_id).toBeNull();
  // Admin-owned identity link exists, but pending membership cannot receive it.
  await db.query(
    "update public.profiles set person_id=$1,org_id=$2 where user_id=$3",
    [person, org, pending],
  );
  await db.exec("select private.dispatch_due_feedback()");
  expect(await rpc(pending, "my_feedback_requests", [org])).toEqual([]);
  await db.query(
    "update public.profiles set approved_at=clock_timestamp() where user_id=$1",
    [pending],
  );
  await db.query(
    "update public.memberships set status='approved' where user_id=$1 and org_id=$2",
    [pending, org],
  );
  await db.exec(
    "select private.dispatch_due_feedback();select private.dispatch_due_feedback()",
  );
  const own = (await rpc(pending, "my_feedback_requests", [org])) as {
    id: string;
  }[];
  expect(own.map((r) => r.id)).toContain(original.rows[0].id);
  await db.query(
    "update public.profiles set person_id=null,org_id=null where user_id=$1",
    [pending],
  );
  await db.query(
    "update public.profiles set person_id=$1,org_id=$2 where user_id=$3",
    [person, org, reader],
  );
  await db.exec("select private.dispatch_due_feedback()");
  expect(
    (
      (await rpc(reader, "my_feedback_requests", [org])) as { id: string }[]
    ).map((r) => r.id),
  ).not.toContain(original.rows[0].id);
  expect(
    (
      (await rpc(pending, "my_feedback_requests", [org])) as { id: string }[]
    ).map((r) => r.id),
  ).toContain(original.rows[0].id);
  await db.exec(
    "begin;grant select on private.meeting_feedback to authenticated",
  );
  try {
    for (const user of [reader, operator, pending, outsider, scoped]) {
      await db.exec(
        `set role authenticated;select set_config('request.jwt.claim.sub','${user}',false)`,
      );
      expect(
        (await db.query("select * from private.meeting_feedback")).rows,
      ).toEqual([]);
      await db.exec("reset role");
    }
    await db.exec(
      `set role authenticated;select set_config('request.jwt.claim.sub','${admin}',false)`,
    );
    expect(
      (await db.query("select * from private.meeting_feedback")).rows.length,
    ).toBeGreaterThan(0);
  } finally {
    await db.exec("reset role;rollback");
  }
});

it("outbox privado: exclusión por lease, reintento estable y límite de idempotencia", async () => {
  await db.exec("update private.feedback_email_outbox set status='cancelled'");
  await db.query(
    "update auth.users set email_confirmed_at=clock_timestamp() where id=$1",
    [operator],
  );
  async function prepare() {
    const m = await meeting();
    const live = await transition(
      await snapshot(operator, m.meetingId),
      "start",
    );
    await transition(live, "close");
    await db.query(
      "update public.meeting_live_state set closed_at=clock_timestamp()-interval '11 minutes' where meeting_id=$1",
      [m.meetingId],
    );
    await db.exec("select private.dispatch_due_feedback()");
    const request = await db.query<{ id: string }>(
      "select id from private.feedback_requests where meeting_id=$1 and user_id=$2",
      [m.meetingId, operator],
    );
    return request.rows[0].id;
  }
  async function machine(name: string, args: unknown[]) {
    await db.exec("set role service_role");
    try {
      return (
        await db.query<{ data: unknown }>(
          `select public.${name}(${args.map((_, i) => "$" + (i + 1)).join(",")}) data`,
          args,
        )
      ).rows[0].data;
    } finally {
      await db.exec("reset role");
    }
  }
  type Mail = {
    requestId: string;
    leaseToken: string;
    recipient: string;
    sender: string;
    origin: string;
  };
  const claim = async (
    sender = "crono@example.invalid",
    origin = "https://crono.example.invalid",
  ) => (await machine("claim_feedback_emails", [sender, origin, 5])) as Mail[];
  const request = await prepare();
  for (const user of [null, admin, operator, reader]) {
    await expect(
      rpc(user, "claim_feedback_emails", [
        "crono@example.invalid",
        "https://crono.example.invalid",
        5,
      ]),
    ).rejects.toThrow(/permission denied/);
    await expect(
      rpc(user, "finish_feedback_email", [
        request,
        crypto.randomUUID(),
        "accepted",
        "ficticio",
      ]),
    ).rejects.toThrow(/permission denied/);
  }
  const batch = await claim();
  expect(batch).toHaveLength(1);
  const first = batch[0];
  expect(first.requestId).toBe(request);
  expect(Object.keys(first).sort()).toEqual([
    "leaseToken",
    "origin",
    "recipient",
    "requestId",
    "sender",
  ]);
  expect(await claim()).toEqual([]);
  await expect(
    machine("finish_feedback_email", [
      request,
      first.leaseToken,
      "accepted",
      null,
    ]),
  ).rejects.toThrow(/message ID required/);
  await machine("finish_feedback_email", [
    request,
    first.leaseToken,
    "uncertain",
    null,
  ]);
  expect(await claim()).toEqual([]);
  await db.query(
    "update private.feedback_email_outbox set next_attempt_at=clock_timestamp()-interval '1 second' where request_id=$1",
    [request],
  );
  const second = (
    await claim("rotado@example.invalid", "https://other.example.invalid")
  )[0];
  expect(second.sender).toBe(first.sender);
  expect(second.origin).toBe(first.origin);
  expect(second.recipient).toBe(first.recipient);
  expect(second.leaseToken).not.toBe(first.leaseToken);
  await expect(
    machine("finish_feedback_email", [
      request,
      first.leaseToken,
      "accepted",
      "ficticio",
    ]),
  ).rejects.toThrow(/Stale mail lease/);
  await machine("finish_feedback_email", [
    request,
    second.leaseToken,
    "duplicate",
    null,
  ]);
  await machine("finish_feedback_email", [
    request,
    second.leaseToken,
    "duplicate",
    null,
  ]);
  expect(await claim()).toEqual([]);
  const audit = await db.query<{ outcome: string }>(
    "select outcome from private.feedback_email_attempts where request_id=$1 order by attempt",
    [request],
  );
  expect(audit.rows.map((r) => r.outcome)).toEqual(["uncertain", "duplicate"]);
  const expired = await prepare();
  const leased = (await claim())[0];
  expect(leased.requestId).toBe(expired);
  await db.query(
    "update private.feedback_email_outbox set first_attempt_at=clock_timestamp()-interval '11 minutes',lease_until=clock_timestamp()-interval '1 second' where request_id=$1",
    [expired],
  );
  expect(await claim()).toEqual([]);
  expect(
    (
      await db.query<{ status: string; last_error: string }>(
        "select status,last_error from private.feedback_email_outbox where request_id=$1",
        [expired],
      )
    ).rows[0],
  ).toEqual({ status: "review", last_error: "expired_window" });
  const blocked = await prepare();
  await db.query("update auth.users set email_confirmed_at=null where id=$1", [
    operator,
  ]);
  expect(await claim()).toEqual([]);
  await db.query(
    "update auth.users set email_confirmed_at=clock_timestamp() where id=$1",
    [operator],
  );
  await db.query(
    "update public.memberships set status='suspended' where user_id=$1 and org_id=$2",
    [operator, org],
  );
  expect(await claim()).toEqual([]);
  await db.query(
    "update public.memberships set status='approved' where user_id=$1 and org_id=$2",
    [operator, org],
  );
  await rpc(operator, "submit_meeting_feedback", [blocked, "all_good", null]);
  expect(await claim()).toEqual([]);
  expect(
    (
      await db.query<{ status: string }>(
        "select status from private.feedback_email_outbox where request_id=$1",
        [blocked],
      )
    ).rows[0].status,
  ).toBe("cancelled");
  const changed = await prepare();
  const held = (await claim())[0];
  expect(held.requestId).toBe(changed);
  await machine("finish_feedback_email", [
    changed,
    held.leaseToken,
    "configuration_changed",
    null,
  ]);
  expect(
    (
      await db.query<{ status: string; last_error: string }>(
        "select status,last_error from private.feedback_email_outbox where request_id=$1",
        [changed],
      )
    ).rows[0],
  ).toEqual({ status: "review", last_error: "configuration_changed" });
});

it("scheduler de correo no hace HTTP sin Vault válido y solo usa payload vacío", async () => {
  expect(
    (
      await db.query<{ result: unknown }>(
        "select private.kick_feedback_email_worker() result",
      )
    ).rows[0].result,
  ).toBeNull();
  await db.exec(
    `create schema vault;create schema net;create table vault.decrypted_secrets(name text primary key,decrypted_secret text);create table private.fake_feedback_http(id bigserial primary key,url text,headers jsonb,body jsonb);create function net.http_post(url text,body jsonb default '{}',params jsonb default '{}',headers jsonb default '{}',timeout_milliseconds integer default 2000) returns bigint language plpgsql as $$declare result bigint;begin insert into private.fake_feedback_http(url,headers,body) values(url,headers,body) returning id into result;return result;end$$;`,
  );
  expect(
    (
      await db.query<{ result: unknown }>(
        "select private.kick_feedback_email_worker() result",
      )
    ).rows[0].result,
  ).toBeNull();
  await db.exec(
    "insert into vault.decrypted_secrets values('crono_unidos_feedback_worker_url','http://crono.example.invalid/api/internal/feedback-email'),('crono_unidos_feedback_worker_secret','fictitious-machine-secret-only-1234567890')",
  );
  await expect(
    db.exec("select private.kick_feedback_email_worker()"),
  ).rejects.toThrow(/Invalid feedback worker configuration/);
  await db.exec(
    "update vault.decrypted_secrets set decrypted_secret='https://crono.example.invalid/api/internal/feedback-email' where name='crono_unidos_feedback_worker_url'",
  );
  const m = await meeting();
  const started = await transition(
    await snapshot(operator, m.meetingId),
    "start",
  );
  await transition(started, "close");
  await db.query(
    "update public.meeting_live_state set closed_at=clock_timestamp()-interval '11 minutes' where meeting_id=$1",
    [m.meetingId],
  );
  await db.exec(
    "select private.dispatch_due_feedback();select private.kick_feedback_email_worker()",
  );
  const requests = await db.query<{
    url: string;
    headers: Record<string, string>;
    body: unknown;
  }>("select url,headers,body from private.fake_feedback_http");
  expect(requests.rows).toHaveLength(1);
  expect(requests.rows[0]).toEqual({
    url: "https://crono.example.invalid/api/internal/feedback-email",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer fictitious-machine-secret-only-1234567890",
    },
    body: {},
  });
  await db.exec(
    `set role authenticated;select set_config('request.jwt.claim.sub','${operator}',false)`,
  );
  try {
    await expect(
      db.exec("select private.kick_feedback_email_worker()"),
    ).rejects.toThrow(/permission denied/);
  } finally {
    await db.exec("reset role");
  }
});
it("emite un broadcast privado por transición con el estado en el payload", async () => {
  await db.exec(
    `create schema if not exists realtime;create table if not exists realtime.sent(payload jsonb,event text,topic text,is_private boolean);create or replace function realtime.send(payload jsonb,event text,topic text,private boolean default true) returns void language sql as $$insert into realtime.sent values(payload,event,topic,private)$$;delete from realtime.sent;`,
  );
  const m = await meeting();
  let s = await snapshot(operator, m.meetingId);
  s = await transition(s, "start");
  s = await transition(s, "next");
  const sent = (
    await db.query<{
      payload: Record<string, unknown>;
      event: string;
      topic: string;
      is_private: boolean;
    }>(
      "select * from realtime.sent where event='live_state' and topic=$1 order by (payload->>'version')::int",
      [`meeting-live:${m.meetingId}`],
    )
  ).rows;
  expect(sent.map((r) => r.payload.version)).toEqual([1, 2]);
  expect(sent.every((r) => r.event === "live_state" && r.is_private)).toBe(
    true,
  );
  expect(sent[1].payload).toMatchObject({
    version: 2,
    status: "running",
    activeBlockId: s.activeBlockId,
  });
  expect(Date.parse(String(sent[1].payload.startedAt))).toBe(
    Date.parse(s.startedAt!),
  );
  expect(typeof sent[1].payload.serverNow).toBe("string");
  // An idempotent retry changes nothing, so it announces nothing.
  const before = sent.length;
  await expect(transition({ ...s, version: 1 }, "next")).rejects.toThrow(
    /version conflict/,
  );
  const after = (
    await db.query(
      "select 1 from realtime.sent where event='live_state' and topic=$1",
      [`meeting-live:${m.meetingId}`],
    )
  ).rows.length;
  expect(after).toBe(before);
});
it("un mensaje de escenario antes de iniciar avisa por el canal privado, sin llevar el texto", async () => {
  await db.exec(
    `create schema if not exists realtime;create table if not exists realtime.sent(payload jsonb,event text,topic text,is_private boolean);create or replace function realtime.send(payload jsonb,event text,topic text,private boolean default true) returns void language sql as $$insert into realtime.sent values(payload,event,topic,private)$$;delete from realtime.sent;`,
  );
  const m = await meeting();
  const sent = async () => {
    const rows = (
      await db.query<{
        payload: unknown;
        event: string;
        topic: string;
        is_private: boolean;
      }>("select * from realtime.sent where topic=$1", [
        `meeting-live:${m.meetingId}`,
      ])
    ).rows;
    await db.exec("delete from realtime.sent");
    return rows;
  };
  const send = (target: string, body: string) =>
    rpc(operator, "send_live_message", [m.meetingId, target, null, body]);
  await sent();
  await send("stage", "Estirar 2 min");
  expect(await sent()).toEqual([
    {
      payload: { message: true },
      event: "live_control",
      topic: `meeting-live:${m.meetingId}`,
      is_private: true,
    },
  ]);
  // Replacing it takes the old one off and puts the new one.
  await send("stage", "Ir cerrando");
  expect((await sent()).map((r) => r.event)).toEqual([
    "live_control",
    "live_control",
  ]);
  await rpc(operator, "clear_live_message", [m.meetingId]);
  expect(await sent()).toHaveLength(1);
  // Nothing shown: clearing again changes nothing.
  await rpc(operator, "clear_live_message", [m.meetingId]);
  expect(await sent()).toHaveLength(0);
  // A message for the teams is a notice, not something on this screen.
  await send("all", "Subir al escenario");
  expect(await sent()).toHaveLength(0);
  // Once it runs, the live state already announces it: no second one.
  await transition(await snapshot(operator, m.meetingId), "start");
  await sent();
  await send("stage", "Cortar ya");
  expect((await sent()).map((r) => r.event)).toEqual(["live_state"]);
});
it("un fallo del aviso nunca impide enviar el mensaje antes de iniciar", async () => {
  await db.exec(
    `create schema if not exists realtime;create or replace function realtime.send(payload jsonb,event text,topic text,private boolean default true) returns void language plpgsql as $$begin raise exception 'realtime down';end$$;`,
  );
  const m = await meeting();
  await rpc(operator, "send_live_message", [
    m.meetingId,
    "stage",
    null,
    "Estirar 2 min",
  ]);
  expect((await snapshot(operator, m.meetingId)).stageMessage?.body).toBe(
    "Estirar 2 min",
  );
});
it("un fallo de realtime.send nunca aborta la transición", async () => {
  await db.exec(
    `create or replace function realtime.send(payload jsonb,event text,topic text,private boolean default true) returns void language plpgsql as $$begin raise exception 'realtime down';end$$;`,
  );
  const m = await meeting();
  const s = await transition(await snapshot(operator, m.meetingId), "start");
  expect(s.status).toBe("running");
});
it("el topic solo es legible para quienes pueden leer el snapshot", async () => {
  const m = await meeting();
  const can = async (user: string | null, topic: string) => {
    await db.exec(
      `set role ${user ? "authenticated" : "anon"};select set_config('request.jwt.claim.sub','${user ?? ""}',false)`,
    );
    try {
      return (
        await db.query<{ r: boolean }>(
          "select private.live_topic_readable($1) r",
          [topic],
        )
      ).rows[0].r;
    } finally {
      await db.exec("reset role");
    }
  };
  const topic = `meeting-live:${m.meetingId}`;
  expect(await can(reader, topic)).toBe(true);
  expect(await can(operator, topic)).toBe(true);
  for (const user of [pending, outsider, scoped])
    expect(await can(user, topic)).toBe(false);
  expect(await can(reader, "meeting-live:not-a-uuid")).toBe(false);
  expect(await can(reader, `x:${m.meetingId}`)).toBe(false);
  expect(
    await can(
      reader,
      `meeting-live:${"0".repeat(8)}-0000-0000-0000-${"0".repeat(12)}`,
    ),
  ).toBe(false);
});
it("iniciar el vivo no invalida un editor abierto: el borrador se puede seguir guardando", async () => {
  const published = await meeting();
  const open = snapshotSchema.parse(
    await rpc(admin, "get_editor_snapshot", [published.meetingId]),
  );
  await transition(await snapshot(operator, published.meetingId), "start");
  const after = snapshotSchema.parse(
    await rpc(admin, "get_editor_snapshot", [published.meetingId]),
  );
  expect(after.version).toBe(open.version);
  const saved = snapshotSchema.parse(
    await rpc(admin, "save_editor_snapshot", [
      open.meetingId,
      open.version,
      open.metadata,
      open.blocks.map((b) => ({ ...b, name: "Editado durante el vivo" })),
    ]),
  );
  expect(saved.blocks[0].name).toBe("Editado durante el vivo");
});
async function control(user: string | null, meetingId: string) {
  return rpc(user, "get_live_control", [meetingId]) as Promise<{
    hasController: boolean;
    isMe: boolean;
    controllerName: string | null;
  }>;
}
it("quien inicia el vivo queda como único controlador y otro operador no puede avanzar", async () => {
  const m = await meeting();
  let s = await transition(await snapshot(operator, m.meetingId), "start");
  expect(await control(operator, m.meetingId)).toMatchObject({
    hasController: true,
    isMe: true,
  });
  expect(await control(admin, m.meetingId)).toMatchObject({
    hasController: true,
    isMe: false,
  });
  await expect(transition(s, "next", admin)).rejects.toThrow(
    /Another operator has control/,
  );
  s = await transition(s, "next");
  expect(s.version).toBe(2);
});
it("tomar el control traspasa, registra el cambio y deja al anterior sin poder operar", async () => {
  const m = await meeting();
  const s = await transition(await snapshot(operator, m.meetingId), "start");
  await rpc(admin, "take_live_control", [m.meetingId]);
  expect(await control(admin, m.meetingId)).toMatchObject({ isMe: true });
  await expect(transition(s, "next", operator)).rejects.toThrow(
    /Another operator has control/,
  );
  const next = await transition(s, "next", admin);
  expect(next.version).toBe(2);
  const log = await db.query<{
    action: string;
    user_id: string | null;
    previous_user_id: string | null;
  }>(
    "select action,user_id,previous_user_id from private.live_control_events where meeting_id=$1 order by id",
    [m.meetingId],
  );
  expect(log.rows).toEqual([
    { action: "start", user_id: operator, previous_user_id: null },
    { action: "take", user_id: admin, previous_user_id: operator },
  ]);
});
it("el control informa quién lo tiene y deja de nombrar a nadie al cederlo", async () => {
  const m = await meeting();
  await transition(await snapshot(operator, m.meetingId), "start");
  const name = await db.query<{ display_name: string }>(
    "select display_name from public.profiles where user_id=$1",
    [operator],
  );
  const held = await control(admin, m.meetingId);
  expect(held.controllerName).toBe(name.rows[0].display_name);
  await rpc(operator, "release_live_control", [m.meetingId]);
  expect((await control(admin, m.meetingId)).controllerName).toBeNull();
});
it("ceder el control lo deja libre: cualquier operador puede tomarlo, no el que no lo tiene", async () => {
  const m = await meeting();
  await transition(await snapshot(operator, m.meetingId), "start");
  await expect(
    rpc(admin, "release_live_control", [m.meetingId]),
  ).rejects.toThrow(/Not the controller/);
  await rpc(operator, "release_live_control", [m.meetingId]);
  expect(await control(operator, m.meetingId)).toMatchObject({
    hasController: false,
  });
  const s = await snapshot(admin, m.meetingId);
  expect((await transition(s, "next", admin)).version).toBe(2);
});
it("solo operadores toman control, solo mientras corre, y anon no ve nada", async () => {
  const m = await meeting();
  await expect(
    rpc(operator, "take_live_control", [m.meetingId]),
  ).rejects.toThrow(/not running/);
  await transition(await snapshot(operator, m.meetingId), "start");
  for (const user of [reader, pending, outsider, scoped])
    await expect(
      rpc(user, "take_live_control", [m.meetingId]),
    ).rejects.toThrow();
  await expect(rpc(null, "get_live_control", [m.meetingId])).rejects.toThrow();
  for (const table of ["private.live_control", "private.live_control_events"]) {
    await db.exec(`set role authenticated`);
    try {
      await expect(db.query(`select * from ${table}`)).rejects.toThrow();
    } finally {
      await db.exec("reset role");
    }
  }
});
