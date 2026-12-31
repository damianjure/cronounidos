import { KeepForm } from "@/components/keep-form";
import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("404");
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import { AccessBlock } from "../src/components/personas/access-block";
import { ApproveForm } from "../src/components/personas/approve-form";

const USER = "11111111-1111-4111-8111-111111111111";
const ACTIVE = "22222222-2222-4222-8222-222222222222";
const ARCHIVED = "33333333-3333-4333-8333-333333333333";

// Minimal chainable query builder: every table answers with fixed rows.
const rows: Record<string, unknown> = {
  memberships: {
    status: "approved",
    profiles: { display_name: "Ana", email: "a@x.test", person_id: null },
  },
  people: [],
  teams: [
    { id: ACTIVE, name: "Música", active: true },
    { id: ARCHIVED, name: "Equipo viejo", active: false },
  ],
  area_roles: [
    { team_id: ACTIVE, level: "collaborator" },
    { team_id: ARCHIVED, level: "responsible" },
  ],
  special_roles: null,
  pastor_access: null,
  permission_grants: [],
};
function builder(table: string) {
  const filters: [string, unknown][] = [];
  const result = () => {
    const data = rows[table];
    return Array.isArray(data)
      ? data.filter((row) =>
          filters.every(
            ([col, value]) => !(col in row) || (row as never)[col] === value,
          ),
        )
      : data;
  };
  const b: Record<string, unknown> = {};
  b.select = () => b;
  b.order = () => b;
  b.is = () => b;
  b.limit = () => b;
  b.eq = (col: string, value: unknown) => {
    filters.push([col, value]);
    return b;
  };
  b.maybeSingle = async () => ({ data: result(), error: null });
  b.then = (resolve: (v: unknown) => void) =>
    resolve({ data: result(), error: null });
  return b;
}

beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockImplementation(async (name: string) =>
    name === "has_permission"
      ? { data: true, error: null }
      : { data: {}, error: null },
  );
  m.access.mockResolvedValue({
    state: "approved",
    user: { id: "99999999-9999-4999-8999-999999999999" },
    orgId: "org",
    client: { rpc: m.rpc, from: builder },
  });
});

// ADM-1: saving the ficha replaces ALL of the account's area roles, but the
// form only lists active teams. Roles in archived teams must travel with the
// form, otherwise saving silently deletes them (a Responsable included).
it("keeps the roles in archived teams in the form so saving does not delete them", async () => {
  const html = renderToStaticMarkup(
    await AccessBlock({
      client: { rpc: m.rpc, from: builder } as never,
      orgId: "org",
      viewerId: "99999999-9999-4999-8999-999999999999",
      userId: USER,
    }),
  );
  expect(html).toContain(`name="area:${ARCHIVED}"`);
  expect(html).toMatch(
    new RegExp(`<input[^>]*name="area:${ARCHIVED}"[^>]*value="responsible"`),
  );
  expect(html).toContain("Equipo viejo");
  // the active team keeps its normal selector
  expect(html).toContain(`name="area:${ACTIVE}"`);
});

// A failed deletion preview must not read as «no consequences»: the delete
// form is hidden until the real effects can be shown.
const renderCard = async () =>
  renderToStaticMarkup(
    await AccessBlock({
      client: { rpc: m.rpc, from: builder } as never,
      orgId: "org",
      viewerId: "99999999-9999-4999-8999-999999999999",
      userId: USER,
    }),
  );
const previewAnswer = (answer: { data: unknown; error: unknown }) =>
  m.rpc.mockImplementation(async (name: string) =>
    name === "has_permission"
      ? { data: true, error: null }
      : name === "account_deletion_preview"
        ? answer
        : { data: {}, error: null },
  );
it("hides the delete form when the deletion preview fails", async () => {
  previewAnswer({ data: null, error: { message: "boom", code: "XX000" } });
  const html = await renderCard();
  expect(html).toContain("No pudimos calcular qué cambia");
  expect(html).not.toContain("Entiendo que es");
  expect(html).not.toContain("Asignaciones futuras");
});
it("shows the delete form with its effects when the preview is readable", async () => {
  previewAnswer({ data: { future_assignments: 2 }, error: null });
  const html = await renderCard();
  expect(html).not.toContain("No pudimos calcular qué cambia");
  expect(html).toContain("Entiendo que es");
  expect(html).toMatch(
    /Asignaciones futuras[^<]*:(<!-- -->)?\s*(<!-- -->)?<strong>2<\/strong>/,
  );
});

it("sends along the special role it was built from", async () => {
  const before = rows.special_roles;
  rows.special_roles = { role: "admin" };
  const html = renderToStaticMarkup(
    await AccessBlock({
      client: { rpc: m.rpc, from: builder } as never,
      orgId: "org",
      viewerId: "99999999-9999-4999-8999-999999999999",
      userId: USER,
    }),
  );
  rows.special_roles = before;
  expect(html).toContain('name="expectedSpecial" value="admin"');
});

// Ticks and selects keep their own state across a refused save («cambio»): the
// form has to start again when what it was built from is no longer the same.
it("starts the form again when the roles it was built from change", async () => {
  const formKey = async () => {
    const find = (node: unknown): string | null => {
      if (Array.isArray(node)) {
        for (const child of node) {
          const key = find(child);
          if (key !== null) return key;
        }
        return null;
      }
      if (!node || typeof node !== "object" || !("props" in node)) return null;
      const element = node as ReactElement<{
        id?: string;
        children?: unknown;
      }>;
      if (
        element.type === ApproveForm ||
        (element.type === KeepForm && element.props.id?.startsWith("access-"))
      )
        return String(element.key);
      return find(element.props.children);
    };
    return find(
      await AccessBlock({
        client: { rpc: m.rpc, from: builder } as never,
        orgId: "org",
        viewerId: "99999999-9999-4999-8999-999999999999",
        userId: USER,
      }),
    );
  };
  const before = rows.special_roles;
  const account = rows.memberships as { profiles: { person_id: unknown } };
  // Without a person (approval form) and with one (the ficha's form).
  for (const person of [null, "44444444-4444-4444-8444-444444444444"]) {
    account.profiles.person_id = person;
    rows.special_roles = { role: "admin" };
    const withAdmin = await formKey();
    rows.special_roles = null;
    const without = await formKey();
    expect(withAdmin).not.toBeNull();
    expect(without).not.toBe(withAdmin);
  }
  rows.special_roles = before;
  account.profiles.person_id = null;
});
