import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { actor, createSeededDb, id, ids } from "./support/e20-db";

// Segunda tanda del inventario de seguridad (30/11/2026): diez funciones que
// trabajan sobre ensayos, tareas, adelantos de repertorio, bloques y reemplazos
// en vivo. Alguien que administra OTRA iglesia no debe entrar a ninguna. Cada
// rechazo va junto a la misma llamada hecha por alguien que sí puede, para que
// un rechazo no pueda ser un argumento mal armado.
let db: PGlite;
let as: ReturnType<typeof actor>["as"];
let outcome: ReturnType<typeof actor>["outcome"];
const ADMIN = 1,
  PROGRAMA = 2,
  FOREIGN = 7;
const { org, otherOrg, sonido, alabanza, role, ana, cris } = ids;
const M = ids.meeting,
  M2 = ids.meeting2,
  programa = id(203),
  ensayo = id(302),
  rev = id(310),
  rev2 = id(311),
  blockKey = id(321),
  adv = id(350),
  position = id(360),
  assignment = id(361),
  request = id(370),
  task = id(380);

const one = async <T>(sql: string) =>
  (await db.query<Record<string, T>>(sql)).rows[0];
const value = async <T>(sql: string) => Object.values(await one<T>(sql))[0];

beforeAll(async () => {
  db = await createSeededDb();
  ({ as, outcome } = actor(db));
  // Quien llama desde la otra iglesia es Administración ahí: tiene todos los
  // permisos, pero solo en su propia iglesia.
  await db.exec(`
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${otherOrg}','${id(FOREIGN)}','administer',null);
insert into public.teams(id,org_id,name,area_key) values('${programa}','${org}','Programa','program');
insert into public.area_roles(org_id,user_id,team_id,level) values('${org}','${id(PROGRAMA)}','${programa}','responsible'),('${org}','${id(9)}','${alabanza}','responsible');
insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id) values('${ensayo}','${org}','Ensayo ficticio',current_date+11,'19:00','${sonido}');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values
('${rev}','${org}','${M}',1,'${id(3)}',now()+interval '10 days','Domingo ficticio',current_date+10,'10:00'),
('${rev2}','${org}','${M2}',1,'${id(3)}',now()+interval '12 days','Martes ficticio',current_date+12,'20:00');
insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key) values
('${id(320)}','${org}','${rev}',0,'Alabanza',1200,'${blockKey}'),
('${id(322)}','${org}','${rev2}',0,'Alabanza',1200,'${id(323)}');
update public.meetings set draft_revision_id='${rev}' where id='${M}';
update public.meetings set draft_revision_id='${rev2}' where id='${M2}';
insert into public.songs(id,org_id,title) values('${id(340)}','${org}','Canción ficticia');
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${position}','${org}','${M}','${sonido}','${role}','critical',1);
insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id,status,responded_at) values('${assignment}','${org}','${M}','${position}','${ana}','${sonido}','${role}','confirmed',now());
insert into public.area_tasks(id,org_id,meeting_id,team_id,title,required,needs_responsible) values('${task}','${org}','${M}','${sonido}','Probar cables',true,true);
set session_replication_role = replica;
insert into public.advance_repertoires(id,org_id,kind,target_date,items,status,created_by) values('${adv}','${org}','date',current_date+12,'[{"songId":"${id(340)}","key":"G"}]'::jsonb,'choose','${id(ADMIN)}');
set session_replication_role = origin;
`);
});
afterAll(async () => await db.close());

describe("ensayos de un equipo", () => {
  const snapshot = () =>
    `select public.save_rehearsal_snapshot('${ensayo}',(select version from public.meetings where id='${ensayo}'),'${JSON.stringify(
      {
        title: "Ensayo cambiado",
        date: "2030-01-07",
        startLocalTime: "19:00",
        timezone: "America/Argentina/Buenos_Aires",
      },
    )}'::jsonb,'[]'::jsonb)`;

  it("save_rehearsal_snapshot: otra iglesia no guarda; Administración sí", async () => {
    const before = await value<number>(
      `select version from public.meetings where id='${ensayo}'`,
    );
    expect(await outcome(FOREIGN, snapshot())).toMatch(/Forbidden/);
    expect(
      await value(`select version from public.meetings where id='${ensayo}'`),
    ).toBe(before);
    expect(await outcome(ADMIN, snapshot())).toBe("ALLOWED");
  });

  it("invite_team_to_rehearsal: otra iglesia no invita; Administración sí", async () => {
    const call = `select public.invite_team_to_rehearsal('${ensayo}','${alabanza}')`;
    const invitations = `select count(*)::int n from public.rehearsal_invitations`;
    expect(await outcome(FOREIGN, call)).toMatch(/Forbidden/);
    expect(await value(invitations)).toBe(0);
    expect(await outcome(ADMIN, call)).toBe("ALLOWED");
    expect(await value(invitations)).toBe(1);
  });
});

