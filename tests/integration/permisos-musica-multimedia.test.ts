import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Auditoría de permisos de Música y Multimedia (10/12/2026), hallazgos 3, 4 y 6.
// Cuentas del mundo de pruebas: musicResp / musicCollab = Responsable e Integrante
// de Música; soundResp / soundCollab = Responsable e Integrante de Multimedia.
let w: World;
const run = (by: number, sql: string) => w.as(by, sql);
const faculty = (
  by: number,
  team: string,
  user: number,
  f: string,
  on = true,
) =>
  run(
    by,
    `select public.set_member_faculty('${org}','${team}','${id(user)}','${f}',${on})`,
  );

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.programResp, null, [
    { team: t.program, level: "responsible" },
  ]);
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.save(U.soundResp, null, [
    { team: t.multimedia, level: "responsible" },
  ]);
  await w.save(U.soundCollab, null, [
    { team: t.multimedia, level: "collaborator" },
  ]);
});
afterAll(async () => await w.db.close());

describe("hallazgo 3: la facultad «asignar» alcanza para asignar puestos", () => {
  it("«asignar» trae consultar personas, solo en su equipo", async () => {
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "assign", false);
    expect(await w.can(U.musicCollab, "read_people", w.teams.music)).toBe(
      false,
    );
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "assign");
    expect(await w.can(U.musicCollab, "assign", w.teams.music)).toBe(true);
    expect(await w.can(U.musicCollab, "read_people", w.teams.music)).toBe(true);
    expect(await w.can(U.musicCollab, "read_people", w.teams.sound)).toBe(
      false,
    );
    expect(await w.can(U.musicCollab, "read_people")).toBe(false);
  });

  it("apagar la facultad quita las dos cosas; «confirmar» sola no consulta personas", async () => {
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "assign", false);
    expect(await w.can(U.musicCollab, "assign", w.teams.music)).toBe(false);
    expect(await w.can(U.musicCollab, "read_people", w.teams.music)).toBe(
      false,
    );
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "confirm");
    expect(await w.can(U.musicCollab, "read_people", w.teams.music)).toBe(
      false,
    );
    await faculty(U.musicResp, w.teams.music, U.musicCollab, "confirm", false);
  });

  it("el Integrante de Multimedia con «asignar» pasa la puerta de asignar puestos", async () => {
    await faculty(U.soundResp, w.teams.multimedia, U.soundCollab, "assign");
    expect(await w.can(U.soundCollab, "read_people", w.teams.multimedia)).toBe(
      true,
    );
    expect(await w.can(U.soundCollab, "read_people", w.teams.music)).toBe(
      false,
    );
  });
});

describe("hallazgo 4: el repertorio previo se publica solo por el Responsable", () => {
  const s1 = id(720);
  const items = JSON.stringify([{ songId: s1, key: "G" }]);
  const day = "current_date+60";
  let adv: string;
  beforeAll(async () => {
    await w.db.exec(
      `insert into public.songs(id,org_id,title,artist,lyrics) values('${s1}','${org}','Canción Uno','X','Letra')`,
    );
    adv = (
      await run(
        U.musicResp,
        `select public.save_advance_repertoire('${org}','date',${day},null,'${items}'::jsonb,null) i`,
      )
    ).rows[0].i as string;
  });

  it("un Integrante de Música no lo guarda", async () => {
    await expect(
      run(
        U.musicCollab,
        `select public.save_advance_repertoire('${org}','date',current_date+61,null,'${items}'::jsonb,null)`,
      ),
    ).rejects.toThrow(/Forbidden/);
  });

  it("ni elige reunión ni reintenta el compartido", async () => {
    await expect(
      run(
        U.musicCollab,
        `select public.choose_advance_meeting('${adv}','${id(999)}')`,
      ),
    ).rejects.toThrow(/Forbidden/);
    await expect(
      run(U.musicCollab, `select public.retry_advance_repertoire('${adv}')`),
    ).rejects.toThrow(/Forbidden/);
  });

  it("puede seguir viendo la lista y descartar uno en espera", async () => {
    const list = await run(
      U.musicCollab,
      `select public.list_advance_repertoires('${org}') r`,
    );
    expect(JSON.stringify(list.rows[0].r)).toContain(adv);
    await run(
      U.musicCollab,
      `select public.discard_advance_repertoire('${adv}')`,
    );
  });
});

describe("hallazgo 6: el código de una función solo lo cambia Administración", () => {
  const role = id(730);
  beforeAll(async () => {
    await w.db.exec(
      `insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${w.teams.multimedia}','Letras')`,
    );
  });

  it("el Responsable de Multimedia edita el nombre pero no el código", async () => {
    await run(
      U.soundResp,
      `update public.roles set name='Letras y proyección' where id='${role}'`,
    );
    await expect(
      run(
        U.soundResp,
        `update public.roles set role_code='letras' where id='${role}'`,
      ),
    ).rejects.toThrow(/Forbidden/);
    await expect(
      run(
        U.soundResp,
        `insert into public.roles(org_id,team_id,name,role_code) values('${org}','${w.teams.multimedia}','Otra','otra')`,
      ),
    ).rejects.toThrow(/Forbidden/);
  });

  it("Administración sí; y el Responsable puede crear una función sin código", async () => {
    await run(
      U.admin,
      `update public.roles set role_code='letras' where id='${role}'`,
    );
    await expect(
      run(
        U.soundResp,
        `update public.roles set role_code=null where id='${role}'`,
      ),
    ).rejects.toThrow(/Forbidden/);
    await run(
      U.soundResp,
      `insert into public.roles(org_id,team_id,name) values('${org}','${w.teams.multimedia}','Cámara')`,
    );
    const r = await w.db.query<{ role_code: string | null }>(
      `select role_code from public.roles where id='${role}'`,
    );
    expect(r.rows[0].role_code).toBe("letras");
  });
  it("tampoco con un upsert; el sistema (sin sesión) sí puede escribirlo", async () => {
    await expect(
      run(
        U.soundResp,
        `insert into public.roles(id,org_id,team_id,name,role_code) values('${role}','${org}','${w.teams.multimedia}','Letras','otro') on conflict (id) do update set role_code=excluded.role_code`,
      ),
    ).rejects.toThrow(/Forbidden/);
    await w.db.exec(
      `update public.roles set role_code='letras' where id='${role}'`,
    );
  });
});
