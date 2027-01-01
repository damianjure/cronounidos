import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// Revisión RLS del 10/12/2026 (PENDIENTES): `guard_role_code` solo mira los
// cambios del código, pero la política de `roles` deja a quien tiene
// `edit_roles` en su equipo borrar o desactivar la función. Con la función
// «Letras» (código `letras`) eso deja sin destinatario el aviso de alabanza,
// sin error. Una función con código la quita o desactiva solo Administración.
let w: World;
const run = (by: number, sql: string) => w.as(by, sql);

const coded = id(740); // función de Multimedia con código
const plain = id(741); // función común del mismo equipo

const row = async (role: string) =>
  (
    await w.db.query<{ active: boolean }>(
      `select active from public.roles where id='${role}'`,
    )
  ).rows[0];

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.soundResp, null, [
    { team: t.multimedia, level: "responsible" },
  ]);
  await w.db.exec(
    `insert into public.roles(id,org_id,team_id,name,role_code) values('${coded}','${org}','${t.multimedia}','Letras','letras');
     insert into public.roles(id,org_id,team_id,name) values('${plain}','${org}','${t.multimedia}','Cámara')`,
  );
});
afterAll(async () => await w.db.close());

describe("una función con código no la borra ni la desactiva el Responsable", () => {
  it("no la borra", async () => {
    await expect(
      run(U.soundResp, `delete from public.roles where id='${coded}'`),
    ).rejects.toThrow(/Forbidden/);
    expect(await row(coded)).toBeDefined();
  });

  it("no la desactiva", async () => {
    await expect(
      run(
        U.soundResp,
        `update public.roles set active=false where id='${coded}'`,
      ),
    ).rejects.toThrow(/Forbidden/);
    expect((await row(coded)).active).toBe(true);
  });
});

describe("lo que ya podía hacer sigue igual", () => {
  it("renombra la función con código", async () => {
    await run(
      U.soundResp,
      `update public.roles set name='Letras y proyección' where id='${coded}'`,
    );
    const { rows } = await w.db.query<{ name: string }>(
      `select name from public.roles where id='${coded}'`,
    );
    expect(rows[0].name).toBe("Letras y proyección");
  });

  it("desactiva y borra una función sin código", async () => {
    await run(
      U.soundResp,
      `update public.roles set active=false where id='${plain}'`,
    );
    expect((await row(plain)).active).toBe(false);
    await run(U.soundResp, `delete from public.roles where id='${plain}'`);
    expect(await row(plain)).toBeUndefined();
  });

  it("Administración sí puede desactivar y borrar la función con código", async () => {
    await run(
      U.admin,
      `update public.roles set active=false where id='${coded}'`,
    );
    expect((await row(coded)).active).toBe(false);
    await run(U.admin, `delete from public.roles where id='${coded}'`);
    expect(await row(coded)).toBeUndefined();
  });
});

// Hallazgo de la verificación independiente: en un UPDATE la guarda autorizaba
// contra la organización NUEVA. Una cuenta que edita funciones en A y administra
// B movía a B una función con código y la desactivaba en el mismo UPDATE.
describe("una función con código no se saca de su organización para desactivarla", () => {
  const moved = id(742);
  beforeAll(async () => {
    await w.db.exec(
      `insert into public.roles(id,org_id,team_id,name,role_code) values('${moved}','${org}','${w.teams.multimedia}','Letras 2','letras2');
       insert into public.memberships(org_id,user_id,status) values('${otherOrg}','${id(U.soundResp)}','approved');
       insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${otherOrg}','${id(U.soundResp)}','administer',null)`,
    );
  });

  it("quien administra solo la organización de destino no la mueve ni la desactiva", async () => {
    await expect(
      run(
        U.soundResp,
        `update public.roles set org_id='${otherOrg}', team_id=null, active=false where id='${moved}'`,
      ),
    ).rejects.toThrow(/Forbidden/);
    const r = await w.db.query<{ org_id: string; active: boolean }>(
      `select org_id, active from public.roles where id='${moved}'`,
    );
    expect(r.rows[0]).toEqual({ org_id: org, active: true });
  });
});
