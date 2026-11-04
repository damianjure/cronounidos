import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
import Availability from "../src/app/(interno)/disponibilidad/page";

const me = "00000000-0000-4000-8000-0000000000aa";
const ana = "00000000-0000-4000-8000-0000000000b1";
function setup(admin: boolean, personId: string | null = null) {
  const tables: Record<string, unknown> = {
    profiles: { person_id: personId, display_name: "Cuenta Ficticia" },
    people: [{ id: ana, first_name: "Ana", last_name: "Ficticia" }],
  };
  const query = (table: string) => {
    const q: Record<string, unknown> = {
      maybeSingle: async () => ({ data: tables[table], error: null }),
      then: (r: (v: unknown) => unknown) =>
        r({ data: tables[table], error: null }),
    };
    for (const k of ["select", "eq", "order"]) q[k] = () => q;
    return q;
  };
  m.rpc.mockImplementation(async (name: string) => ({
    data: name === "has_permission" ? admin : [],
    error: null,
  }));
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: me },
    client: { from: query, rpc: m.rpc },
  });
}
const render = async (params: Record<string, string> = {}) =>
  renderToStaticMarkup(
    await Availability({ searchParams: Promise.resolve(params) }),
  );
beforeEach(() => vi.resetAllMocks());

it("offers an unlinked administrator «Vincularme» with the directory", async () => {
  setup(true);
  const html = await render();
  expect(html).toContain("Vincularme");
  expect(html).toContain('name="personId"');
  expect(html).toContain("Ana Ficticia");
  expect(html).not.toContain("Pedir vínculo");
});
it("offers anyone else «Pedir vínculo» as a prepared WhatsApp message", async () => {
  setup(false);
  const html = await render();
  expect(html).toContain("Pedir vínculo");
  expect(html).toContain("https://wa.me/?text=");
  expect(html).toContain(encodeURIComponent("Cuenta Ficticia"));
  expect(html).not.toContain("Vincularme");
  expect(html).not.toContain('name="personId"');
  expect(html).not.toContain("Ana Ficticia");
});
it("shows neither when the account is already linked", async () => {
  setup(true, ana);
  const html = await render();
  expect(html).not.toContain("Vincularme");
  expect(html).not.toContain("Pedir vínculo");
});
