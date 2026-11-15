import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { actor, bootstrap, createDb, id, ids } from "./support/e20-db";

// V2 E20 T3 y T4 (S3): registro y corrección de participación. Confirmada y sin
// corrección cuenta como participante; la corrección guarda autora e historial;
// «No trabajó» retira la solicitud pendiente; reconocer participación después de
// los diez minutos crea la solicitud una sola vez.
let db: PGlite;
let as: ReturnType<typeof actor>["as"];
let outcome: ReturnType<typeof actor>["outcome"];
const rev = id(310),
  pos = id(330),
  pos2 = id(331);
beforeAll(async () => {
  db = await createDb();
  await bootstrap(db);
  ({ as, outcome } = actor(db));
  await db.exec(`
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev}','${ids.org}','${ids.meeting}',1,'${id(3)}',now()-interval '1 day','Domingo ficticio',current_date,'10:00');
update public.meetings set draft_revision_id='${rev}' where id='${ids.meeting}';
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${pos}','${ids.org}','${ids.meeting}','${ids.sonido}','${ids.role}','required',1),('${pos2}','${ids.org}','${ids.meeting}','${ids.sonido}','${ids.role}','required',2);
insert into public.assignments(org_id,meeting_id,position_id,person_id,status) values('${ids.org}','${ids.meeting}','${pos}','${ids.ana}','confirmed'),('${ids.org}','${ids.meeting}','${pos2}','${ids.cris}','confirmed');
insert into public.area_roles(org_id,user_id,team_id,level) values('${ids.org}','${id(5)}','${ids.sonido}','responsible'),('${ids.org}','${id(9)}','${ids.alabanza}','responsible');
insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,closed_at,version) values('${ids.meeting}','${ids.org}','${rev}','finished',now()-interval '2 hours',now()-interval '20 minutes',1);
insert into private.live_participants(meeting_id,person_id,user_id) values('${ids.meeting}','${ids.ana}','${id(4)}'),('${ids.meeting}','${ids.cris}','${id(10)}') on conflict do nothing;
select private.dispatch_due_feedback();
`);
});
afterAll(async () => await db.close());

type Row = {
  personId: string;
  state: string | null;
  effective: string;
  note: string | null;
  setBy: string | null;
  history: unknown[];
};
const rows = async (n: number, team = ids.sonido) =>
  (
    await as(
      n,
      `select public.list_participation('${ids.meeting}','${team}') r`,
    )
  ).rows[0].r as Row[];
const set = (
  n: number | null,
  person: string,
  state: string,
  note = "",
  team = ids.sonido,
) =>
  outcome(
    n,
    `select public.set_participation('${ids.meeting}','${team}','${person}','${state}','${note}')`,
  );
const requests = async (person: string) =>
  (
    await db.query<{ c: number }>(
      `select count(*)::int c from private.feedback_requests where meeting_id='${ids.meeting}' and person_id='${person}' and withdrawn_at is null`,
    )
  ).rows[0].c;
const notices = async (user: number) =>
  (
    await db.query<{ c: number }>(
      `select count(*)::int c from public.personal_notifications where user_id='${id(user)}'`,
    )
  ).rows[0].c;

