// Concurrencia sobre Postgres real (stack local de Supabase), con sesiones
// `psql` paralelas de verdad: PGlite tiene una sola conexión y no puede
// probar estas carreras. Se salta sin E2E_DB_URL; se corre con
// `npm run test:concurrency` (scripts/run-concurrency-local.mjs).
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { emptyBlock, snapshotSchema } from "@/lib/editor/model";
import { cleanupSql } from "../e2e-auth/cleanup";
import { localPostgresEnvironment } from "../../scripts/lib/local-postgres.mjs";

const dbUrl = process.env.E2E_DB_URL ?? "";
const run = dbUrl ? describe : describe.skip;
const env = (dbUrl ? localPostgresEnvironment(dbUrl) : {}) as NodeJS.ProcessEnv;
const tag = randomBytes(3).toString("hex");
const uid = (n: number) =>
  `9c000000-0000-4000-8000-${tag}${String(n).padStart(6, "0")}`;
const org = `9c100000-0000-4000-8000-${tag}000001`;
const person = (n: number) =>
  `9c200000-0000-4000-8000-${tag}${String(n).padStart(6, "0")}`;

/** Una sesión psql; devuelve stdout (sin alinear) y falla con el error de SQL. */
function psql(
  sql: string,
): Promise<{ out: string; err: string; code: number }> {
  return new Promise((resolve) => {
    const child = spawn(
      "psql",
      ["--no-psqlrc", dbUrl, "-v", "ON_ERROR_STOP=1", "-At", "-q", "-f", "-"],
      { env },
    );
    child.stdin.end(sql);
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("close", (code) =>
      resolve({ out: out.trim(), err: err.trim(), code: code ?? 1 }),
    );
  });
}
async function ok(sql: string) {
  const r = await psql(sql);
  if (r.code !== 0) throw new Error(r.err);
  return r.out;
}
/** Llamada como usuario autenticado, en su propia transacción confirmada. */
async function rpc(user: string, call: string) {
  const out = await ok(
    `begin; set local role authenticated; select set_config('request.jwt.claim.sub','${user}',true); select 'RESULT:' || (${call})::text; commit;`,
  );
  return JSON.parse(
    out
      .split("\n")
      .find((l) => l.startsWith("RESULT:"))!
      .slice(7),
  );
}
/**
 * Lanza `n` sesiones que esperan a un instante común de la base y ejecutan a la
 * vez; cada una retiene su transacción un segundo para que de verdad se solapen.
 */
async function race(calls: { user: string; call: string }[]) {
  const at = await ok("select clock_timestamp() + interval '3 seconds'");
  const gate = `select pg_sleep(greatest(0, extract(epoch from ('${at}'::timestamptz - clock_timestamp()))));`;
  return Promise.all(
    calls.map(async ({ user, call }) => {
      const sql = `begin; set local role authenticated; select set_config('request.jwt.claim.sub','${user}',true); ${gate} select 'RESULT:' || (${call})::text; select pg_sleep(1); commit;`;
      const r = await psql(sql);
      const line = r.out.split("\n").find((l) => l.startsWith("RESULT:"));
      return r.code === 0 && line
        ? { ok: true as const, value: line.slice(7) }
        : { ok: false as const, error: r.err };
    }),
  );
}

