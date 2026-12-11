import { it, expect, vi } from "vitest";
import { teamPermissions } from "@/lib/team-permissions";
const teams = Array.from({ length: 6 }, (_, i) => ({ id: String(i) }));
it("verified global grants remove twelve redundant calls for six teams", async () => {
  const query = vi.fn();
  const result = await teamPermissions(
    teams,
    { assign: true, edit: true },
    query,
  );
  expect(query).not.toHaveBeenCalled();
  expect(result.every((r) => r.assign && r.edit)).toBe(true);
});
it("keeps team-scoped denials and queries only the non-global permission", async () => {
  const query = vi.fn(async (id: string) => ({
    data: id === "1",
    error: null,
  }));
  const result = await teamPermissions(
    teams,
    { assign: true, edit: false },
    query,
  );
  expect(query).toHaveBeenCalledTimes(6);
  expect(result.filter((r) => r.edit)).toEqual([
    { id: "1", assign: true, edit: true },
  ]);
});
it("without globals queries both actions and fails closed on transport/permission errors", async () => {
  const query = vi.fn(async () => ({ data: false, error: null }));
  expect(
    (await teamPermissions(teams, { assign: false, edit: false }, query)).every(
      (r) => !r.assign && !r.edit,
    ),
  ).toBe(true);
  expect(query).toHaveBeenCalledTimes(12);
  await expect(
    teamPermissions(teams, { assign: false, edit: false }, async () => ({
      data: true,
      error: { message: "private" },
    })),
  ).rejects.toThrow();
});

// «Quién edita la nómina» lo decide la base (`can_edit_team_list`); la pantalla
// le pregunta por equipo, con el atajo de «asignar» de toda la organización.
import { teamListPermissions } from "@/lib/team-permissions";
it("teamListPermissions: «asignar» de la organización cubre todos los equipos sin consultar", async () => {
  const query = vi.fn();
  const result = await teamListPermissions(teams, true, query);
  expect(query).not.toHaveBeenCalled();
  expect(result.every((r) => r.list)).toBe(true);
});
it("teamListPermissions: sin atajo pregunta por equipo y respeta las negativas", async () => {
  const query = vi.fn(async (id: string) => ({
    data: id === "2",
    error: null,
  }));
  const result = await teamListPermissions(teams, false, query);
  expect(query).toHaveBeenCalledTimes(6);
  expect(result.filter((r) => r.list)).toEqual([{ id: "2", list: true }]);
});
it("teamListPermissions: un error de la base cierra en vez de abrir", async () => {
  await expect(
    teamListPermissions(teams, false, async () => ({
      data: true,
      error: { message: "private" },
    })),
  ).rejects.toThrow("No se pudieron verificar los permisos del equipo.");
});
