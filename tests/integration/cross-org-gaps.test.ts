import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { actor, createSeededDb, id, ids } from "./support/e20-db";

// Huecos del inventario de seguridad (30/11/2026): datos privados de personas y
// funciones que cambian quién manda en un equipo. Cada negativa se compara con
// un control positivo, para que un rechazo no pueda ser un argumento mal armado.
let db: PGlite;
let as: ReturnType<typeof actor>["as"];
let outcome: ReturnType<typeof actor>["outcome"];
const ADMIN = 1,
  RESP_SONIDO = 5,
  RESP_ALABANZA = 9,
  FOREIGN = 7;
const { org, ana, sonido, alabanza } = ids;

const count = async (sql: string) =>
  Number((await db.query<{ n: string }>(sql)).rows[0].n);

beforeAll(async () => {
  db = await createSeededDb();
  ({ as, outcome } = actor(db));
});
afterAll(async () => await db.close());

describe("datos privados de una persona (nota y cumpleaños)", () => {
  it("control: Administración guarda la nota y el cumpleaños de su iglesia", async () => {
    expect(
      await outcome(
        ADMIN,
        `select public.set_person_note_guarded('${org}','${ana}','Prefiere sentarse adelante',null)`,
      ),
    ).toBe("ALLOWED");
    expect(
      await outcome(
        ADMIN,
        `select public.set_person_birthday_guarded('${org}','${ana}',14,3,null,null,null,null)`,
      ),
    ).toBe("ALLOWED");
    expect(await count(`select count(*) n from public.person_notes`)).toBe(1);
    expect(await count(`select count(*) n from public.person_birthdays`)).toBe(
      1,
    );
  });

  it("alguien de otra iglesia no las lee ni por la tabla ni por la función", async () => {
    const notes = await as(FOREIGN, `select note from public.person_notes`);
    const days = await as(FOREIGN, `select day from public.person_birthdays`);
    expect(notes.rows).toEqual([]);
    expect(days.rows).toEqual([]);
  });

  it("alguien de otra iglesia no puede guardar ni pisar la nota ni el cumpleaños", async () => {
    for (const sql of [
      `select public.set_person_note_guarded('${org}','${ana}','Pisada','Prefiere sentarse adelante')`,
      `select public.set_person_birthday_guarded('${org}','${ana}',1,1,null,14,3,null)`,
    ])
      expect(await outcome(FOREIGN, sql)).toMatch(/Forbidden/);
    const kept = await db.query<{ note: string }>(
      `select note from public.person_notes`,
    );
    expect(kept.rows).toEqual([{ note: "Prefiere sentarse adelante" }]);
    const day = await db.query<{ day: number }>(
      `select day from public.person_birthdays`,
    );
    expect(day.rows).toEqual([{ day: 14 }]);
  });

  it("una cuenta sin sesión no puede guardar", async () => {
    expect(
      await outcome(
        null,
        `select public.set_person_note_guarded('${org}','${ana}','Anónima','Prefiere sentarse adelante')`,
      ),
    ).toMatch(/permission denied|Forbidden/i);
  });
});

describe("quién manda en un equipo", () => {
  const teamFlag = async (team: string) =>
    (
      await db.query<{ f: boolean }>(
        `select program_managed f from public.teams where id='${team}'`,
      )
    ).rows[0].f;

  it("control: Administración autoriza a Programa a gestionar un equipo", async () => {
    expect(
      await outcome(
        ADMIN,
        `select public.authorize_program_team('${sonido}', true)`,
      ),
    ).toBe("ALLOWED");
    expect(await teamFlag(sonido)).toBe(true);
    await as(ADMIN, `select public.authorize_program_team('${sonido}', false)`);
    expect(await teamFlag(sonido)).toBe(false);
  });

  it("otra iglesia y un Responsable de otro equipo no pueden autorizarlo", async () => {
    for (const user of [FOREIGN, RESP_SONIDO, RESP_ALABANZA])
      expect(
        await outcome(
          user,
          `select public.authorize_program_team('${sonido}', true)`,
        ),
      ).toMatch(/Forbidden/);
    expect(await teamFlag(sonido)).toBe(false);
  });

  it("nadie fuera de Administración cambia los Responsables de un equipo", async () => {
    const before = await count(
      `select count(*) n from public.permission_grants where team_id='${sonido}'`,
    );
    for (const user of [FOREIGN, RESP_ALABANZA, RESP_SONIDO])
      expect(
        await outcome(
          user,
          `select public.set_team_responsible('${sonido}','${id(4)}', true)`,
        ),
      ).toMatch(/Forbidden/);
    expect(
      await count(
        `select count(*) n from public.permission_grants where team_id='${sonido}'`,
      ),
    ).toBe(before);
  });

  it("cargar una tarea en un área se rechaza por permiso y no deja nada guardado", async () => {
    const call = (user: number, team: string) =>
      outcome(
        user,
        `select public.save_area_task('${ids.meeting}','${team}',null,'Tarea ajena',null,false,'[]'::jsonb,null)`,
      );
    // Control: Administración sí puede, así que los rechazos de abajo son por
    // permiso y no por un argumento mal armado.
    expect(await call(ADMIN, sonido)).toBe("ALLOWED");
    expect(await count(`select count(*) n from public.area_tasks`)).toBe(1);
    for (const user of [FOREIGN, 8, 3])
      expect(await call(user, sonido)).toMatch(/Forbidden/);
    expect(await count(`select count(*) n from public.area_tasks`)).toBe(1);
  });
});