describe("tareas de un área", () => {
  it("propose_area_task: otra iglesia no propone; Responsable de Programa sí", async () => {
    const call = `select public.propose_area_task('${M}','${sonido}','Tarea propuesta',null,false)`;
    const tasks = `select count(*)::int n from public.area_tasks`;
    expect(await outcome(FOREIGN, call)).toMatch(/Forbidden/);
    expect(await value(tasks)).toBe(1);
    expect(await outcome(PROGRAMA, call)).toBe("ALLOWED");
    expect(await value(tasks)).toBe(2);
  });

  it("propose_task_responsible: otra iglesia no propone; Administración sí", async () => {
    const call = `select public.propose_task_responsible('${task}','${ana}')`;
    const handoffs = `select count(*)::int n from public.area_task_handoffs`;
    expect(await outcome(FOREIGN, call)).toMatch(/Forbidden/);
    expect(await value(handoffs)).toBe(0);
    expect(await outcome(ADMIN, call)).toBe("ALLOWED");
    expect(await value(handoffs)).toBe(1);
  });
});

describe("adelanto de repertorio", () => {
  it("choose_advance_meeting: otra iglesia no elige la reunión; Administración sí", async () => {
    const call = `select public.choose_advance_meeting('${adv}','${M2}')`;
    const status = `select status from public.advance_repertoires where id='${adv}'`;
    expect(await outcome(FOREIGN, call)).toMatch(/Forbidden/);
    expect(await value(status)).toBe("choose");
    expect(await outcome(ADMIN, call)).toBe("ALLOWED");
    // Si compartir el material falla, queda «partial»; en ningún caso «choose».
    expect(await value(status)).not.toBe("choose");
  });
});

describe("bloques de una reunión", () => {
  it("list_area_blocks: otra iglesia no ve los bloques; Administración sí", async () => {
    const call = `select public.list_area_blocks('${M}','${sonido}') b`;
    expect(await outcome(FOREIGN, call)).toMatch(/Forbidden/);
    const seen = await as(ADMIN, call);
    expect(JSON.stringify(seen.rows[0].b)).toContain(blockKey);
  });

  it("save_block_indication: otra iglesia no escribe; Administración sí", async () => {
    const call = `select public.save_block_indication('${M}','${blockKey}','${sonido}','Indicación ficticia')`;
    const indications = `select count(*)::int n from public.block_indications`;
    expect(await outcome(FOREIGN, call)).toMatch(/Forbidden/);
    expect(await value(indications)).toBe(0);
    expect(await outcome(ADMIN, call)).toBe("ALLOWED");
    expect(await value(indications)).toBe(1);
  });
});

describe("puestos y reemplazos en vivo", () => {
  it("available_people_for_position: otra iglesia no ve la lista; Programa sí", async () => {
    const call = `select public.available_people_for_position('${position}')`;
    expect(await outcome(FOREIGN, call)).toMatch(/Forbidden/);
    // El puesto está ocupado por Ana: el control llega hasta esa regla, que
    // viene después de la de permisos.
    expect(await outcome(PROGRAMA, call)).toMatch(/Position taken/);
    await db.exec(
      `update public.assignments set status='unavailable' where id='${assignment}'`,
    );
    expect(await outcome(PROGRAMA, call)).toBe("ALLOWED");
    await db.exec(
      `update public.assignments set status='confirmed' where id='${assignment}'`,
    );
  });

  describe("con la reunión en vivo", () => {
    const status = `select status from public.live_replacements where id='${request}'`;
    beforeAll(async () => {
      // Una reunión en vivo corre sobre su versión publicada.
      await db.exec(`
update public.meeting_revisions set published_at=now() where id='${rev}';
update public.meetings set published_revision_id='${rev}' where id='${M}';
insert into public.meeting_live_state(meeting_id,org_id,revision_id,status,started_at,version) values('${M}','${org}','${rev}','running',now(),1);
set session_replication_role = replica;
insert into public.live_replacements(id,org_id,meeting_id,team_id,position_id,assignment_id,original_person_id,prior_status,requested_by,status) values('${request}','${org}','${M}','${sonido}','${position}','${assignment}','${ana}','confirmed','${id(4)}','needed');
set session_replication_role = origin;
`);
    });

    it("propose_live_replacement: otra iglesia no propone; Administración sí", async () => {
      const call = `select public.propose_live_replacement('${request}','${cris}')`;
      expect(await outcome(FOREIGN, call)).toMatch(/Forbidden/);
      expect(await value(status)).toBe("needed");
      expect(await outcome(ADMIN, call)).toBe("ALLOWED");
      expect(await value(status)).toBe("proposed");
    });

    it("record_live_replacement: otra iglesia no lo registra; Administración sí", async () => {
      const call = `select public.record_live_replacement('${request}','${cris}')`;
      expect(await outcome(FOREIGN, call)).toMatch(/Forbidden/);
      expect(await value(status)).toBe("proposed");
      expect(await outcome(ADMIN, call)).toBe("ALLOWED");
      expect(await value(status)).not.toBe("proposed");
    });
  });
});
