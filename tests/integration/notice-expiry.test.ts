import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// V2 E21 T4 (S2, S6, S7): los avisos operativos de una reunión se retiran 48 h
// después de su cierre efectivo o de su cancelación. Una reunión sin cerrar
// conserva los suyos. No se tocan historial, invitaciones ni el contenido de
// notas, mensajes, feedback u observaciones.
let w: World;
const m = {
  open: id(800),
  closed49: id(801),
  closed47: id(802),
  cancelled49: id(803),
  cancelled47: id(804),
  resumed: id(805),
  foreign49: id(806),
  future: id(807),
};
const OPERATIONAL = [
  "assigned",
  "removed",
  "meeting_cancelled",
  "schedule_changed",
  "meeting_closed",
  "live_message",
  "live_interrupted",
  "live_resumed",
  "live_replacement_needed",
  "reminder_pending",
  "task_assigned",
  "task_cancelled",
  "material_new",
  "repertoire_shared",
  "lyrics_updated",
  "review_returned",
  "review_published",
];
// Contenido, invitaciones, cuentas y pedidos: nunca caducan por esta vía.
const KEPT = [
  "note_received",
  "note_reply",
  "feedback_mention",
  "meeting_observation",
  "invitation_accepted",
  "invitation_cancelled",
  "rehearsal_team_withdrawn",
  "request_received",
  "member_removed",
  "suspension_review",
  "team_lead_suspended",
  "account_review_requested",
  "team_person_requested",
  "team_person_accepted",
  "team_person_rejected",
  "team_person_expired",
  "team_person_void",
  "review_pending",
  "lyrics_review_pending",
];
const hoursAgo = (h: number) => `now() - interval '${h} hours'`;
const run = async () =>
  Number(
    (
      await w.db.query<{ n: number }>(
        `select private.expire_operational_notices() n`,
      )
    ).rows[0].n,
  );
const kinds = async (meeting: string) =>
  (
    await w.db.query<{ kind: string }>(
      `select kind::text from public.assignment_notifications where meeting_id='${meeting}' order by 1`,
    )
  ).rows.map((r) => r.kind);
const counts = async () =>
  (
    await w.db.query<Record<string, string>>(`select
      (select count(*) from public.assignment_events) ev,
      (select count(*) from public.team_member_removals) rem,
      (select count(*) from public.rehearsal_invitations) inv,
      (select count(*) from public.team_notes) notes,
      (select count(*) from private.meeting_feedback) fb,
      (select count(*) from public.personal_notifications) pn,
      (select count(*) from public.meetings) meetings`)
  ).rows[0];

beforeAll(async () => {
  w = await World.create();
  await w.db.exec(`
    insert into public.meetings(id,org_id,title,date,start_local_time,status,closed_at) values
      ('${m.open}','${org}','Abierta',current_date-9,'10:00','draft',null),
      ('${m.closed49}','${org}','Cerrada 49',current_date-9,'10:00','draft',${hoursAgo(49)}),
      ('${m.closed47}','${org}','Cerrada 47',current_date-9,'10:00','draft',${hoursAgo(47)}),
      ('${m.cancelled49}','${org}','Cancelada 49',current_date+4,'10:00','draft',null),
      ('${m.cancelled47}','${org}','Cancelada 47',current_date+4,'10:00','draft',null),
      ('${m.resumed}','${org}','Reanudada',current_date-9,'10:00','draft',${hoursAgo(99)}),
      ('${m.foreign49}','${otherOrg}','Ajena cerrada',current_date-9,'10:00','draft',${hoursAgo(49)}),
      ('${m.future}','${org}','Futura',current_date+9,'10:00','draft',null);
    set session_replication_role = replica;
    update public.meetings set status='finished' where id in ('${m.closed49}','${m.closed47}','${m.foreign49}');
    reset session_replication_role;
    update public.meetings set status='cancelled' where id in ('${m.cancelled49}','${m.cancelled47}');
    update public.meetings set cancelled_at=${hoursAgo(49)} where id='${m.cancelled49}';
    update public.meetings set cancelled_at=${hoursAgo(47)} where id='${m.cancelled47}';
    insert into public.team_notes(org_id,meeting_id,author_user,body) values('${org}','${m.closed49}','${id(U.admin)}','nota ficticia');
  `);
  for (const meeting of Object.values(m))
    for (const kind of [...OPERATIONAL, ...KEPT]) {
      const orgId = meeting === m.foreign49 ? otherOrg : org;
      const user = meeting === m.foreign49 ? U.foreignAdmin : U.musicCollab;
      await w.db.exec(
        `insert into public.assignment_notifications(org_id,user_id,meeting_id,kind,payload_json) values('${orgId}','${id(user)}','${meeting}','${kind}','{}')`,
      );
    }
  // un aviso sin reunión (notas entre equipos) tampoco se toca
  await w.db.exec(
    `insert into public.assignment_notifications(org_id,user_id,meeting_id,kind,payload_json) values('${org}','${id(U.musicCollab)}',null,'note_received','{}')`,
  );
});
afterAll(async () => await w.db.close());

