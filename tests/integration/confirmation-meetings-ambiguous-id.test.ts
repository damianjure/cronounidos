import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, org } from "../helpers/access-world";

// Defecto del cierre V2 (D2): la reescritura de lectores de la migración
// 20261117110000 dejó `rehearsal_ok(id)` sin calificar dentro de
// confirmation_meetings, cuya salida también se llama `id`: Postgres respondía
// «column reference "id" is ambiguous» y /confirmaciones fallaba para todos.
let w: World;
beforeAll(async () => {
  w = await World.create(0);
});
afterAll(async () => await w.db.close());

describe("confirmation_meetings", () => {
  it("responde sin error para un miembro aprobado", async () => {
    const r = await w.as<{ id: string }>(
      U.admin,
      `select * from public.confirmation_meetings('${org}')`,
    );
    expect(r.rows).toEqual([]);
  });
  it("sigue exigiendo ser miembro", async () => {
    await expect(
      w.as(null, `select * from public.confirmation_meetings('${org}')`),
    ).rejects.toThrow();
  });
});
