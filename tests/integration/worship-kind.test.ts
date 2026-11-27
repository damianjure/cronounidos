import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Alabanza (S2, S6): el tipo propio de la actividad se reconoce por
// public.block_types.kind = 'worship' (único por iglesia) y no por el título ni
// por meeting_blocks.kind —el editor reinserta cada bloque en cada guardado sin
// ese campo—. El aviso «alabanza habilitada» suma su valor al enum de avisos en
// un archivo propio porque el valor no se puede usar en la transacción que lo
// agrega. Las dos migraciones son aditivas: no tocan filas, políticas ni grants.
let w: World;
const meeting = id(300),
  rev = id(310),
  block = id(320),
  blockKey = id(321);
const worship = id(500),
  plain = id(501);
const mm = 14; // a Multimedia ficticia: destinataria del aviso

const sql = (value: string) => `'${value.replaceAll("'", "''")}'`;

type Snap = {
  meetingId: string;
  version: number;
  revisionId: string;
  metadata: Record<string, unknown>;
  blocks: { id: string; blockTypeId: string | null }[];
};
const snapshot = async (u: number): Promise<Snap> =>
  (
    await w.as<{ r: Snap }>(
      u,
      `select public.get_editor_snapshot('${meeting}') r`,
    )
  ).rows[0].r;
const save = async (u: number, s: Snap): Promise<Snap> =>
  (
    await w.as<{ r: Snap }>(
      u,
      `select public.save_editor_snapshot('${meeting}',${s.version},${sql(JSON.stringify(s.metadata))}::jsonb,${sql(JSON.stringify(s.blocks))}::jsonb) r`,
    )
  ).rows[0].r;
const kinds = async () =>
  (
    await w.db.query<{ id: string; kind: string | null }>(
      `select id, kind from public.block_types where org_id = '${org}' order by id`,
    )
  ).rows;
const addType = (u: number | null, name: string, kind: string | null) =>
  w.as(
    u,
    `insert into public.block_types(org_id,name,kind) values('${org}',${sql(name)},${kind === null ? "null" : sql(kind)}) returning id`,
  );

beforeAll(async () => {
  w = await World.create(1);
  // Quien planifica (y no solo Administración) usa el tipo propio.
  await w.save(U.programResp, null, [
    { team: w.teams.program, level: "responsible" },
  ]);
  await w.db.exec(`
insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Domingo ficticio',current_date+6,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${rev}','${org}','${meeting}',1,'${id(U.admin)}',now()+interval '6 days','Domingo ficticio',current_date+6,'10:00');
update public.meetings set draft_revision_id='${rev}' where id='${meeting}';
insert into public.block_types(id,org_id,name,kind) values('${worship}','${org}','Alabanza','worship'),('${plain}','${org}','Predicación',null);
insert into public.meeting_blocks(id,org_id,revision_id,block_type_id,sort_order,name,duration_seconds,client_key) values('${block}','${org}','${rev}','${worship}',0,'Alabanza',1200,'${blockKey}');`);
});
afterAll(async () => await w.db.close());

describe("el aviso «alabanza habilitada»", () => {
  it("el valor del enum existe y un aviso de ese tipo se guarda y se lee", async () => {
    const labels = (
      await w.db.query<{ l: string }>(
        `select enumlabel l from pg_enum where enumtypid = 'public.assignment_notice_kind'::regtype order by enumsortorder`,
      )
    ).rows.map((r) => r.l);
    expect(labels).toContain("alabanza_habilitada");
    // Los valores anteriores siguen ahí: la migración solo suma.
    expect(labels).toEqual(
      expect.arrayContaining(["assigned", "removed", "repertoire_shared"]),
    );
    await w.db.exec(
      `insert into public.assignment_notifications(org_id,user_id,meeting_id,kind,payload_json) values('${org}','${id(mm)}','${meeting}','alabanza_habilitada','{"title":"Domingo ficticio"}')`,
    );
    const rows = await w.as<{ k: string }>(
      mm,
      `select kind::text k from public.assignment_notifications where user_id='${id(mm)}'`,
    );
    expect(rows.rows).toEqual([{ k: "alabanza_habilitada" }]);
  });
});

describe("block_types.kind: el tipo propio de Alabanza", () => {
  it("acepta 'worship' una vez por iglesia y rechaza la segunda", async () => {
    // El tipo de beforeAll se ve por el camino de quien planifica: el valor
    // entra y se lee; el índice parcial impide el segundo.
    expect(
      (
        await w.as<{ id: string }>(
          U.programResp,
          `select id from public.block_types where kind = 'worship'`,
        )
      ).rows,
    ).toEqual([{ id: worship }]);
    await expect(
      addType(U.programResp, "Alabanza 2", "worship"),
    ).rejects.toThrow(/duplicate key|unique/i);
    expect((await kinds()).filter((r) => r.kind === "worship")).toEqual([
      { id: worship, kind: "worship" },
    ]);
  });

  it("rechaza cualquier otro valor y no deja rastro", async () => {
    for (const bad of ["adoracion", "Worship", "worship ", "alabanza"])
      await expect(addType(U.programResp, "Otra", bad)).rejects.toThrow(
        /block_types_kind_check|violates check/i,
      );
    expect((await kinds()).every((r) => r.kind !== "adoracion")).toBe(true);
  });

  it("deja intactos los tipos sin kind, que pueden repetirse", async () => {
    await addType(U.programResp, "Avisos", null);
    await addType(U.programResp, "Otra predicación", null);
    const stored = await kinds();
    expect(stored.filter((r) => r.kind === null)).toHaveLength(3);
    expect(stored).toEqual(
      expect.arrayContaining([
        { id: plain, kind: null },
        { id: worship, kind: "worship" },
      ]),
    );
  });

  it("cada iglesia tiene el suyo: el índice es por org", async () => {
    const foreign = (
      await w.as<{ id: string }>(
        U.foreignAdmin,
        `insert into public.block_types(org_id,name,kind) values('${id(101)}','Alabanza','worship') returning id`,
      )
    ).rows[0].id;
    expect(foreign).toBeTruthy();
  });

  it("quien no planifica ni lo lee ni lo escribe", async () => {
    await expect(addType(U.plain, "Intento", "worship")).rejects.toThrow(
      /violates row-level security/i,
    );
    expect(
      (await w.as(U.plain, `select id from public.block_types`)).rows,
    ).toEqual([]);
  });
});

describe("el editor no pierde el tipo al guardar", () => {
  it("dos guardados reinsertan el bloque y el tipo sigue siendo 'worship'", async () => {
    let s = await snapshot(U.admin);
    expect(s.blocks[0].blockTypeId).toBe(worship);
    s = await save(U.admin, s);
    s = await save(U.admin, s);
    // El editor guardó dos veces: el bloque es otro y sigue siendo del tipo propio.
    expect(s.blocks[0].blockTypeId).toBe(worship);
    expect(s.blocks[0].id).not.toBe(block);
    expect((await kinds()).find((r) => r.id === worship)).toEqual({
      id: worship,
      kind: "worship",
    });
    // Y el bloque guardado realmente apunta a ese tipo.
    const rows = (
      await w.db.query<{ b: string }>(
        `select block_type_id b from public.meeting_blocks where revision_id='${s.revisionId}'`,
      )
    ).rows;
    expect(rows).toEqual([{ b: worship }]);
  });
});
