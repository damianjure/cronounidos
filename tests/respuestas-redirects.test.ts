import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  person: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/app/(interno)/disponibilidad/actions", () => ({
  acceptOwnPersonSuggestion: vi.fn(),
  createOwnPerson: vi.fn(),
  linkOwnPerson: vi.fn(),
  removeUnavailability: vi.fn(),
  respondAvailability: vi.fn(),
  addUnavailability: vi.fn(),
  saveDayAnswers: vi.fn(),
}));
vi.mock("@/components/availability/add-days-form", () => ({
  AddDaysForm: () => null,
}));
import Availability from "../src/app/(interno)/disponibilidad/page";

const me = "20000000-0000-4000-8000-000000000001";
const other = "20000000-0000-4000-8000-000000000002";
const target = async (run: () => Promise<unknown>) => {
  try {
    await run();
  } catch (error) {
    return String((error as { digest?: string }).digest ?? error);
  }
  return null;
};
beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockResolvedValue({ data: [], error: null });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { person_id: me }, error: null }),
          }),
        }),
      }),
      rpc: m.rpc,
    },
  });
});

it("/disponibilidad lands on the Disponibilidad tab, keeping notice and form key", async () => {
  expect(
    await target(() =>
      Availability({
        searchParams: Promise.resolve({ ok: "agregado", t: "123" }),
      }),
    ),
  ).toContain("/mi-servicio?tab=disponibilidad&ok=agregado&t=123");
});
it("/disponibilidad?persona=<own person> (where adding and removing days return) lands there too", async () => {
  expect(
    await target(() =>
      Availability({
        searchParams: Promise.resolve({ persona: me, ok: "quitado" }),
      }),
    ),
  ).toContain("/mi-servicio?tab=disponibilidad&ok=quitado");
});
it("the availability redirect preserves errors but does not forward an invalid person", async () => {
  expect(
    await target(() =>
      Availability({
        searchParams: Promise.resolve({ persona: "invalid", error: "permiso" }),
      }),
    ),
  ).toContain("/mi-servicio?tab=disponibilidad&error=permiso");
  expect(m.rpc).not.toHaveBeenCalled();
});
it("/disponibilidad?persona=<someone else> keeps managing that person's days", async () => {
  expect(
    await target(() =>
      Availability({ searchParams: Promise.resolve({ persona: other }) }),
    ),
  ).toBeNull();
});