describe("caducidad de avisos operativos", () => {
  it("nadie la ejecuta desde la aplicación (anon, Administración, común)", async () => {
    for (const who of [null, U.admin, U.musicCollab])
      await expect(
        w.as(who, "select private.expire_operational_notices()"),
      ).rejects.toThrow(/permission denied/);
  });

  it("cancelar una reunión por la función de siempre fija su fecha de cancelación", async () => {
    const meeting = id(808);
    await w.db.exec(
      `insert into public.meetings(id,org_id,title,date,start_local_time,status) values('${meeting}','${org}','Para cancelar',current_date+3,'10:00','draft')`,
    );
    await w.as(U.admin, `select public.cancel_editor_meeting('${meeting}',1)`);
    const r = (
      await w.db.query<{ status: string; version: number; stamped: boolean }>(
        `select status::text,version,cancelled_at is not null stamped from public.meetings where id='${meeting}'`,
      )
    ).rows[0];
    expect(r).toEqual({ status: "cancelled", version: 2, stamped: true });
  });

  it("retira los operativos de lo cerrado o cancelado hace más de 48 h y nada más", async () => {
    const before = await counts();
    const removed = await run();
    // cerrada 49 h, cancelada 49 h y la cerrada de la otra organización
    expect(removed).toBe(OPERATIONAL.length * 3);
    expect(await kinds(m.closed49)).toEqual([...KEPT].sort());
    expect(await kinds(m.cancelled49)).toEqual([...KEPT].sort());
    // contenido, invitaciones, historial, feedback y notas: intactos
    expect(await counts()).toEqual(before);
  });

  it("una reunión sin cerrar, reanudada, futura o con menos de 48 h conserva todos sus avisos", async () => {
    const all = [...OPERATIONAL, ...KEPT].sort();
    for (const meeting of [
      m.open,
      m.closed47,
      m.cancelled47,
      m.resumed,
      m.future,
    ])
      expect(await kinds(meeting)).toEqual(all);
  });

  it("también retira de otra organización lo que ya venció, sin cruzar nada", async () => {
    expect(await kinds(m.foreign49)).toEqual([...KEPT].sort());
  });

  it("los avisos sin reunión no se tocan, y repetir no retira nada más", async () => {
    const orphan = await w.db.query(
      `select 1 from public.assignment_notifications where meeting_id is null`,
    );
    expect(orphan.rows).toHaveLength(1);
    expect(await run()).toBe(0);
  });

  it("al llegar a las 48 h exactas pasadas, lo de 47 h también caduca", async () => {
    const later = (
      await w.db.query<{ n: number }>(
        `select private.expire_operational_notices(now() + interval '2 hours') n`,
      )
    ).rows[0].n;
    expect(Number(later)).toBe(OPERATIONAL.length * 2);
    expect(await kinds(m.closed47)).toEqual([...KEPT].sort());
    expect((await kinds(m.open)).length).toBe(OPERATIONAL.length + KEPT.length);
  });

  it("lo que la persona ve como aviso deja de listarse; lo demás sigue", async () => {
    const mine = await w.as<{ kind: string }>(
      U.musicCollab,
      `select kind::text from public.assignment_notifications where meeting_id='${m.closed49}'`,
    );
    // The request to review an account is read by Admin only (29/12/2026).
    expect(mine.rows.map((r) => r.kind).sort()).toEqual(
      KEPT.filter((kind) => kind !== "account_review_requested").sort(),
    );
  });
});
