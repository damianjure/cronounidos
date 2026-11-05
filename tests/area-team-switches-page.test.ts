import { beforeEach, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

const m = vi.hoisted(() => ({ access: vi.fn(), nav: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/nav-context", () => ({ loadNavContext: m.nav }));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import AreaTeam from "../src/app/(interno)/mi-area/equipo/page";
import { areaSwitchNames } from "../src/lib/area-switches";

const team = "30000000-0000-4000-8000-000000000001";
const other = "30000000-0000-4000-8000-000000000002";
const user = "30000000-0000-4000-8000-000000000009";
const calls: { name: string; args: unknown }[] = [];
const client = (switches: unknown, teams: unknown[] = []) => ({
  rpc: (name: string, args: unknown) => {
    calls.push({ name, args });
    if (name === "list_area_team")
      return Promise.resolve({
        data: {
          members: [{ userId: user, name: "Ana", level: "responsible" }],
          candidates: [],
        },
        error: null,
      });
    if (name === "area_switch_states") return Promise.resolve(switches);
    return Promise.resolve({ data: null, error: null });
  },
  from: () => {
    const c: Record<string, unknown> = {};
    for (const k of ["select", "eq", "order"]) c[k] = () => c;
    c.then = (ok: (v: unknown) => unknown) =>
      Promise.resolve({ data: teams, error: null }).then(ok);
    return c;
  },
});
const okRows = {
  data: areaSwitchNames.map((s) => ({
    switch: s,
    enabled: s === "assign",
    updated_by: null,
    updated_at: null,
  })),
  error: null,
};
async function render(ctx: unknown, c: unknown, area = team) {
  m.nav.mockResolvedValue(ctx);
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: user },
    client: c,
  });
  const el = await AreaTeam({ searchParams: Promise.resolve({ area }) });
  const { prelude } = await prerender(el as never);
  const reader = prelude.getReader();
  let out = "";
  for (;;) {
    const r = await reader.read();
    if (r.done) break;
    out += new TextDecoder().decode(r.value);
  }
  return out;
}
beforeEach(() => {
  calls.length = 0;
});

it("Responsable sees the switches of their area", async () => {
  const out = await render(
    {
      admin: false,
      special: null,
      areas: [{ teamId: team, name: "Música", level: "responsible" }],
    },
    client(okRows),
  );
  expect(out).toContain("Interruptores del área");
  expect(out).toMatch(/name="assign"[^>]*checked/);
  expect(calls.find((c) => c.name === "area_switch_states")?.args).toEqual({
    p_org: "org",
    p_team: team,
  });
});

it("Admin picks any active team and sees its switches", async () => {
  const out = await render(
    { admin: true, special: "admin", areas: [] },
    client(okRows, [
      { id: team, name: "Música" },
      { id: other, name: "Sonido" },
    ]),
    other,
  );
  expect(out).toContain("Sonido");
  expect(out).toContain("Interruptores del área");
  expect(calls.find((c) => c.name === "area_switch_states")?.args).toEqual({
    p_org: "org",
    p_team: other,
  });
});

it("uses the same 404 for a Colabora without area-management access", async () => {
  await expect(
    render(
      {
        admin: false,
        special: null,
        areas: [{ teamId: team, name: "Música", level: "collaborator" }],
      },
      client(okRows),
    ),
  ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  expect(calls.some((c) => c.name === "area_switch_states")).toBe(false);
});

it("shows an error instead of fake switches when the states cannot load", async () => {
  const out = await render(
    {
      admin: false,
      special: null,
      areas: [{ teamId: team, name: "Música", level: "responsible" }],
    },
    client({ data: null, error: { message: "Forbidden" } }),
  );
  expect(out).toContain("No se pudieron cargar los interruptores del área.");
  expect(out).not.toContain("Guardar interruptores");
});

it("renders managed areas as clear 44px navigation links", async () => {
  const out = await render(
    { admin: true, special: "admin", areas: [] },
    client(okRows, [
      { id: team, name: "Música" },
      { id: other, name: "Sonido" },
    ]),
    other,
  );
  expect(out).toContain('class="area-team-link"');
  expect(out).toContain('aria-current="page"');
  const { cssValue } = await import("./helpers/css-rules");
  expect(cssValue(".area-team-link", "min-height")).toBe("52px");
});

it("does not fall back to an owned area when another area was explicitly requested", async () => {
  await expect(
    render(
      {
        admin: false,
        special: null,
        areas: [{ teamId: team, name: "Música", level: "responsible" }],
      },
      client(okRows),
      other,
    ),
  ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  expect(calls.some((c) => c.name === "list_area_team")).toBe(false);
});

it("keeps team navigation targets tall despite generic inline link styling", async () => {
  const { cssValue } = await import("./helpers/css-rules");
  expect(cssValue(".area-team-list li > a.area-team-link", "min-height")).toBe(
    "52px",
  );
  expect(cssValue(".area-team-list li > a.area-team-link", "display")).toBe(
    "flex",
  );
});
