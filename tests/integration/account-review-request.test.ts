import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// «Pedir que revisen mi caso»: una cuenta suspendida le avisa a Administración
// y nada más. No reactiva, no repite el aviso el mismo día, y solo la puede
// llamar quien está suspendido.
let w: World;
const person = id(900);
const KIND = "account_review_requested";
const ask = (user: number | null) =>
  w.as<{ r: string }>(user, "select public.request_account_review() r");
const notices = async (user: number) =>
  (
    await w.db.query<{ payload_json: Record<string, unknown> }>(
      `select payload_json from public.assignment_notifications where user_id='${id(user)}' and kind='${KIND}'`,
    )
  ).rows;
const status = async (user: number) =>
  (
    await w.db.query<{ status: string }>(
      `select status from public.memberships where org_id='${org}' and user_id='${id(user)}'`,
    )
  ).rows[0].status;

beforeAll(async () => {
  w = await World.create();
  await w.db.exec(`
    insert into public.people(id,org_id,first_name,last_name) values('${person}','${org}','Ana','Ficticia');
    update public.profiles set person_id='${person}', org_id='${org}' where user_id='${id(U.musicCollab)}';`);
  await w.as(
    U.admin,
    `select public.set_member_status('${org}','${id(U.musicCollab)}','suspended')`,
  );
});
afterAll(async () => await w.db.close());

describe("request_account_review", () => {
  it("una cuenta aprobada no puede usarla (y sin sesión tampoco)", async () => {
    await expect(ask(U.plain)).rejects.toThrow(/Forbidden/);
    await expect(ask(null)).rejects.toThrow(/permission denied|Forbidden/);
    expect(await notices(U.admin)).toHaveLength(0);
  });

  it("la cuenta suspendida avisa a Administración con su nombre, sin cambiar su estado", async () => {
    // Control positivo: la misma llamada que arriba falla, esta funciona.
    expect((await ask(U.musicCollab)).rows[0].r).toBe("sent");
    const got = await notices(U.admin);
    expect(got).toHaveLength(1);
    expect(got[0].payload_json).toMatchObject({
      person: "Ana Ficticia",
      requested_by: id(U.musicCollab),
    });
    expect(await status(U.musicCollab)).toBe("suspended");
    // Quien no administra no recibe nada, ni la persona suspendida.
    expect(await notices(U.plain)).toHaveLength(0);
    expect(await notices(U.musicCollab)).toHaveLength(0);
  });

  it("repetir el mismo día no avisa de nuevo y lo dice", async () => {
    expect((await ask(U.musicCollab)).rows[0].r).toBe("already");
    expect(await notices(U.admin)).toHaveLength(1);
  });

  it("pasado un día puede volver a pedir", async () => {
    await w.db.exec(
      `update public.assignment_notifications set created_at = now() - interval '2 days' where kind='${KIND}'`,
    );
    expect((await ask(U.musicCollab)).rows[0].r).toBe("sent");
    expect(await notices(U.admin)).toHaveLength(2);
  });

  it("sin ningún administrador a quien avisar no dice «enviado» ni deja marca de pedido", async () => {
    await w.db.exec(
      `update public.assignment_notifications set created_at = now() - interval '2 days' where kind='${KIND}';
       create temp table saved_grants as select * from public.permission_grants where permission='administer' and team_id is null and org_id='${org}';
       delete from public.permission_grants where permission='administer' and team_id is null and org_id='${org}'`,
    );
    const before = (await notices(U.admin)).length;
    expect((await ask(U.musicCollab)).rows[0].r).toBe("nobody");
    await w.db.exec(
      `insert into public.permission_grants select * from saved_grants`,
    );
    expect((await notices(U.admin)).length).toBe(before);
  });
});
