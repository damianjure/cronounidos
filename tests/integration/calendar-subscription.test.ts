import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "./support/e20-db";

// Plan 5.3 🔒 · Calendario con suscripción (DECISIONS 25/11/2026):
// «Mi calendario» por token privado y «Calendario de la iglesia» (solo
// publicadas, sin borradores, ensayos ni nombres). El token es una credencial:
// se guarda como hash, se puede revocar y la regeneración tumba el enlace viejo.
// Todo con datos ficticios sobre PGlite; nunca se aplica al Supabase real.
const id = (n: number) =>
  `c1e00000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100);
const otherOrg = id(101);
const media = id(200);
const program = id(201);
const role = id(210);
const ana = id(400);
const beto = id(401);

const admin = 1;
const coordinator = 2; // Responsable de Programa: «Coordinador de reunión»
const programMember = 3; // Integrante de Coordinación: colabora, no es Coordinador
const anaUser = 4;
const noPerson = 5; // cuenta aprobada sin persona vinculada
const otherUser = 6;

const meeting = id(300); // publicada principal, con asignaciones de Ana
const draft = id(301); // borrador, con una asignación de Ana
const rehearsal = id(302); // ensayo publicado del equipo Media
const child = id(303); // reunión hija en paralelo, publicada
const foreign = id(304); // publicada de otra iglesia
const past = id(305); // publicada pero ya pasada
const empty = id(306); // publicada principal sin asignaciones

const hash = (token: string) =>
  createHash("sha256").update(token, "utf8").digest("hex");

function published(
  meetingNumber: number,
  offset: number,
  options: { owner?: string; parent?: number } = {},
) {
  return `insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id,parent_meeting_id) values('${id(meetingNumber)}','${org}','Reunión ${meetingNumber}',current_date+${offset},'10:00',${options.owner ? `'${options.owner}'` : "null"},${options.parent ? `'${id(options.parent)}'` : "null"});
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${id(meetingNumber + 10)}','${org}','${id(meetingNumber)}',1,'${id(admin)}',date_trunc('day',now())+interval '${offset} days 13 hours','Reunión ${meetingNumber}',current_date+${offset},'10:00');
insert into public.meeting_blocks(org_id,revision_id,sort_order,name,duration_seconds) values('${org}','${id(meetingNumber + 10)}',0,'Bloque',3600);
update public.meeting_revisions set published_at=now() where id='${id(meetingNumber + 10)}';
update public.meetings set published_revision_id='${id(meetingNumber + 10)}',status='published' where id='${id(meetingNumber)}';`;
}
const position = (meetingNumber: number, positionNumber = meetingNumber + 30) =>
  `insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(positionNumber)}','${org}','${id(meetingNumber)}','${media}','${role}','required',${positionNumber - (meetingNumber + 30) + 1});`;
const assignment = (
  assignmentNumber: number,
  meetingNumber: number,
  person: string,
  status: string,
) =>
  `${position(meetingNumber, assignmentNumber + 30)}insert into public.assignments(id,org_id,meeting_id,position_id,person_id,status) values('${id(assignmentNumber)}','${org}','${id(meetingNumber)}','${id(assignmentNumber + 30)}','${person}','${status}');`;

let db: PGlite;

async function boot() {
  const database = await createDb();
  // La ruta del feed corre en el servidor con la clave de servicio: la función
  // no se otorga a anon ni a authenticated.
  await database.exec("create role service_role nologin");
  for (const file of readdirSync("supabase/migrations").sort())
    await database.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
  await database.exec(`
insert into public.organizations(id,name,slug) values ('${org}','Iglesia Ficticia','cs-a'),('${otherOrg}','Otra','cs-b');
insert into auth.users(id) values ${[admin, coordinator, programMember, anaUser, noPerson, otherUser].map((n) => `('${id(n)}')`).join(",")};
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values
  ${[admin, coordinator, programMember, anaUser, noPerson].map((n) => `('${org}','${id(n)}','approved')`).join(",")},
  ('${otherOrg}','${id(otherUser)}','approved');
insert into public.teams(id,org_id,name,area_key) values ('${media}','${org}','Media',null),('${program}','${org}','Programa','program');
insert into public.roles(id,org_id,team_id,name) values ('${role}','${org}','${media}','Cámaras');
insert into public.people(id,org_id,first_name,last_name) values ('${ana}','${org}','Ana','Ficticia'),('${beto}','${org}','Beto','Ficticio');
update public.profiles set person_id='${ana}',org_id='${org}' where user_id='${id(anaUser)}';
insert into public.area_roles(org_id,team_id,user_id,level) values
  ('${org}','${program}','${id(coordinator)}','responsible'),
  ('${org}','${program}','${id(programMember)}','collaborator');
insert into public.permission_grants(org_id,subject_user_id,permission) values
  ('${org}','${id(admin)}','administer'),('${otherOrg}','${id(otherUser)}','administer'),
  ('${org}','${id(anaUser)}','read_agenda');
${published(300, 5)}
insert into public.meetings(id,org_id,title,date,start_local_time) values('${draft}','${org}','Borrador ficticio',current_date+6,'10:00');
${position(300)}
${published(302, 7, { owner: media })}
${published(303, 8, { parent: 300 })}
${published(305, -10)}
${published(306, 11)}
${assignment(500, 300, ana, "pending")}
${assignment(501, 300, ana, "confirmed")}
${assignment(506, 300, ana, "unavailable")}
${assignment(503, 301, ana, "pending")}
${assignment(504, 302, ana, "confirmed")}
${assignment(505, 305, ana, "pending")}
`);
  // La reunión ajena se publica en la otra iglesia.
  await database.exec(`
insert into public.meetings(id,org_id,title,date,start_local_time) values('${foreign}','${otherOrg}','Reunión ajena',current_date+9,'10:00');
insert into public.teams(id,org_id,name) values('${id(202)}','${otherOrg}','Ajena');
insert into public.roles(id,org_id,team_id,name) values('${id(211)}','${otherOrg}','${id(202)}','Cámaras');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${id(324)}','${otherOrg}','${foreign}',1,'${id(otherUser)}',date_trunc('day',now())+interval '9 days 13 hours','Reunión ajena',current_date+9,'10:00');
update public.meeting_revisions set published_at=now() where id='${id(324)}';
update public.meetings set published_revision_id='${id(324)}',status='published' where id='${foreign}';
`);
  return database;
}

