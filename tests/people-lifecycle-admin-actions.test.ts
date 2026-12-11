import { beforeEach, expect, it, vi } from "vitest";

// Decisión del propietario (10/12/2026): solo Administración desactiva o borra
// a una persona. La base lo hace cumplir (people_guard_lifecycle); las acciones
// no ofrecen ni intentan lo que va a fallar, y editar el nombre sigue igual.
const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  update: vi.fn(),
  del: vi.fn(),
  admin: false,
}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "org",
    client: {
      rpc: m.rpc,
      from: () => ({
        update: (values: unknown) => {
          m.update(values);
          const end: Record<string, unknown> = {};
          end.eq = () => end;
          end.select = () => ({
            maybeSingle: async () => ({ data: { id: PERSON }, error: null }),
          });
          return end;
        },
        delete: () => {
          m.del();
          const end: Record<string, unknown> = {};
          end.eq = () => end;
          end.select = () => ({
            maybeSingle: async () => ({ data: { id: PERSON }, error: null }),
          });
          return end;
        },
      }),
    },
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
import {
  deleteDirectoryItem,
  saveDirectoryItem,
} from "../src/app/(interno)/personas/actions";

const PERSON = "11111111-1111-4111-8111-000000000009";
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const person = (active: boolean) =>
  form({
    kind: "people",
    id: PERSON,
    firstName: "Ana",
    lastName: "Ficticia",
    ...(active ? { active: "on" } : {}),
  });

beforeEach(() => {
  vi.resetAllMocks();
  m.admin = false;
  m.rpc.mockImplementation(
    async (_name: string, args: { p_permission: string }) => ({
      data: args.p_permission === "administer" ? m.admin : true,
      error: null,
    }),
  );
});

it("borrar una persona exige Administración, no solo «asignar»", async () => {
  await expect(
    deleteDirectoryItem(form({ kind: "people", id: PERSON })),
  ).rejects.toThrow("REDIRECT /personas?error=acceso");
  expect(m.del).not.toHaveBeenCalled();
});

it("Administración sí borra", async () => {
  m.admin = true;
  await expect(
    deleteDirectoryItem(form({ kind: "people", id: PERSON })),
  ).rejects.toThrow(/REDIRECT \/personas\?ok/);
  expect(m.del).toHaveBeenCalledTimes(1);
});

it("quien no es Administración guarda el nombre pero no baja «activo»", async () => {
  await saveDirectoryItem({ message: "" }, person(false));
  const values = m.update.mock.calls[0][0] as Record<string, unknown>;
  expect(values).toMatchObject({ first_name: "Ana", last_name: "Ficticia" });
  expect(values).not.toHaveProperty("active");
});

it("quien no es Administración sí puede reactivar", async () => {
  await saveDirectoryItem({ message: "" }, person(true));
  expect(m.update.mock.calls[0][0]).toMatchObject({ active: true });
});

it("Administración desactiva como siempre", async () => {
  m.admin = true;
  await saveDirectoryItem({ message: "" }, person(false));
  expect(m.update.mock.calls[0][0]).toMatchObject({ active: false });
});
