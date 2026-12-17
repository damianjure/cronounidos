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
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
import { saveFormation } from "../src/app/(interno)/mi-area/equipo/actions";

const team = "70000000-0000-4000-8000-000000000001";
const person = "70000000-0000-4000-8000-000000000002";
const role = "70000000-0000-4000-8000-000000000003";
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ team, ...fields })) f.set(k, v);
  return f;
};
const marked = { name: "Banda", [`miembro-${person}`]: "on" };

beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockImplementation(async (name: string) =>
    name === "team_askable_people"
      ? {
          data: [
            {
              person_id: person,
              name: "Ana Ficticia",
              role_id: role,
              role_name: "Voz",
              is_primary: true,
            },
          ],
          error: null,
        }
      : { data: null, error: null },
  );
});
const saved = () =>
  m.rpc.mock.calls.filter(([name]) => name === "save_team_formation");

it("saves a formation with people", async () => {
  await expect(saveFormation(form(marked))).rejects.toThrow("ok=formacion");
  expect(saved()).toHaveLength(1);
});

it("refuses a formation without people", async () => {
  expect(await saveFormation(form({ name: "Banda" }))).toEqual({
    message: "Marcá al menos una persona.",
  });
  expect(saved()).toHaveLength(0);
});

it("answers a repeated name to the form instead of leaving it", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "team_askable_people"
      ? {
          data: [
            {
              person_id: person,
              name: "Ana Ficticia",
              role_id: role,
              role_name: "Voz",
              is_primary: true,
            },
          ],
          error: null,
        }
      : { data: null, error: { code: "CU508", message: "Formation exists" } },
  );
  expect(await saveFormation(form(marked))).toEqual({
    message: "Ya tenés una formación con ese nombre en el equipo.",
  });
});

it("answers a blank name to the form", async () => {
  expect(await saveFormation(form({ name: "  " }))).toEqual({
    message: "Poné un nombre de 1 a 60 letras.",
  });
});