async function as(user: number | null, sql: string) {
  await db.exec(
    `set role ${user === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${user === null ? "" : id(user)}',false)`,
  );
  try {
    return await db.query<Record<string, unknown>>(sql);
  } finally {
    await db.exec(
      "reset role;select set_config('request.jwt.claim.sub','',false)",
    );
  }
}
async function asService(sql: string) {
  await db.exec("set role service_role");
  try {
    return await db.query<Record<string, unknown>>(sql);
  } finally {
    await db.exec("reset role");
  }
}
const regenerate = (user: number | null, church: boolean) =>
  as(
    user,
    `select public.regenerate_calendar_link('${org}', ${church}) r`,
  ).then((result) => result.rows[0].r as { token: string; version: number });
const revoke = (user: number | null, church: boolean) =>
  as(user, `select public.revoke_calendar_link('${org}', ${church}) r`).then(
    (result) => result.rows[0].r as boolean,
  );
const status = (user: number | null) =>
  as(user, `select public.calendar_subscription_status('${org}') r`).then(
    (result) =>
      result.rows[0].r as {
        canChurch: boolean;
        personal: { version: number } | null;
        church: { version: number } | null;
      },
  );
const feed = (token: string) =>
  asService(`select public.calendar_feed('${token}') r`).then(
    (result) =>
      result.rows[0].r as
        | { found: false }
        | {
            found: true;
            kind: "personal" | "church";
            events: Record<string, unknown>[];
          },
  );
const linkRow = (kind: "personal" | "church", person?: string) =>
  db
    .query<{ token_hash: string; version: number }>(
      `select token_hash, version from private.calendar_feeds where org_id='${org}' and kind='${kind}'${person ? ` and person_id='${person}'` : ""}`,
    )
    .then((result) => result.rows);

beforeAll(async () => {
  db = await boot();
}, 180000);
afterAll(async () => {
  await db.close();
});

describe("el token se guarda como hash y se puede revocar", () => {
  it("regenerar mi calendario devuelve el token una vez y guarda solo su hash", async () => {
    const created = await regenerate(anaUser, false);
    expect(created.token).toMatch(/^[0-9a-f]{64}$/);
    expect(created.version).toBe(1);
    const [row] = await linkRow("personal", ana);
    expect(row.token_hash).toBe(hash(created.token));
    expect(JSON.stringify(row)).not.toContain(created.token);
    // El enlace sirve sin sesión: lo consulta el calendario del teléfono.
    const personal = await feed(created.token);
    expect(personal.found).toBe(true);
  });

  it("regenerar sube la versión y mata el enlace viejo", async () => {
    const first = await regenerate(anaUser, false);
    const second = await regenerate(anaUser, false);
    expect(second.version).toBe(first.version + 1);
    expect(second.token).not.toBe(first.token);
    expect((await feed(first.token)).found).toBe(false);
    expect((await feed(second.token)).found).toBe(true);
    const [row] = await linkRow("personal", ana);
    expect(row.version).toBe(second.version);
    expect(row.token_hash).toBe(hash(second.token));
  });

  it("revocar borra el enlace y el token deja de existir", async () => {
    const created = await regenerate(anaUser, false);
    expect(await revoke(anaUser, false)).toBe(true);
    expect((await feed(created.token)).found).toBe(false);
    expect(await linkRow("personal", ana)).toEqual([]);
    expect((await status(anaUser)).personal).toBeNull();
  });

  it("un token desconocido o mal formado responde «no existe», sin excepción", async () => {
    expect(await feed("a".repeat(64))).toEqual({ found: false });
    expect(await feed("no-es-un-token")).toEqual({ found: false });
  });
});

