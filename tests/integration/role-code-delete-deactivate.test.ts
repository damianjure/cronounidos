import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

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