// Funciones que escriben datos: alguien de otra iglesia, con ids reales de la
// iglesia A, recibe «Forbidden». El control es quien sí puede, con la MISMA
// llamada: si a esa persona no le responde «Forbidden», el argumento llegó más
// allá del chequeo de permiso y el rechazo de la otra iglesia es por permiso.
describe("funciones que escriben: otra iglesia no entra", () => {
  const M = ids.meeting;
  const asg = id(991);
  beforeAll(async () => {
    // Una asignación real en la reunión del fixture: puesto y asignación de Ana.
    await db.exec(
      `insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(990)}','${org}','${M}','${sonido}','${ids.role}','critical',1);
       insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id) values('${asg}','${org}','${M}','${id(990)}','${ana}','${sonido}','${ids.role}')`,
    );
  });
  // [nombre, llamada, quién la puede hacer (por defecto Administración)]
  const cases: [string, () => string, number?][] = [
    [
      "queue_unattached_resource_file",
      () => `select public.queue_unattached_resource_file('${org}','x/y.pdf')`,
    ],
    [
      "resend_availability",
      () => `select public.resend_availability('${sonido}',current_date+10)`,
    ],
    [
      "retry_availability_link",
      () => `select * from public.retry_availability_link('${M}')`,
    ],
    [
      "mark_lyrics_reviewed",
      () => `select public.mark_lyrics_reviewed('${M}','${id(999)}','manual')`,
    ],
    [
      "set_assignment_note",
      () => `select public.set_assignment_note('${asg}','Nota ajena')`,
    ],
    [
      "request_swap",
      () => `select public.request_swap('${asg}','${ids.beto}',null)`,
      4,
    ],
    [
      "request_live_replacement",
      () => `select public.request_live_replacement('${asg}','x')`,
    ],
    [
      "save_advance_repertoire",
      () =>
        `select public.save_advance_repertoire('${org}','music',current_date+30,null,'[]'::jsonb,null)`,
    ],
    [
      "submit_meeting_for_review",
      () => `select public.submit_meeting_for_review('${M}',0)`,
    ],
    [
      "return_meeting_review",
      () => `select public.return_meeting_review('${M}','motivo')`,
    ],
    [
      "save_member_access_checked",
      () =>
        `select public.save_member_access_checked('${org}','${id(2)}',null,null,'[]'::jsonb,false,'{}'::jsonb)`,
    ],
    ["preacher_controls", () => `select public.preacher_controls('${org}')`],
    [
      "set_live_substitute",
      () => `select public.set_live_substitute('${M}','${id(4)}')`,
    ],
  ];
  it.each(cases)("%s", async (_name, sql, controlUser = ADMIN) => {
    const foreign = await outcome(FOREIGN, sql());
    const control = await outcome(controlUser, sql());
    expect(foreign).toMatch(/Forbidden/);
    expect(control).not.toMatch(/Forbidden/);
  });
});

describe("avisos de pérdida de control en vivo", () => {
  it("dismiss_live_control_loss solo cierra los avisos de quien llama", async () => {
    await db.exec(
      `insert into private.live_control_loss(id,meeting_id,user_id,reason) values('${id(980)}','${ids.meeting}','${id(1)}','faculty')`,
    );
    // Alguien de otra iglesia (y cualquiera) la llama sobre esa reunión: no es un
    // error, pero no toca la fila ajena.
    await as(
      FOREIGN,
      `select public.dismiss_live_control_loss('${ids.meeting}')`,
    );
    const still = await db.query<{ d: string | null }>(
      `select dismissed_at d from private.live_control_loss where id='${id(980)}'`,
    );
    expect(still.rows[0].d).toBeNull();
    // Control: el dueño del aviso sí lo cierra.
    await as(
      ADMIN,
      `select public.dismiss_live_control_loss('${ids.meeting}')`,
    );
    const closed = await db.query<{ d: string | null }>(
      `select dismissed_at d from private.live_control_loss where id='${id(980)}'`,
    );
    expect(closed.rows[0].d).not.toBeNull();
  });
});

