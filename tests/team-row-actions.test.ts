import { beforeEach, expect, it, vi } from "vitest";

// Tanda 6: from one person's row in «Equipo», ask if they can, and take out
// whoever has no account.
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
import { requestAvailability } from "@/app/(interno)/disponibilidad/actions";
import { removeUnlinkedMember } from "@/app/(interno)/mi-area/equipo/actions";

const team = "50000000-0000-4000-8000-000000000002";
const person = "50000000-0000-4000-8000-000000000003";
const row = `/mi-area/equipo?area=${team}&tab=personas`;
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const ask = (extra: Record<string, string> = {}) =>
  requestAvailability(
    form({ teamId: team, person, dates: "2029-12-09", ...extra }),
  );
beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockResolvedValue({ data: 1, error: null });
});

it("asks only that person and comes back to the list", async () => {
  await expect(ask()).rejects.toThrow(`REDIRECT ${row}&ok=consultada`);
  expect(m.rpc).toHaveBeenCalledWith("request_availability", {
    p_team: team,
    p_dates: ["2029-12-09"],
    p_people: [person],
    p_functions: null,
  });
});

it("says so when the request for that day already existed", async () => {
  m.rpc.mockResolvedValue({ data: 0, error: null });
  await expect(ask()).rejects.toThrow(`REDIRECT ${row}&ok=ya-consultada`);
});

it("never widens to the whole team when the person is not valid", async () => {
  await expect(ask({ person: "nobody" })).rejects.toThrow(`REDIRECT ${row}`);
  expect(m.rpc).not.toHaveBeenCalled();
});

it("comes back to the list with the reason when the database refuses", async () => {
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  });
  await expect(ask()).rejects.toThrow(`REDIRECT ${row}&error=consulta-permiso`);
});

it("takes out someone without account through the database function", async () => {
  m.rpc.mockResolvedValue({ data: { removed: true }, error: null });
  await expect(
    removeUnlinkedMember(form({ team, person, confirmed: "1" })),
  ).rejects.toThrow(`REDIRECT /mi-area/equipo?area=${team}&ok=quitada`);
  expect(m.rpc).toHaveBeenCalledWith("remove_team_member", {
    p_org: "org",
    p_team: team,
    p_person: person,
  });
});

it("says it could not remove when the database refuses", async () => {
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  });
  await expect(
    removeUnlinkedMember(form({ team, person, confirmed: "1" })),
  ).rejects.toThrow(`REDIRECT /mi-area/equipo?area=${team}&error=equipo`);
});
