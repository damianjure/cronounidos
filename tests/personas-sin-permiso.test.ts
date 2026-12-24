import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ access: vi.fn() }));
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

import People from "../src/app/(interno)/personas/page";

// A simulated client: tables answer empty lists, permissions answer by name and
// `directory_team_references` raises Forbidden for whoever cannot see people,
// as the database does.
function mount(opts: {
  view: boolean;
  admin?: boolean;
  tablesFail?: boolean;
  referencesError?: string;
}) {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "11111111-1111-1111-1111-111111111111" },
    client: {
      rpc: async (name: string, args: { p_permission?: string }) => {
        if (name === "can_view_people") return { data: opts.view, error: null };
        if (name === "directory_team_references")
          return opts.referencesError
            ? { data: null, error: { message: opts.referencesError } }
            : { data: [], error: null };
        return {
          data:
            args.p_permission === "administer" ? Boolean(opts.admin) : false,
          error: null,
        };
      },
      from: () => {
        const c: Record<string, unknown> = {};
        c.select = c.eq = c.order = c.in = c.neq = c.maybeSingle = () => c;
        c.then = (ok: (v: unknown) => unknown) =>
          Promise.resolve(
            opts.tablesFail
              ? { data: null, error: { message: "boom" } }
              : { data: [], error: null },
          ).then(ok);
        return c;
      },
    },
  });
}

const call = () => People({ searchParams: Promise.resolve({}) });

describe("/personas without «read_people»", () => {
  beforeEach(() => vi.resetAllMocks());

  it("answers the unified 404 when the references raise Forbidden", async () => {
    mount({ view: false, referencesError: "Forbidden" });
    await expect(call()).rejects.toThrow("404");
  });

  it("still throws the load error when someone who may see people fails to load", async () => {
    mount({ view: true, referencesError: "Forbidden" });
    await expect(call()).rejects.toThrow("No se pudo cargar el directorio.");
  });

  it("still throws the load error when a table read fails for someone who may see people", async () => {
    mount({ view: true, tablesFail: true });
    await expect(call()).rejects.toThrow("No se pudo cargar el directorio.");
  });
});