// Tablas operativas sin test de otra iglesia. Se siembra una fila de la iglesia A
// con claves foráneas apagadas (solo para la siembra); el control es que la fila
// existe, y la otra iglesia no la ve ni puede borrarla.
describe("tablas operativas: otra iglesia no ve ni borra", () => {
  const tables = [
    "area_task_handoffs",
    "assignment_conflict_exceptions",
    "block_announcements",
    "directory_create_receipts",
    "first_steps_dismissals",
    "live_replacements",
    "swap_requests",
    "team_primary_functions",
  ];
  // Valores propios donde la siembra genérica no cumple una restricción.
  const override: Record<string, Record<string, string>> = {
    assignment_conflict_exceptions: {
      justification: "'Justificación válida'",
      assignment_2_id: `'${id(969)}'`,
    },
    live_replacements: { prior_status: "'pending'" },
  };
  const seed = async (t: string, n: number) => {
    const cols = await db.query<{
      column_name: string;
      data_type: string;
      is_nullable: string;
      column_default: string | null;
    }>(
      `select column_name,data_type,is_nullable,column_default from information_schema.columns where table_schema='public' and table_name='${t}' order by ordinal_position`,
    );
    const names: string[] = [];
    const vals: string[] = [];
    for (const c of cols.rows) {
      const needs = c.is_nullable === "NO" && c.column_default === null;
      if (!needs && c.column_name !== "org_id") continue;
      names.push(c.column_name);
      vals.push(
        override[t]?.[c.column_name] ??
          (c.column_name === "org_id"
            ? `'${org}'`
            : c.data_type === "uuid"
              ? `'${id(960 + n)}'`
              : c.data_type === "boolean"
                ? "false"
                : /int|numeric/.test(c.data_type)
                  ? "1"
                  : c.data_type.startsWith("timestamp")
                    ? "now()"
                    : c.data_type === "date"
                      ? "current_date"
                      : /json/.test(c.data_type)
                        ? "'{}'::jsonb"
                        : "'x'"),
      );
    }
    await db.exec(
      `set session_replication_role = replica; insert into public.${t}(${names.join(",")}) values(${vals.join(",")}); set session_replication_role = origin`,
    );
  };
  it.each(tables.map((t, n) => [t, n] as const))("%s", async (t, n) => {
    await seed(t, n);
    // Control: la fila existe.
    expect(await count(`select count(*) n from public.${t}`)).toBeGreaterThan(
      0,
    );
    const before = await count(`select count(*) n from public.${t}`);
    const seen = await as(FOREIGN, `select 1 from public.${t}`).then(
      (r) => r.rows.length,
      () => 0, // sin permiso sobre la tabla también es un rechazo
    );
    expect(seen).toBe(0);
    await as(FOREIGN, `delete from public.${t}`).catch(() => undefined);
    expect(await count(`select count(*) n from public.${t}`)).toBe(before);
  });
});

// Funciones de equipo que faltaban. Misma regla de control: la otra iglesia no
// obtiene nada (error «Forbidden», sin filas o un «no»), y quien sí puede, con la
// MISMA llamada, no recibe «Forbidden».
describe("funciones de equipo: otra iglesia no obtiene nada", () => {
  const M = ids.meeting;
  const nothing = async (user: number, sql: string) => {
    try {
      const r = await as(user, sql);
      const v = r.rows.length === 1 ? Object.values(r.rows[0])[0] : null;
      const empty =
        r.rows.length === 0 ||
        v === false ||
        (v !== null &&
          typeof v === "object" &&
          JSON.stringify(v).replace(/[\[\]{}\s,]/g, "") === "");
      return { forbidden: false, empty, rows: r.rows.length, err: "" };
    } catch (e) {
      return {
        forbidden: /Forbidden/.test((e as Error).message),
        empty: false,
        rows: -1,
        err: (e as Error).message,
      };
    }
  };
  const cases: [string, string][] = [
    ["can_staff_meeting", `select public.can_staff_meeting('${M}')`],
    ["get_draft_snapshot", `select public.get_draft_snapshot('${M}')`],
    ["list_area_team", `select * from public.list_area_team('${sonido}')`],
    [
      "team_askable_people",
      `select * from public.team_askable_people('${sonido}')`,
    ],
    [
      "qr_invite_options",
      `select * from public.qr_invite_options('${org}','${sonido}')`,
    ],
    [
      "set_area_state",
      `select public.set_area_state('${M}','${sonido}','ready')`,
    ],
    [
      "create_qr_link",
      `select public.create_qr_link('${org}','${sonido}','collaborator')`,
    ],
  ];
  it.each(cases)("%s", async (_name, sql) => {
    const foreign = await nothing(FOREIGN, sql);
    expect(foreign.forbidden || foreign.empty).toBe(true);
    const control = await nothing(ADMIN, sql);
    // El control debe responder con algo: una lista vacía no distingue permiso de
    // un argumento sin datos.
    expect(control).toMatchObject({ forbidden: false, empty: false });
    expect(control.rows).not.toBe(-1);
  });
});