describe("el calendario de la iglesia muestra solo publicadas, sin nombres", () => {
  it("devuelve exactamente las reuniones publicadas principales y futuras", async () => {
    const created = await regenerate(coordinator, true);
    const church = await feed(created.token);
    expect(church.found).toBe(true);
    if (!church.found || church.kind !== "church") throw new Error("church");
    // Fuera: borrador, ensayo, reunión hija, otra iglesia y una fecha pasada.
    expect(church.events.map((event) => event.meeting_id)).toEqual([
      meeting,
      empty,
    ]);
  });

  it("los eventos no llevan ninguna clase de nombre de persona ni de equipo", async () => {
    const created = await regenerate(coordinator, true);
    const church = await feed(created.token);
    if (!church.found || church.kind !== "church") throw new Error("church");
    for (const event of church.events)
      expect(Object.keys(event).sort()).toEqual([
        "ends_at",
        "meeting_id",
        "starts_at",
        "title",
      ]);
    const body = JSON.stringify(church);
    for (const name of ["Ana", "Beto", "Cámaras"])
      expect(body).not.toContain(name);
  });

  it("mi calendario trae mis asignaciones y deja afuera «no disponible», borradores y fechas pasadas", async () => {
    const created = await regenerate(anaUser, false);
    const personal = await feed(created.token);
    if (!personal.found || personal.kind !== "personal") throw new Error("x");
    expect(personal.events.map((event) => event.assignment_id)).toEqual([
      id(500),
      id(501),
      id(504),
    ]);
    const body = JSON.stringify(personal);
    expect(body).not.toContain("No disponible");
    expect(body).toContain("Media");
  });

  it("un enlace personal deja de servir si la cuenta pierde la aprobación", async () => {
    const created = await regenerate(anaUser, false);
    await db.exec(
      `update public.memberships set status='pending' where org_id='${org}' and user_id='${id(anaUser)}'`,
    );
    expect((await feed(created.token)).found).toBe(false);
    await db.exec(
      `update public.memberships set status='approved' where org_id='${org}' and user_id='${id(anaUser)}'`,
    );
    expect((await feed(created.token)).found).toBe(true);
  });
});

describe("permisos del calendario", () => {
  it("Admin y Coordinador regeneran el de la iglesia; Integrante de Coordinación y el resto no", async () => {
    expect((await status(admin)).canChurch).toBe(true);
    expect((await status(coordinator)).canChurch).toBe(true);
    expect((await status(programMember)).canChurch).toBe(false);
    expect((await status(anaUser)).canChurch).toBe(false);
    for (const user of [programMember, anaUser, noPerson])
      await expect(regenerate(user, true)).rejects.toMatchObject({
        code: "P0001",
        message: "Forbidden",
      });
    await expect(regenerate(admin, true)).resolves.toBeTruthy();
  });

  it("nadie lee la tabla de tokens ni siquiera Administración", async () => {
    for (const user of [admin, coordinator, anaUser]) {
      await expect(
        as(user, "select * from private.calendar_feeds"),
      ).rejects.toThrow(/permission denied/);
    }
  });

  it("el estado solo muestra mi enlace: nunca el hash ni el de otra persona", async () => {
    await regenerate(anaUser, false);
    const mine = await status(anaUser);
    expect(mine.personal).not.toBeNull();
    expect(JSON.stringify(mine)).not.toMatch(/[0-9a-f]{64}/);
    // Beto todavía no generó el suyo y no ve el de Ana.
    const other = await status(admin);
    expect(other.personal).toBeNull();
    // Administración ve que la iglesia tiene enlace, pero no su hash.
    expect(other.church).not.toBeNull();
    expect(JSON.stringify(other)).not.toMatch(/[0-9a-f]{64}/);
  });

  it("regenerar mi calendario exige una persona vinculada y una cuenta aprobada", async () => {
    await expect(regenerate(noPerson, false)).rejects.toMatchObject({
      code: "P0001",
      message: "No person",
    });
    await expect(
      as(
        otherUser,
        `select public.regenerate_calendar_link('${org}', false) r`,
      ),
    ).rejects.toMatchObject({ code: "P0001", message: "Forbidden" });
  });

  it("el feed no se ejecuta con anon ni con authenticated: solo el servidor", async () => {
    const token = "b".repeat(64);
    await expect(
      as(null, `select public.calendar_feed('${token}') r`),
    ).rejects.toThrow(/permission denied/);
    await expect(
      as(admin, `select public.calendar_feed('${token}') r`),
    ).rejects.toThrow(/permission denied/);
    // Y las funciones de gestión no se ejecutan con anon.
    for (const sql of [
      `select public.regenerate_calendar_link('${org}', false)`,
      `select public.revoke_calendar_link('${org}', false)`,
      `select public.calendar_subscription_status('${org}')`,
      `select public.can_manage_church_calendar('${org}')`,
    ])
      await expect(as(null, sql)).rejects.toThrow(/permission denied/);
  });

  it("revocar el enlace de la iglesia no toca el personal", async () => {
    const personal = await regenerate(anaUser, false);
    const church = await regenerate(coordinator, true);
    expect(await revoke(coordinator, true)).toBe(true);
    expect((await feed(church.token)).found).toBe(false);
    expect((await status(coordinator)).church).toBeNull();
    expect((await feed(personal.token)).found).toBe(true);
  });
});