describe("registro de participación", () => {
  it("confirmada y sin corrección cuenta como participante", async () => {
    const r = await rows(5);
    expect(r.find((x) => x.personId === ids.ana)).toMatchObject({
      state: null,
      effective: "worked",
    });
    expect(r.find((x) => x.personId === ids.cris)?.effective).toBe("worked");
  });
  it("quién puede registrar: Responsable del equipo y Administración", async () => {
    expect(await set(8, ids.ana, "partial")).toMatch(/Forbidden/);
    expect(await set(9, ids.ana, "partial")).toMatch(/Forbidden/); // Responsable de otro equipo
    expect(await set(4, ids.ana, "partial")).toMatch(/Forbidden/);
    expect(await set(null, ids.ana, "partial")).toMatch(
      /Forbidden|permission denied/,
    );
    expect(await set(5, ids.ana, "mal")).toMatch(/Invalid/);
  });
  it("participación parcial con nota; la corrección guarda autor e historial", async () => {
    expect(await set(5, ids.ana, "partial", "Se retiró a las 11")).toBe(
      "ALLOWED",
    );
    const a = (await rows(5)).find((x) => x.personId === ids.ana)!;
    expect(a).toMatchObject({
      state: "partial",
      effective: "partial",
      note: "Se retiró a las 11",
    });
    expect(a.setBy).toBeTruthy();
    expect(await set(1, ids.ana, "worked")).toBe("ALLOWED");
    expect(
      (await rows(1)).find((x) => x.personId === ids.ana)!.history,
    ).toHaveLength(2);
  });
  it("la solicitud de quien se retiró (parcial) se conserva", async () => {
    await set(5, ids.ana, "partial");
    expect(await requests(ids.ana)).toBe(1);
    expect(await notices(4)).toBe(1);
  });
  it("corregir que alguien no trabajó retira su solicitud pendiente y no vuelve", async () => {
    expect(await requests(ids.cris)).toBe(1);
    expect(await set(5, ids.cris, "not_worked")).toBe("ALLOWED");
    expect(await requests(ids.cris)).toBe(0);
    expect(await notices(10)).toBe(0);
    await db.exec("select private.dispatch_due_feedback()");
    expect(await requests(ids.cris)).toBe(0);
    const rid = (
      await db.query<{ id: string }>(
        `select id from private.feedback_requests where person_id='${ids.cris}'`,
      )
    ).rows[0].id;
    expect(
      await outcome(
        10,
        `select public.submit_meeting_feedback('${rid}','all_good','x')`,
      ),
    ).toMatch(/withdrawn/i);
    const mine = (
      await as(10, `select public.my_feedback_requests('${ids.org}') r`)
    ).rows[0].r as unknown[];
    expect(mine).toHaveLength(0);
  });
  it("lo ya enviado se conserva aunque después se corrija", async () => {
    const r = (
      await db.query<{ id: string }>(
        `select id from private.feedback_requests where person_id='${ids.ana}'`,
      )
    ).rows[0].id;
    expect(
      await outcome(
        4,
        `select public.submit_meeting_feedback('${r}','all_good','Todo bien')`,
      ),
    ).toBe("ALLOWED");
    expect(await set(5, ids.ana, "not_worked")).toBe("ALLOWED");
    const kept = await db.query<{ c: number }>(
      `select count(*)::int c from private.meeting_feedback where request_id='${r}'`,
    );
    expect(kept.rows[0].c).toBe(1);
    expect(await requests(ids.ana)).toBe(1);
    // D2: quien escribió ve su propio comentario, y nadie más lo recibe aquí.
    const own = (
      await as(4, `select public.my_feedback_requests('${ids.org}') r`)
    ).rows[0].r as {
      id: string;
      category: string | null;
      comment: string | null;
    }[];
    expect(own.find((x) => x.id === r)).toMatchObject({
      category: "all_good",
      comment: "Todo bien",
    });
    const others = (
      await as(10, `select public.my_feedback_requests('${ids.org}') r`)
    ).rows[0].r as unknown[];
    expect(JSON.stringify(others)).not.toContain("Todo bien");
  });
  it("reconocer participación a los 20 minutos crea una sola solicitud", async () => {
    expect(await requests(ids.beto)).toBe(0);
    expect(await set(9, ids.beto, "worked", "", ids.alabanza)).toBe("ALLOWED");
    expect(await requests(ids.beto)).toBe(1);
    expect(await notices(6)).toBe(1);
    expect(await set(9, ids.beto, "partial", "", ids.alabanza)).toBe("ALLOWED");
    await db.exec("select private.dispatch_due_feedback()");
    expect(await requests(ids.beto)).toBe(1);
    expect(await notices(6)).toBe(1);
  });
  it("reconocer de nuevo a quien se había retirado reabre la solicitud", async () => {
    expect(await set(5, ids.cris, "worked")).toBe("ALLOWED");
    expect(await requests(ids.cris)).toBe(1);
    expect(await notices(10)).toBe(1);
  });
  it("@Equipo usa el registro: quien no trabajó no lee", async () => {
    const t = await db.query<{ p: string }>(
      `select private.team_worked_in_meeting('${ids.meeting}','${ids.sonido}') p`,
    );
    expect(t.rows.map((x) => x.p)).toContain(ids.cris);
    await set(5, ids.cris, "not_worked");
    const t2 = await db.query<{ p: string }>(
      `select private.team_worked_in_meeting('${ids.meeting}','${ids.sonido}') p`,
    );
    expect(t2.rows.map((x) => x.p)).not.toContain(ids.cris);
  });
});
