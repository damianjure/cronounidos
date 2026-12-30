import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// V2 etapa 9 — predicador oculto. Un único lugar (message_preachers), nombre
// visible solo para Administración, Responsable de Programa y Pastor.
// Texto testigo como nombre.
const WITNESS = "TESTIGO-PREDICADOR";
const FIRST = "20261118130000";
const mmResp = 14,
  mmCollab = 15;
let w: World;
let msg: string;
const preacherPerson = id(900);
type Row = {
  messageId: string;
  name: string | null;
  personId: string | null;
  hidden: boolean;
};
const rows = async (n: number | null) =>
  (
    (await w.as(n, `select public.message_preachers('${org}') as r`))
      .rows[0] as { r: Row[] }
  ).r;
const setP = (
  n: number | null,
  person: string | null,
  hidden: boolean | null,
) =>
  w.as(
    n,
    `select public.set_message_preacher('${msg}',${person ? `'${person}'` : "null"},${hidden === null ? "null" : hidden})`,
  );

describe("migración de datos: sin pérdida", () => {
  it("cada predicador de `messages` pasa a message_preachers y la columna se retira", async () => {
    const old = await World.create(0, FIRST);
    const ids = [id(901), id(902), id(903)];
    await old.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${id(911)}','${org}','A','x'),('${id(912)}','${org}','B','y');
       insert into public.messages(id,org_id,title,preacher_person_id) values('${ids[0]}','${org}','M1','${id(911)}'),('${ids[1]}','${org}','M2','${id(912)}'),('${ids[2]}','${org}','M3',null)`,
    );
    const before = (
      await old.db.query<{ m: string; p: string }>(
        `select id m, preacher_person_id p from public.messages where preacher_person_id is not null order by 1`,
      )
    ).rows;
    expect(before).toHaveLength(2);
    await old.applyFrom(FIRST);
    const after = (
      await old.db.query<{ m: string; p: string }>(
        `select message_id m, person_id p from public.message_preachers order by 1`,
      )
    ).rows;
    expect(after).toEqual(before);
    expect(
      (
        await old.db.query(
          `select 1 from information_schema.columns where table_name='messages' and column_name='preacher_person_id'`,
        )
      ).rows,
    ).toHaveLength(0);
    expect(
      (
        await old.db.query<{ c: number }>(
          `select count(*)::int c from public.messages`,
        )
      ).rows[0].c,
    ).toBe(3);
    await old.db.close();
    // Reconstruye la base con todas las migraciones: sola tarda ~21 s y con la
    // máquina cargada pasa los 30 s del límite global.
  }, 90_000);
});

beforeAll(async () => {
  w = await World.create(2);
  await w.save(U.programResp, null, [
    { team: w.teams.program, level: "responsible" },
  ]);
  await w.save(U.programCollab, null, [
    { team: w.teams.program, level: "collaborator" },
  ]);
  await w.save(U.soundResp, null, [
    { team: w.teams.sound, level: "responsible" },
  ]);
  await w.save(U.musicResp, null, [
    { team: w.teams.music, level: "responsible" },
  ]);
  await w.save(mmResp, null, [
    { team: w.teams.multimedia, level: "responsible" },
  ]);
  await w.save(mmCollab, null, [
    { team: w.teams.multimedia, level: "collaborator" },
  ]);
  await w.save(U.pastor, "consulta", []);
  msg = id(950);
  await w.db.exec(
    `insert into public.people(id,org_id,first_name,last_name) values('${preacherPerson}','${org}','${WITNESS}','Z');
     insert into public.messages(id,org_id,title) values('${msg}','${org}','Mensaje del domingo')`,
  );
  await setP(U.admin, preacherPerson, false);
});
afterAll(async () => await w.db.close());

describe("quién ve el nombre oculto", () => {
  it("sin ocultar, lo ve quien lee el contenido del mensaje", async () => {
    const r = (await rows(U.programResp)).find((x) => x.messageId === msg)!;
    expect(r.hidden).toBe(false);
    expect(r.name).toContain(WITNESS);
  });
  it("el Responsable de Multimedia no tiene los controles del predicador", async () => {
    const c = (
      (await w.as(mmResp, `select public.preacher_controls('${org}') as c`))
        .rows[0] as { c: { canSee: boolean; canHide: boolean } }
    ).c;
    expect(c).toEqual({ canSee: false, canHide: false });
  });
  it("oculto: lo ven Administración, Responsable de Programa y Pastor", async () => {
    await setP(U.admin, null, true);
    for (const u of [U.admin, U.programResp, U.pastor]) {
      const r = (await rows(u)).find((x) => x.messageId === msg)!;
      expect(r.hidden, `u${u}`).toBe(true);
      expect(r.name, `u${u}`).toContain(WITNESS);
    }
  });
  it("oculto: no lo ven Responsable de Multimedia (decisión 10/12/2026), Responsable de Sonido, Integrante de Multimedia, Música, Integrante de Programa, sin rol ni anon", async () => {
    for (const u of [
      mmResp,
      U.soundResp,
      mmCollab,
      U.musicResp,
      U.programCollab,
      U.plain,
      U.viewer,
    ]) {
      const out = JSON.stringify(await rows(u));
      expect(out, `u${u}`).not.toContain(WITNESS);
      expect(out, `u${u}`).not.toContain(preacherPerson);
    }
    await expect(rows(null)).rejects.toThrow();
  });
  it("varios accesos: Integrante de Multimedia + Pastor lo ve por Pastor", async () => {
    await w.save(mmCollab, "consulta", [
      { team: w.teams.multimedia, level: "collaborator" },
    ]);
    expect(JSON.stringify(await rows(mmCollab))).toContain(WITNESS);
    await w.db.exec(
      `delete from public.pastor_access where user_id='${id(mmCollab)}'`,
    );
    expect(JSON.stringify(await rows(mmCollab))).not.toContain(WITNESS);
  });
  it("la organización ajena no lo ve", async () => {
    const r = await w
      .as(U.foreignAdmin, `select public.message_preachers('${org}') as r`)
      .catch(() => null);
    expect(JSON.stringify(r?.rows ?? [])).not.toContain(WITNESS);
  });
});

describe("quién oculta o cambia", () => {
  it("solo Administración y Responsable de Programa cambian lo oculto", async () => {
    for (const u of [
      U.pastor,
      mmResp,
      U.soundResp,
      U.programCollab,
      U.plain,
      null,
    ])
      await expect(setP(u, null, false), `u${u}`).rejects.toThrow();
    await setP(U.programResp, null, false);
    await setP(U.programResp, null, true);
    await setP(U.admin, null, true);
  });
  // Siete ajustes de roles (30/12/2026): quien no ve el nombre no lo reemplaza.
  it("con el nombre oculto, solo lo cambia quien lo ve; a la vista, quien planifica", async () => {
    await expect(setP(U.plain, preacherPerson, null)).rejects.toThrow();
    await expect(setP(U.programCollab, preacherPerson, null)).rejects.toThrow(
      /Forbidden/,
    );
    await setP(U.programResp, preacherPerson, null);
    expect(
      (await rows(U.programResp)).find((x) => x.messageId === msg)!.hidden,
    ).toBe(true);
    await setP(U.admin, null, false);
    await setP(U.programCollab, preacherPerson, null);
    await setP(U.admin, null, true);
  });
  it("una persona de otra organización no se acepta", async () => {
    await expect(setP(U.admin, id(77777), null)).rejects.toThrow();
  });
});

describe("ninguna otra vía lee el nombre", () => {
  it("las tablas no se leen directo y `messages` ya no lleva el nombre", async () => {
    await expect(
      w.as(U.admin, `select * from public.message_preachers`),
    ).rejects.toThrow();
    for (const u of [U.admin, U.programResp, U.plain]) {
      const t = await w.as(u, `select to_jsonb(m) j from public.messages m`);
      expect(JSON.stringify(t.rows)).not.toContain(WITNESS);
      expect(JSON.stringify(t.rows)).not.toContain(preacherPerson);
    }
  });
  it("el nombre no aparece en avisos ni en ninguna tabla de notificaciones", async () => {
    await setP(U.admin, preacherPerson, true);
    for (const t of ["assignment_notifications", "personal_notifications"]) {
      const r = await w.db
        .query(`select to_jsonb(x) j from public.${t} x`)
        .catch(() => ({ rows: [] }));
      expect(JSON.stringify(r.rows)).not.toContain(WITNESS);
    }
  });
});

describe("limpiar, ocultar sin persona y equipos inactivos", () => {
  it("p_clear quita la persona pero conserva la fila si sigue oculto", async () => {
    await w.as(
      U.admin,
      `select public.set_message_preacher('${msg}',null,true,true)`,
    );
    const r = (await rows(U.admin)).find((x) => x.messageId === msg)!;
    expect(r.hidden).toBe(true);
    expect(r.personId).toBeNull();
    expect(r.name).toBeNull();
    await w.as(
      U.admin,
      `select public.set_message_preacher('${msg}',null,false,true)`,
    );
    expect(
      (await rows(U.admin)).find((x) => x.messageId === msg),
    ).toBeUndefined();
    await setP(U.admin, preacherPerson, true);
  });
  it("un Responsable de Multimedia de un equipo inactivo ya no lo ve", async () => {
    await w.db.exec(
      `update public.teams set active=false where id='${w.teams.multimedia}'`,
    );
    expect(JSON.stringify(await rows(mmResp))).not.toContain(WITNESS);
    await w.db.exec(
      `update public.teams set active=true where id='${w.teams.multimedia}'`,
    );
  });
  it("un mensaje de otra organización no aparece al consultar la propia", async () => {
    const other = id(960);
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${id(961)}','${id(101)}','AJENO-${WITNESS}','Q');
       insert into public.messages(id,org_id,title) values('${other}','${id(101)}','Ajeno');
       insert into public.message_preachers(message_id,org_id,person_id) values('${other}','${id(101)}','${id(961)}')`,
    );
    expect(JSON.stringify(await rows(U.admin))).not.toContain("AJENO");
  });
});

describe("el catálogo de mensajes sigue igual", () => {
  it("quien planifica crea y edita títulos sin tocar al predicador", async () => {
    await w.as(
      U.programResp,
      `update public.messages set title='Otro título' where id='${msg}'`,
    );
    const t = await w.as(
      U.programResp,
      `select title from public.messages where id='${msg}'`,
    );
    expect(t.rows[0].title).toBe("Otro título");
    expect(JSON.stringify(await rows(U.programResp))).toContain(WITNESS);
  });
});
