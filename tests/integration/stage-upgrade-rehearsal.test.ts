import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// V2 E21 T5 (S3): ensayo de actualización por etapa E12–E21 sobre datos de
// antes de E12. Acta L2596: «Preservar IDs, membresías, asignaciones, historial y
// publicado/borrador». Cada etapa se aplica sola y, después de cada una, todo lo
// que existía sigue igual. Al final se ensaya la restauración de la copia previa.
// Ficticio, en PGlite: no prueba Supabase real ni volumen de producción.
const STAGES: [string, string, string][] = [
  ["E12", "20261119130000", "20261120140000"],
  ["E15", "20261121000000", "20261121999999"],
  ["E16", "20261122000000", "20261122999999"],
  ["E17", "20261123000000", "20261123999999"],
  ["E18", "20261124000000", "20261124999999"],
  ["E20", "20261126000000", "20261126999999"],
  ["P11", "20261128000000", "20261128999999"],
  ["E21", "20261129000000", "20261129999999"],
];
const files = readdirSync("supabase/migrations").sort();
const apply = async (db: PGlite, from: string, to: string) => {
  for (const f of files)
    if (f >= from && f.slice(0, 14) <= to)
      await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
};
const ids = {
  person: id(900),
  meeting: id(910),
  revision: id(911),
  draftMeeting: id(912),
  role: id(913),
  position: id(914),
  assignment: id(915),
};
const SNAPSHOT: Record<string, string> = {
  organizations: "select id::text k, name v from public.organizations",
  memberships:
    "select user_id::text||org_id::text k, status::text v from public.memberships",
  teams: "select id::text k, org_id::text v from public.teams",
  people: "select id::text k, first_name||last_name v from public.people",
  grants:
    "select id::text k, permission::text||coalesce(team_id::text,'') v from public.permission_grants",
  meetings:
    "select id::text k, status::text||coalesce(published_revision_id::text,'')||coalesce(draft_revision_id::text,'') v from public.meetings",
  revisions:
    "select id::text k, meeting_id::text||coalesce(published_at::text,'') v from public.meeting_revisions",
  assignments:
    "select id::text k, person_id::text||status::text||coalesce(replaced_by_id::text,'') v from public.assignments",
  assignment_events:
    "select id::text k, assignment_id::text||event v from public.assignment_events",
};
type Snap = Record<string, Map<string, string>>;
const snap = async (db: PGlite): Promise<Snap> => {
  const out: Snap = {};
  for (const [name, sql] of Object.entries(SNAPSHOT))
    out[name] = new Map(
      (await db.query<{ k: string; v: string }>(sql)).rows.map((r) => [
        r.k,
        r.v,
      ]),
    );
  return out;
};
// Everything in `before` exists in `after` with the same value (new rows are fine).
const lost = (before: Snap, after: Snap) =>
  Object.entries(before).flatMap(([t, rows]) =>
    [...rows]
      .filter(([k, v]) => after[t].get(k) !== v)
      .map(([k]) => `${t}:${k}`),
  );

let w: World;
let baseline: Snap;
beforeAll(async () => {
  w = await World.create(0, "20261119130000");
  await w.save(U.musicResp, null, [
    { team: w.teams.music, level: "responsible" },
  ]);
  await w.db.exec(`
    insert into public.people(id,org_id,first_name,last_name) values('${ids.person}','${org}','Ana','Ficticia');
    insert into public.roles(id,org_id,team_id,name) values('${ids.role}','${org}',null,'Apoyo');
    insert into public.meetings(id,org_id,title,date,start_local_time) values
      ('${ids.meeting}','${org}','Publicada',current_date+5,'10:00'),
      ('${ids.draftMeeting}','${org}','Borrador',current_date+6,'10:00');
    insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,published_at,scheduled_start)
      values('${ids.revision}','${org}','${ids.meeting}',1,'${id(U.admin)}',now(),now()+interval '5 days');
    update public.meetings set status='published',published_revision_id='${ids.revision}' where id='${ids.meeting}';
    insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index)
      values('${ids.position}','${org}','${ids.meeting}','${w.teams.music}','${ids.role}','required',1);
    insert into public.assignments(id,org_id,meeting_id,position_id,person_id,status)
      values('${ids.assignment}','${org}','${ids.meeting}','${ids.position}','${ids.person}','confirmed');`);
  baseline = await snap(w.db);
});
afterAll(async () => await w.db.close());

describe("ensayo de actualización por etapa (datos de antes de E12)", () => {
  it("el punto de partida tiene lo que hay que preservar", () => {
    for (const t of [
      "memberships",
      "meetings",
      "assignments",
      "assignment_events",
    ])
      expect(baseline[t].size, t).toBeGreaterThan(0);
    expect(
      [...baseline.meetings.values()].some((v) => v.startsWith("published")),
    ).toBe(true);
  });

  let beforeLast: Blob | File | null = null;
  for (const [stage, from, to] of STAGES)
    it(`${stage}: aplica sola y conserva IDs, membresías, asignaciones, historial y publicado/borrador`, async () => {
      if (stage === "E21") beforeLast = await w.db.dumpDataDir("none");
      await apply(w.db, from, to);
      expect(lost(baseline, await snap(w.db))).toEqual([]);
    });

  it("lo que el runbook dice que cambia, cambió", async () => {
    const q = async (sql: string) => (await w.db.query(sql)).rows;
    // E16: las firmas de dos argumentos se reemplazan por una con parámetro final opcional
    expect(
      await q(
        `select pg_get_function_identity_arguments(oid) a from pg_proc where proname in ('submit_my_team_requests','create_member_link') and pronamespace='public'::regnamespace`,
      ),
    ).toHaveLength(2);
    // E17: sin política de borrado de nómina; estado deleted
    expect(
      await q(
        `select 1 from pg_policies where tablename='team_memberships' and policyname='delete_rows'`,
      ),
    ).toEqual([]);
    expect(
      await q(
        `select 1 from unnest(enum_range(null::public.member_status)) v where v::text='deleted'`,
      ),
    ).toHaveLength(1);
    // tipos de aviso que no se pueden quitar
    const kinds = (
      await q(
        `select unnest(enum_range(null::public.assignment_notice_kind))::text k`,
      )
    ).map((r) => (r as { k: string }).k);
    for (const k of [
      "meeting_closed",
      "live_interrupted",
      "task_cancelled",
      "lyrics_updated",
    ])
      expect(kinds).toContain(k);
  });

  it("restaurar la copia previa a E21 deja los datos de antes y sin las funciones de E21", async () => {
    // lo que E21 escribe al usarse: una cancelación con su fecha
    await w.as(
      U.admin,
      `select public.cancel_editor_meeting('${ids.draftMeeting}',1)`,
    );
    const stamped = await w.db.query(
      `select cancelled_at from public.meetings where id='${ids.draftMeeting}' and cancelled_at is not null`,
    );
    expect(stamped.rows).toHaveLength(1);
    const restored = new PGlite({ loadDataDir: beforeLast as Blob });
    try {
      expect(lost(baseline, await snap(restored))).toEqual([]);
      const fn = await restored.query(
        `select 1 from pg_proc where proname in ('action_history','expire_operational_notices')`,
      );
      expect(fn.rows).toEqual([]);
      const col = await restored.query(
        `select 1 from information_schema.columns where table_name='meetings' and column_name='cancelled_at'`,
      );
      expect(col.rows).toEqual([]);
      const state = await restored.query<{ status: string }>(
        `select status::text from public.meetings where id='${ids.draftMeeting}'`,
      );
      expect(state.rows[0].status).toBe("draft");
    } finally {
      await restored.close();
    }
  });
});
