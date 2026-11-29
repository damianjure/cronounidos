import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Decisión del 29/11/2026 (15): avisos e historial muestran el nombre real de
// quien actuó, no «Administración». `private.person_label` cae a
// `profiles.display_name` cuando la cuenta todavía no tiene fila en `people`,
// salvo que ese nombre sea el texto por defecto «Nueva cuenta» (o esté vacío).
// Quien ya tiene persona sigue mostrando el nombre de `people`.
let w: World;
const viewer = U.viewer;
const adminUser = id(U.admin);
const viewerUser = id(viewer);
const adminPerson = id(4901);

beforeAll(async () => {
  w = await World.create();
});
afterAll(async () => await w.db.close());

const displayName = (name: string) =>
  w.db.exec(
    `update public.profiles set display_name='${name}' where user_id='${adminUser}'`,
  );

/** Administración quita el equipo concedido: el aviso lleva quién lo hizo. */
async function labelAfterRevoking() {
  await w.save(viewer, null, [{ team: w.teams.music, level: "responsible" }]);
  await w.save(viewer, null, []);
  const rows = (
    await w.db.query<{ person: string | null }>(
      `select payload_json->>'person' person from public.assignment_notifications
        where org_id='${org}' and user_id='${viewerUser}' order by created_at desc limit 1`,
    )
  ).rows;
  return rows[0]?.person ?? null;
}

describe("el nombre de quien actuó", () => {
  it("usa profiles.display_name cuando la cuenta no tiene fila en people", async () => {
    await displayName("Administradora Ficticia");
    expect(await labelAfterRevoking()).toBe("Administradora Ficticia");
  });

  it("no usa el texto por defecto «Nueva cuenta» ni un nombre vacío", async () => {
    await displayName("Nueva cuenta");
    expect(await labelAfterRevoking()).toBe("Administración");
    await displayName("   ");
    expect(await labelAfterRevoking()).toBe("Administración");
  });

  it("el nombre del directorio sigue ganando cuando hay fila en people", async () => {
    await displayName("Administradora Ficticia");
    await w.db.exec(
      `insert into public.people(id,org_id,first_name,last_name) values('${adminPerson}','${org}','Renata','Ficticia');
       update public.profiles set person_id='${adminPerson}',org_id='${org}' where user_id='${adminUser}'`,
    );
    expect(await labelAfterRevoking()).toBe("Renata Ficticia");
  });

  it("es la misma función abierta a lectura interna, sin tocar los permisos", async () => {
    const rows = (
      await w.db.query<{ anon: boolean; definer: boolean; config: string[] }>(
        `select has_function_privilege('anon',p.oid,'execute') anon, p.prosecdef definer, p.proconfig config
           from pg_proc p join pg_namespace n on n.oid=p.pronamespace
          where n.nspname='private' and p.proname='person_label'`,
      )
    ).rows;
    expect(rows).toHaveLength(1);
    expect(rows[0].anon).toBe(false);
    expect(rows[0].definer).toBe(true);
    expect(rows[0].config?.join(",")).toMatch(/search_path=/);
  });
});
