import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { actor, bootstrap, createDb, id, ids } from "./support/e20-db";

// Decisión del 29/11/2026 (33): la dirección de la iglesia se carga una vez en
// los ajustes y la agenda pública la usa en «Cómo llegar». Solo Administración
// la cambia; el anónimo la lee solo a través de una reunión publicada.
let db: PGlite;
let as: ReturnType<typeof actor>["as"];
const ADMIN = 1,
  PLANNER = 2,
  FOREIGN = 7;
const published = id(7001),
  draft = id(7002),
  rev = id(7003);

const setAddress = async (user: number | null, address: string | null) =>
  as(
    user,
    `select public.set_church_address('${ids.org}', ${address === null ? "null" : `'${address}'`})`,
  );
const place = async (meeting: string) =>
  (await as(null, `select public.public_meeting_place('${meeting}') p`)).rows[0]
    .p as string | null;

beforeAll(async () => {
  db = await createDb();
  await bootstrap(db);
  ({ as } = actor(db));
  await db.exec(
    `insert into public.meetings(id,org_id,title,date,start_local_time,status) values('${published}','${ids.org}','Publicada',current_date+3,'10:00','draft'),('${draft}','${ids.org}','Borrador',current_date+4,'10:00','draft');
     insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,published_at,title,local_date,start_local_time)
       values('${rev}','${ids.org}','${published}',1,'${id(1)}',now()+interval '3 days',now(),'Publicada',current_date+3,'10:00');
     update public.meetings set published_revision_id='${rev}',status='published' where id='${published}';`,
  );
});
afterAll(async () => await db.close());

describe("church address", () => {
  it("sin dirección cargada la agenda no tiene lugar", async () => {
    expect(await place(published)).toBeNull();
  });

  it("Administración la carga recortada y el anónimo la lee por una reunión publicada", async () => {
    await setAddress(ADMIN, "  Av. Siempre Viva 742  ");
    expect(await place(published)).toBe("Av. Siempre Viva 742");
  });

  it("un borrador o una reunión inexistente no devuelven la dirección", async () => {
    expect(await place(draft)).toBeNull();
    expect(await place(id(9999))).toBeNull();
  });

  it("quien no administra, o es de otra iglesia, no puede cambiarla", async () => {
    await expect(setAddress(PLANNER, "Otra 1")).rejects.toThrow(/Forbidden/);
    await expect(setAddress(FOREIGN, "Otra 1")).rejects.toThrow(/Forbidden/);
    await expect(setAddress(null, "Otra 1")).rejects.toThrow();
    expect(await place(published)).toBe("Av. Siempre Viva 742");
  });

  it("vacía borra la dirección y una demasiado larga se rechaza sin cambiar nada", async () => {
    await expect(setAddress(ADMIN, "x".repeat(201))).rejects.toThrow();
    expect(await place(published)).toBe("Av. Siempre Viva 742");
    await setAddress(ADMIN, "   ");
    expect(await place(published)).toBeNull();
  });

  it("el anónimo no lee la tabla de iglesias ni cambia la dirección", async () => {
    await expect(
      as(null, `select address from public.organizations`),
    ).rejects.toThrow();
  });
});
