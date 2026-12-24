import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
import { setTeamResponsibleForPerson } from "../src/app/(interno)/personas/actions";

const team = "50000000-0000-4000-8000-000000000002";
const person = "50000000-0000-4000-8000-000000000003";
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockResolvedValue({ data: null, error: null });
});

it("«Hacer responsable» propone por la persona y vuelve al equipo", async () => {
  await expect(
    setTeamResponsibleForPerson(
      form({ teamId: team, personId: person, enabled: "on" }),
    ),
  ).rejects.toThrow(
    `REDIRECT /personas?ok=propuesta&view=equipos&team=${team}`,
  );
  expect(m.rpc).toHaveBeenCalledExactlyOnceWith(
    "set_team_responsible_for_person",
    { p_team: team, p_person: person, p_enabled: true },
  );
});

it("quitar sin confirmar no llama a la base; confirmado, sí", async () => {
  await expect(
    setTeamResponsibleForPerson(form({ teamId: team, personId: person })),
  ).rejects.toThrow("REDIRECT /personas?error=confirmar");
  expect(m.rpc).not.toHaveBeenCalled();
  await expect(
    setTeamResponsibleForPerson(
      form({ teamId: team, personId: person, confirmed: "1" }),
    ),
  ).rejects.toThrow("REDIRECT /personas?ok=1");
  expect(m.rpc).toHaveBeenCalledExactlyOnceWith(
    "set_team_responsible_for_person",
    { p_team: team, p_person: person, p_enabled: false },
  );
});

it("datos inválidos no llegan a la base, y si la base rechaza vuelve con error", async () => {
  await expect(
    setTeamResponsibleForPerson(form({ teamId: "x", personId: person })),
  ).rejects.toThrow("REDIRECT /personas?error=datos");
  expect(m.rpc).not.toHaveBeenCalled();
  m.rpc.mockResolvedValue({ data: null, error: { message: "Forbidden" } });
  await expect(
    setTeamResponsibleForPerson(
      form({ teamId: team, personId: person, enabled: "on" }),
    ),
  ).rejects.toThrow("REDIRECT /personas?error=guardar");
});
