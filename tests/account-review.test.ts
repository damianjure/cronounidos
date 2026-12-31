import { readFileSync, readdirSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  denied: false,
  tables: {} as Record<string, { data?: unknown; error?: unknown }>,
  filters: [] as [string, string, ...unknown[]][],
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
  notFound: () => {
    throw new Error("404");
  },
}));
vi.mock("@/lib/auth", () => ({
  requireAdmin: async () => {
    if (m.denied) throw new Error("redirect:/inicio");
    return client;
  },
}));
import {
  approveMember,
  dismissAccountReview,
} from "../src/app/(interno)/administracion/actions";
import { AccessBlock } from "../src/components/personas/access-block";
import {
  UNNAMED_ACCOUNT,
  loadAccountReviews,
  rejectedLabel,
} from "../src/lib/account-review";
import { linkJoinMessage } from "../src/lib/invitations";
import { responderMessages } from "../src/lib/bandeja-mensajes";

const uid = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ANA = uid(1);
const BETO = uid(2);

const client = {
  rpc: m.rpc,
  from: (table: string) => {
    const result = () => ({ data: [], error: null, ...m.tables[table] });
    const q: Record<string, unknown> = {};
    for (const k of ["select", "eq", "is", "in", "order", "limit", "range"])
      q[k] = (...args: unknown[]) => {
        m.filters.push([table, k, ...args]);
        return q;
      };
    q.maybeSingle = async () => result();
    q.then = (done: (v: unknown) => unknown) => done(result());
    return q;
  },
} as never;

beforeEach(() => {
  m.rpc.mockReset();
  m.rpc.mockResolvedValue({ data: {}, error: null });
  m.denied = false;
  m.tables = {};
  m.filters = [];
});

const asked = (user: string, person?: string) => ({
  payload_json: { requested_by: user, person },
});
const member = (user: string, over: Record<string, unknown> = {}) => ({
  user_id: user,
  rejected_at: null,
  profiles: {
    display_name: "Nombre de cuenta",
    email: "cuenta@ejemplo.invalid",
    person_id: null,
  },
  ...over,
});

describe("loadAccountReviews", () => {
  it("brings who asked, their email and the refusal date: one row per account", async () => {
    m.tables.assignment_notifications = {
      data: [
        asked(ANA, "Ana Ríos"),
        asked(ANA, "Ana Ríos"),
        asked(BETO, "Una cuenta suspendida"),
      ],
    };
    m.tables.memberships = {
      data: [
        member(BETO),
        member(ANA, { rejected_at: "2026-12-29T15:00:00Z" }),
      ],
    };
    expect(await loadAccountReviews(client, "org", "me")).toEqual([
      {
        userId: ANA,
        personId: null,
        name: "Ana Ríos",
        email: "cuenta@ejemplo.invalid",
        rejectedAt: "2026-12-29T15:00:00Z",
      },
      // A notice from before carried no name: the account's own is used.
      {
        userId: BETO,
        personId: null,
        name: "Nombre de cuenta",
        email: "cuenta@ejemplo.invalid",
        rejectedAt: null,
      },
    ]);
    // Only the reader's own notices, and only the ones not answered.
    expect(m.filters).toContainEqual([
      "assignment_notifications",
      "eq",
      "user_id",
      "me",
    ]);
    expect(m.filters).toContainEqual([
      "assignment_notifications",
      "is",
      "payload_json->>resolved",
      null,
    ]);
    expect(m.filters).toContainEqual([
      "memberships",
      "eq",
      "status",
      "suspended",
    ]);
  });

  it("an account without a name uses its own, and the one the database writes is known", async () => {
    // The last migration that defines the function is the one in force.
    const dir = "supabase/migrations";
    const sql = readdirSync(dir)
      .sort()
      .map((file) => readFileSync(`${dir}/${file}`, "utf8"))
      .filter((text) =>
        /create or replace function public\.request_account_review\(/.test(
          text,
        ),
      )
      .at(-1)!;
    const written = /v_name := coalesce\([\s\S]*?'([^']+)'\);/.exec(sql)?.[1];
    expect(written).toBe(UNNAMED_ACCOUNT);

    m.tables.assignment_notifications = { data: [asked(ANA, written)] };
    m.tables.memberships = { data: [member(ANA)] };
    const [review] = await loadAccountReviews(client, "org", "me");
    expect(review.name).toBe("Nombre de cuenta");
  });

  it("an account that is no longer suspended is not listed", async () => {
    m.tables.assignment_notifications = { data: [asked(ANA, "Ana Ríos")] };
    expect(await loadAccountReviews(client, "org", "me")).toEqual([]);
  });

  it("a failed read is a failure, never an empty list", async () => {
    m.tables.assignment_notifications = { data: null, error: { code: "x" } };
    await expect(loadAccountReviews(client, "org", "me")).rejects.toThrow();
  });
});

it("the refusal date is short, in Buenos Aires, with the year only when it is another one", () => {
  const now = new Date("2026-12-30T12:00:00Z");
  // 01:00 UTC of the 30th is still the 29th there.
  expect(rejectedLabel("2026-12-30T01:00:00Z", now)).toBe(
    "No aprobada el 29/12",
  );
  expect(rejectedLabel("2025-12-29T15:00:00Z", now)).toBe(
    "No aprobada el 29/12/2025",
  );
});