run("concurrencia sobre Postgres real", () => {
  const admin = uid(1);
  const lead = [uid(2), uid(3)];
  let programTeam = "";
  let mediaTeam = "";
  beforeAll(async () => {
    expect(spawnSync("psql", ["--version"]).status).toBe(0);
    const users = [1, 2, 3, 4, 5, 10, 11, 12, 13, 14];
    await ok(`
      insert into public.organizations(id,name,slug) values('${org}','Concurrencia ficticia','conc-${tag}');
      insert into auth.users(id,email,email_confirmed_at) values ${users.map((n) => `('${uid(n)}','conc-${tag}-${n}@example.invalid',now())`).join(",")};
      update public.profiles set approved_at=now() where user_id in (${users.map((n) => `'${uid(n)}'`).join(",")});
      insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${org}','${uid(n)}','approved')`).join(",")} on conflict (org_id,user_id) do update set status='approved';
      select private.ensure_base_teams('${org}');
      insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${admin}','administer',null);`);
    programTeam = await ok(
      `select id from public.teams where org_id='${org}' and area_key='program'`,
    );
    mediaTeam = await ok(
      `select id from public.teams where org_id='${org}' and area_key='media' limit 1`,
    );
    if (!mediaTeam)
      mediaTeam = await ok(
        `select id from public.teams where org_id='${org}' and area_key is distinct from 'program' limit 1`,
      );
    await ok(
      `insert into public.area_roles(org_id,user_id,team_id,level) values ${lead.map((u) => `('${org}','${u}','${programTeam}','responsible')`).join(",")}`,
    );
  });
  afterAll(async () => {
    // Misma limpieza que el teardown E2E: borra todas las filas de la
    // organización y de las cuentas y verifica que no queden FK colgadas.
    const users = [1, 2, 3, 4, 5, 10, 11, 12, 13, 14].map(uid);
    await ok(cleanupSql(org, users));
  });

  async function runningLive() {
    const meta = {
      title: "Carrera",
      date: "2031-10-01",
      startLocalTime: "10:00",
      timezone: "America/Argentina/Buenos_Aires",
      meetingTypeId: null,
      seriesId: null,
    };
    const s = snapshotSchema.parse(
      await rpc(
        admin,
        `public.create_editor_meeting('${org}','${JSON.stringify(meta)}'::jsonb,null)`,
      ),
    );
    const published = snapshotSchema.parse(
      await rpc(
        admin,
        `public.publish_editor_snapshot('${s.meetingId}',${s.version},'${JSON.stringify(meta)}'::jsonb,'${JSON.stringify([{ ...emptyBlock("Bienvenida"), clientKey: "b0000000-0000-4000-8000-000000000001", durationSeconds: 300 }])}'::jsonb)`,
      ),
    );
    const snap = await rpc(
      lead[0],
      `public.get_live_snapshot('${published.meetingId}')`,
    );
    await rpc(
      lead[0],
      `public.transition_live('${published.meetingId}',${snap.version},'${crypto.randomUUID()}','start')`,
    );
    return published.meetingId;
  }

  it("dos personas que toman el control del vivo a la vez: gana exactamente una", async () => {
    const meeting = await runningLive();
    await rpc(lead[0], `public.release_live_control('${meeting}')`);
    const freed = (await rpc(lead[0], `public.get_live_control('${meeting}')`))
      .takenAt;
    const seen = freed ? `'${freed}'::timestamptz` : "null::timestamptz";
    const results = await race(
      lead.map((user) => ({
        user,
        call: `public.claim_live_control('${meeting}',${seen})::text`,
      })),
    );
    results.forEach((r) => expect(r.ok, JSON.stringify(r)).toBe(true));
    const out = results.map((r) => JSON.parse((r as { value: string }).value));
    expect(out.filter((o) => o.ok === true)).toHaveLength(1);
    expect(out.filter((o) => o.ok === false).map((o) => o.reason)).toEqual([
      "already_taken",
    ]);
    const winner = lead[out.findIndex((o) => o.ok === true)];
    const holder = await ok(
      `select controller_user_id from private.live_control where meeting_id='${meeting}'`,
    );
    expect(holder).toBe(winner);
  });

  it("dos «Me encargo» sobre la misma tarea: gana exactamente una", async () => {
    const meta = {
      title: "Tareas",
      date: "2031-11-01",
      startLocalTime: "10:00",
      timezone: "America/Argentina/Buenos_Aires",
      meetingTypeId: null,
      seriesId: null,
    };
    const s = snapshotSchema.parse(
      await rpc(
        admin,
        `public.create_editor_meeting('${org}','${JSON.stringify(meta)}'::jsonb,null)`,
      ),
    );
    const m = snapshotSchema.parse(
      await rpc(
        admin,
        `public.publish_editor_snapshot('${s.meetingId}',${s.version},'${JSON.stringify(meta)}'::jsonb,'${JSON.stringify([{ ...emptyBlock("Bienvenida"), clientKey: "b0000000-0000-4000-8000-000000000002", durationSeconds: 300 }])}'::jsonb)`,
      ),
    );
    const [a, b] = [uid(10), uid(11)];
    await ok(`
      insert into public.people(id,org_id,first_name,last_name) values('${person(1)}','${org}','Ana','Conc'),('${person(2)}','${org}','Beto','Conc');
      update public.profiles set person_id='${person(1)}',org_id='${org}' where user_id='${a}';
      update public.profiles set person_id='${person(2)}',org_id='${org}' where user_id='${b}';
      insert into public.team_memberships(org_id,team_id,person_id) values('${org}','${mediaTeam}','${person(1)}'),('${org}','${mediaTeam}','${person(2)}');
      insert into public.area_tasks(id,org_id,meeting_id,team_id,title,required) values('${person(900)}','${org}','${m.meetingId}','${mediaTeam}','Revisar micrófonos',true);`);
    const results = await race(
      [a, b].map((user) => ({
        user,
        call: `public.claim_area_task('${person(900)}')::text`,
      })),
    );
    const winners = results.filter((r) => r.ok);
    const losers = results.filter((r) => !r.ok);
    expect(winners, JSON.stringify(results)).toHaveLength(1);
    expect(losers).toHaveLength(1);
    expect((losers[0] as { error: string }).error).toMatch(/Already taken/);
    const rows = await ok(
      `select count(*) from public.area_task_assignees where task_id='${person(900)}' and is_responsible`,
    );
    expect(rows).toBe("1");
  });

  it("dos cuentas que canjean el mismo enlace de invitación: gana exactamente una", async () => {
    const link = await rpc(
      admin,
      `public.create_member_link('${org}','${mediaTeam}')`,
    );
    // Desde E12 el canje exige nombre antes de crear la persona (needs_name).
    await ok(`
      update public.profiles set first_name='Cora', last_name='Canje', display_name='Cora Canje' where user_id='${uid(12)}';
      update public.profiles set first_name='Dino', last_name='Canje', display_name='Dino Canje' where user_id='${uid(13)}';`);
    const results = await race(
      [uid(12), uid(13)].map((user) => ({
        user,
        call: `public.redeem_member_link('${link.token}')`,
      })),
    );
    results.forEach((r) => expect(r.ok, JSON.stringify(r)).toBe(true));
    const out = results.map((r) => JSON.parse((r as { value: string }).value));
    expect(out.filter((o) => o.joined === true)).toHaveLength(1);
    expect(out.filter((o) => o.joined === false).map((o) => o.reason)).toEqual([
      "used",
    ]);
    const redeemed = await ok(
      `select count(*) from public.member_invite_links where id='${link.id}' and redeemed_at is not null`,
    );
    expect(redeemed).toBe("1");
    // Desde E16 el canje no da el rol: deja UNA oferta de equipo pendiente de
    // aceptación (invitation_team_offers); el rol llega al aceptarla.
    const offers = await ok(
      `select count(*) from public.invitation_team_offers where link_id='${link.id}'`,
    );
    expect(offers).toBe("1");
    const members = await ok(
      `select count(*) from public.area_roles where org_id='${org}' and team_id='${mediaTeam}' and user_id in ('${uid(12)}','${uid(13)}')`,
    );
    expect(members).toBe("0");
  });

  // E15 T11: carreras del vivo completo. Con dos sesiones de verdad.
  const outcome = (r: { ok: boolean; value?: string; error?: string }) =>
    r.ok ? JSON.parse(r.value ?? "null") : r.error;

  it("E15 T11: dos confirmaciones de la misma interrupción a la vez: gana exactamente una", async () => {
    const meeting = await runningLive();
    await rpc(lead[0], `public.request_live_interruption('${meeting}')`);
    await rpc(
      lead[0],
      `public.answer_live_interruption('${meeting}','interrupt')`,
    );
    const results = await race(
      lead.map((user) => ({
        user,
        call: `public.confirm_live_interruption('${meeting}','interrupt')::text`,
      })),
    );
    expect(
      results.filter((r) => r.ok),
      JSON.stringify(results),
    ).toHaveLength(1);
    const loser = results.find((r) => !r.ok) as { error: string };
    expect(loser.error).toMatch(/Meeting not running|No pending interruption/);
    expect(
      await ok(
        `select count(*) from private.live_interruptions where meeting_id='${meeting}' and status='confirmed'`,
      ),
    ).toBe("1");
    expect(
      await ok(
        `select status from public.meeting_live_state where meeting_id='${meeting}'`,
      ),
    ).toBe("interrupted");
  });

  it("E15 T11: aplicar cambios frente a otra toma del control: nunca aplica quien ya no controla", async () => {
    const meeting = await runningLive();
    const meta = JSON.stringify({
      title: "Carrera",
      date: "2031-10-01",
      startLocalTime: "10:00",
      timezone: "America/Argentina/Buenos_Aires",
      meetingTypeId: null,
      seriesId: null,
    });
    const draft = snapshotSchema.parse(
      await rpc(admin, `public.get_draft_snapshot('${meeting}')`),
    );
    await rpc(
      admin,
      `public.save_editor_snapshot('${meeting}',${draft.version},'${meta}'::jsonb,'${JSON.stringify([...draft.blocks, { ...emptyBlock("Agregada"), durationSeconds: 100 }])}'::jsonb)`,
    );
    await rpc(admin, `public.send_live_changes('${meeting}')`);
    const pending = await rpc(
      lead[0],
      `public.get_live_pending_changes('${meeting}')`,
    );
    const revision = pending.revisionId as string;
    expect(revision).toBeTruthy();
    const results = await race([
      {
        user: lead[0],
        call: `public.apply_live_changes('${meeting}','${revision}',false)::text`,
      },
      { user: lead[1], call: `public.take_live_control('${meeting}')::text` },
    ]);
    // La toma siempre sale; aplicar sale o dice que otra persona controla.
    expect(results[1].ok, JSON.stringify(results[1])).toBe(true);
    if (!results[0].ok) {
      expect(results[0].error).toMatch(/Another operator has control/);
    }
    expect(
      await ok(
        `select controller_user_id from private.live_control where meeting_id='${meeting}'`,
      ),
    ).toBe(lead[1]);
    const applied =
      (await ok(
        `select (revision_id='${revision}')::text from public.meeting_live_state where meeting_id='${meeting}'`,
      )) === "true";
    const stillPending = await ok(
      `select count(*) from private.live_pending_changes where meeting_id='${meeting}'`,
    );
    // O se aplicó y ya no queda pendiente, o no se aplicó y sigue pendiente.
    expect(applied).toBe(results[0].ok);
    expect(stillPending).toBe(applied ? "0" : "1");
  });

  it("E15 T11: aceptar la cesión frente a otra toma: el control termina en una sola persona y la cesión cuenta una vez", async () => {
    const meeting = await runningLive();
    await rpc(
      lead[0],
      `public.hand_over_live_control('${meeting}','${lead[1]}')`,
    );
    const results = await race([
      {
        user: lead[1],
        call: `public.accept_live_handover('${meeting}')::text`,
      },
      { user: admin, call: `public.take_live_control('${meeting}')::text` },
    ]);
    results.forEach((r) => expect(r.ok, JSON.stringify(r)).toBe(true));
    const accepted = outcome(results[0]).ok === true;
    // Quien toma siempre termina con el control (aceptar antes o después, o la
    // oferta muere con la toma).
    expect(
      await ok(
        `select controller_user_id from private.live_control where meeting_id='${meeting}'`,
      ),
    ).toBe(admin);
    expect(
      await ok(
        `select count(*) from private.live_control_events where meeting_id='${meeting}' and action='handover'`,
      ),
    ).toBe(accepted ? "1" : "0");
  });

  it("E15 T11: aceptar frente a cancelar la cesión: gana exactamente una", async () => {
    const meeting = await runningLive();
    await rpc(
      lead[0],
      `public.hand_over_live_control('${meeting}','${lead[1]}')`,
    );
    const results = await race([
      {
        user: lead[1],
        call: `public.accept_live_handover('${meeting}')::text`,
      },
      {
        user: lead[0],
        call: `public.decline_live_handover('${meeting}')::text`,
      },
    ]);
    results.forEach((r) => expect(r.ok, JSON.stringify(r)).toBe(true));
    const wins = results.map((r) => outcome(r).ok === true);
    expect(wins.filter(Boolean)).toHaveLength(1);
    expect(
      await ok(
        `select controller_user_id from private.live_control where meeting_id='${meeting}'`,
      ),
    ).toBe(wins[0] ? lead[1] : lead[0]);
  });

  // E16: aceptar y cancelar la misma oferta de equipo a la vez. Ambas toman el
  // bloqueo de fila de la oferta, así que una sola gana y el estado final es
  // coherente con quien ganó (nunca «aceptada» con el acceso sin dar, ni
  // «cancelada» con el acceso dado).
  it("la persona acepta una oferta de equipo mientras Administración la cancela: queda un solo resultado coherente", async () => {
    const invitee = uid(14);
    const request = `9c300000-0000-4000-8000-${tag}000001`;
    await ok(`
      insert into public.people(id,org_id,first_name,last_name) values('${person(3)}','${org}','Eva','Oferta');
      insert into public.directory_access_requests(id,org_id,person_id,email,special_role,area_levels,created_by,status,user_id,invited_at,expires_at)
      values('${request}','${org}','${person(3)}','conc-${tag}-14@example.invalid',null,
        '[{"team":"${mediaTeam}","level":"collaborator"}]'::jsonb,'${admin}','pending','${invitee}',now(),now() + interval '30 days');
      select private.create_offers_for_request('${request}');`);
    const offer = await ok(
      `select id from public.invitation_team_offers where request_id='${request}' and team_id='${mediaTeam}'`,
    );
    const results = await race([
      {
        user: invitee,
        call: `public.respond_invitation_offer('${offer}', true)::text`,
      },
      { user: admin, call: `public.cancel_invitation_offer('${offer}')::text` },
    ]);
    results.forEach((r) => expect(r.ok, JSON.stringify(r)).toBe(true));
    const accept = JSON.parse((results[0] as { value: string }).value);
    const cancelled = (results[1] as { value: string }).value === "true";
    // Exactly one of the two changed the offer.
    expect(accept.ok === true).not.toBe(cancelled);
    const status = await ok(
      `select status from public.invitation_team_offers where id='${offer}'`,
    );
    const hasRole = await ok(
      `select count(*) from public.area_roles where org_id='${org}' and team_id='${mediaTeam}' and user_id='${invitee}'`,
    );
    if (cancelled) {
      expect(status).toBe("cancelled");
      expect(accept.reason).toBe("cancelled");
      expect(hasRole).toBe("0");
    } else {
      expect(status).toBe("accepted");
      expect(hasRole).toBe("1");
    }
  });
  // Guardar y publicar usan la versión esperada como candado: con la misma
  // versión de partida solo una de las llamadas puede avanzar.
  async function draftMeeting(title: string) {
    const meta = {
      title,
      date: "2031-11-01",
      startLocalTime: "10:00",
      timezone: "America/Argentina/Buenos_Aires",
      meetingTypeId: null,
      seriesId: null,
    };
    const s = snapshotSchema.parse(
      await rpc(
        admin,
        `public.create_editor_meeting('${org}','${JSON.stringify(meta)}'::jsonb,null)`,
      ),
    );
    return { meta, snapshot: s };
  }
  const block = (name: string) =>
    JSON.stringify([
      { ...emptyBlock(name), clientKey: crypto.randomUUID() },
    ]).replaceAll("'", "''");

  it("dos guardados del editor con la misma versión: gana exactamente uno y el otro ve el conflicto", async () => {
    const { meta, snapshot } = await draftMeeting("Guardado doble");
    const v = snapshot.version;
    const call = (name: string) =>
      `public.save_editor_snapshot('${snapshot.meetingId}',${v},'${JSON.stringify({ ...meta, title: name })}'::jsonb,'${block(name)}'::jsonb)::text`;
    const results = await race([
      { user: admin, call: call("Guardado A") },
      { user: admin, call: call("Guardado B") },
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const loser = results.find((r) => !r.ok) as { error: string };
    expect(loser.error).toMatch(/Version conflict/i);
    // Quedó una sola versión nueva, la del que ganó.
    expect(
      await ok(
        `select version from public.meetings where id='${snapshot.meetingId}'`,
      ),
    ).toBe(String(v + 1));
  });

  it("publicar frente a guardar con la misma versión: avanza exactamente uno", async () => {
    const { meta, snapshot } = await draftMeeting("Publicar contra guardar");
    const v = snapshot.version;
    const args = (name: string) =>
      `'${snapshot.meetingId}',${v},'${JSON.stringify({ ...meta, title: name })}'::jsonb,'${block(name)}'::jsonb`;
    const results = await race([
      {
        user: admin,
        call: `public.publish_editor_snapshot(${args("Publicada")})::text`,
      },
      {
        user: admin,
        call: `public.save_editor_snapshot(${args("Guardada")})::text`,
      },
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const loser = results.find((r) => !r.ok) as { error: string };
    expect(loser.error).toMatch(/Version conflict/i);
    // Un estado coherente: publicada y con una sola revisión publicada, o solo guardada.
    const published = await ok(
      `select count(*) from public.meeting_revisions where meeting_id='${snapshot.meetingId}' and published_at is not null`,
    );
    expect(["0", "1"]).toContain(published);
  });
});
