import { beforeEach, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

const m = vi.hoisted(() => ({ access: vi.fn(), identities: 1 }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import { PersonasNotices } from "../src/components/personas/notices";
import { AccessBlock } from "../src/components/personas/access-block";

const user = "11111111-1111-4111-8111-111111111111";
const chain = (table: string) => {
  const c: Record<string, unknown> = {};
  for (const k of ["select", "eq", "is", "not", "order", "limit"])
    c[k] = () => c;
  const rows =
    table === "memberships"
      ? [
          {
            user_id: user,
            status: "approved",
            profiles: { display_name: "Ana", email: null },
          },
        ]
      : [];
  c.maybeSingle = () =>
    Promise.resolve({
      data:
        table === "memberships"
          ? {
              status: "approved",
              profiles: { display_name: "Ana", email: null, person_id: null },
            }
          : null,
      error: null,
    });
  c.then = (ok: (v: unknown) => unknown) =>
    Promise.resolve({ data: rows, error: null }).then(ok);
  return c;
};
beforeEach(() => {
  vi.resetAllMocks();
  m.identities = 1;
  m.access.mockImplementation(async () => ({
    state: "approved",
    user: { id: "admin-user" },
    orgId: "org",
    client: {
      rpc: async (name: string) =>
        name === "account_deletion_preview"
          ? {
              data: {
                removes_login: true,
                identities: m.identities,
                future_assignments: 0,
                open_tasks: 0,
              },
              error: null,
            }
          : { data: true, error: null },
      from: (t: string) => chain(t),
    },
  }));
});
const html = async (el: Promise<React.ReactElement | null>) => {
  const { prelude } = await prerender((await el) as React.ReactElement);
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};

it("R-21: Personas confirms a deleted account after the redirect", async () => {
  const out = await html(Promise.resolve(PersonasNotices({ ok: "eliminada" })));
  expect(out).toContain("Cuenta eliminada");
  expect(out).toContain('role="status"');
  const plain = await html(Promise.resolve(PersonasNotices({})));
  expect(plain).not.toContain("Cuenta eliminada.");
});

it("R-22: «forma de ingreso» agrees in number", async () => {
  const card = () =>
    html(
      AccessBlock({
        client: {
          rpc: async (name: string) =>
            name === "account_deletion_preview"
              ? {
                  data: {
                    removes_login: true,
                    identities: m.identities,
                    future_assignments: 0,
                    open_tasks: 0,
                  },
                  error: null,
                }
              : { data: true, error: null },
          from: (t: string) => chain(t),
        } as never,
        orgId: "org",
        viewerId: "admin-user",
        userId: user,
      }),
    );
  expect(await card()).toContain("se quita 1 forma de ingreso");
  m.identities = 3;
  expect(await card()).toContain("se quitan 3 formas de ingreso");
  m.identities = 0;
  expect(await card()).toContain("se quitan 0 formas de ingreso");
});