describe("the account's ficha", () => {
  const ficha = async (
    rejectedAt: string | null,
    open: boolean,
    special: { role: string } | null = null,
  ) => {
    m.tables.memberships = {
      data: {
        status: "suspended",
        rejected_at: rejectedAt,
        profiles: {
          display_name: "Ana Ríos",
          email: "ana@ejemplo.invalid",
          person_id: null,
        },
      } as never,
    };
    m.tables.special_roles = { data: special };
    m.tables.pastor_access = { data: null };
    m.tables.assignment_notifications = {
      data: open ? [{ id: uid(9) }] : [],
    };
    return renderToStaticMarkup(
      await AccessBlock({
        client,
        orgId: uid(8),
        viewerId: uid(7),
        userId: ANA,
      }),
    );
  };

  it("a refused account says so with its date and offers to approve it or leave it", async () => {
    const html = await ficha("2099-12-29T15:00:00Z", true);
    expect(html).toContain("No aprobada el 29/12");
    expect(html).toContain("ana@ejemplo.invalid");
    // It never had a team: approving asks for one, as for a new account.
    expect(html).toContain("¿En qué equipo sirve?");
    expect(html).toContain('name="readmit" value="1"');
    const order = [">Aprobar<", "Dejarla como está", ">Más opciones<"];
    const at = order.map((text) => html.indexOf(text));
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(at).not.toContain(-1);
    expect(html).not.toMatch(/Suspendid|Reaprobar|reaprobá|Rechazar/);
  });

  it("without an open request there is nothing to leave as it is", async () => {
    const html = await ficha("2099-12-29T15:00:00Z", false);
    expect(html).toContain(">Aprobar<");
    expect(html).not.toContain("Dejarla como está");
  });

  it("a suspended account keeps its words, and its request can be closed too", async () => {
    const html = await ficha(null, true, { role: "admin" });
    expect(html).toContain("Suspendido");
    expect(html).toContain("Reaprobar acceso");
    expect(html).toContain("Dejarla como está");
    expect(html).not.toContain("No aprobada");
  });
});

describe("«Reaprobar acceso»", () => {
  const send = () => {
    const f = new FormData();
    f.set("orgId", uid(8));
    f.set("userId", ANA);
    f.set("role", "member");
    f.set("ret", `/personas/${ANA}?cuenta=1`);
    return approveMember(f);
  };

  it("does not let in an account with no team and no role, even from an old page", async () => {
    await expect(send()).rejects.toThrow("error=sin-equipo");
    expect(m.rpc).not.toHaveBeenCalled();
    // An archived team does not count.
    expect(m.filters).toContainEqual([
      "area_roles",
      "eq",
      "teams.active",
      true,
    ]);
  });

  it.each([
    ["area_roles", { team_id: uid(5) }],
    ["special_roles", { role: "admin" }],
    ["pastor_access", { user_id: ANA }],
  ])("brings back in one tap an account that has %s", async (table, held) => {
    m.tables[table] = { data: [held] };
    await expect(send()).rejects.toThrow("ok=aprobado");
    expect(m.rpc).toHaveBeenCalledWith(
      "approve_member",
      expect.objectContaining({ p_user: ANA }),
    );
  });

  it("approves nothing when what the account had cannot be read", async () => {
    m.tables.area_roles = { error: { message: "secret detail" } };
    await expect(send()).rejects.toThrow("error=aprobacion");
    expect(m.rpc).not.toHaveBeenCalled();
  });
});

describe("«Dejarla como está»", () => {
  const form = (over: Record<string, string> = {}) => {
    const f = new FormData();
    for (const [k, v] of Object.entries({
      orgId: uid(8),
      userId: ANA,
      ret: `/personas/${ANA}?cuenta=1`,
      ...over,
    }))
      f.set(k, v);
    return f;
  };

  it("closes the request and goes back to the Bandeja, which says so", async () => {
    await expect(dismissAccountReview(form())).rejects.toThrow(
      "redirect:/bandeja?ok=cuenta-igual",
    );
    expect(m.rpc.mock.calls).toEqual([
      ["dismiss_account_review", { p_org: uid(8), p_user: ANA }],
    ]);
    expect(responderMessages({ ok: "cuenta-igual" }, []).ok).toBe(
      "La cuenta sigue sin acceso.",
    );
  });

  it("whoever is not Admin never reaches the database", async () => {
    m.denied = true;
    await expect(dismissAccountReview(form())).rejects.toThrow(
      "redirect:/inicio",
    );
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("a failure stays on the ficha and is never told as done", async () => {
    m.rpc.mockResolvedValue({ data: null, error: { code: "x" } });
    await expect(dismissAccountReview(form())).rejects.toThrow(
      `redirect:/personas/${ANA}?cuenta=1&error=revision`,
    );
    await expect(dismissAccountReview(form({ userId: "x" }))).rejects.toThrow(
      /error=datos/,
    );
  });
});

it("a link to join a team does not call «suspendida» an account that was refused", () => {
  expect(linkJoinMessage("rejected")).toBe(
    "No aprobaron tu cuenta. Hablá con Admin.",
  );
  expect(linkJoinMessage("suspended")).toBe(
    "Tu cuenta está suspendida. Hablá con Admin.",
  );
});
