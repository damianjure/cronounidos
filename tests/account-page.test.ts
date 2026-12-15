import { beforeEach, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

const m = vi.hoisted(() => ({
  ctx: vi.fn(),
  rpc: vi.fn(),
  profile: vi.fn(),
  gate: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  accessContext: m.ctx,
  enforceProfileGate: m.gate,
}));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: m.profile }) }),
    }),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
vi.mock("@/components/profile-form", () => ({
  ProfileForm: (p: { returnTo?: string }) => `[form ${p.returnTo}]`,
}));
vi.mock("@/components/team-choice", () => ({ TeamChoice: () => null }));
vi.mock("@/app/auth/actions", () => ({ signOut: vi.fn() }));
import Account from "../src/app/cuenta/page";

const render = async () => {
  const { prelude } = await prerender(
    await Account({ searchParams: Promise.resolve({}) }),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
const approved = (user: object = {}, rows: unknown[] = [], hour = 17) => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "my_task_reminder_hour"
      ? { data: hour, error: null }
      : { data: rows, error: null },
  );
  m.ctx.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u", email: "ana@example.test", app_metadata: {}, ...user },
    client: { rpc: m.rpc },
  });
};
beforeEach(() => {
  vi.resetAllMocks();
  m.profile.mockResolvedValue({
    data: { first_name: "Ana", last_name: "Pérez", profile_completed_at: "x" },
  });
});

it("sends visitors to sign in and unapproved accounts to their first-time screen", async () => {
  for (const state of ["anonymous", "unconfigured"]) {
    m.ctx.mockResolvedValue({ state });
    await expect(render()).rejects.toThrow("redirect:/ingresar");
  }
  m.ctx.mockResolvedValue({ state: "pending", user: { id: "u" } });
  await expect(render()).rejects.toThrow("redirect:/completar-perfil");
});

it("shows the five blocks in order, then «Cerrar sesión»", async () => {
  approved();
  const html = await render();
  const titles = [
    "Mis datos",
    "Equipos y función",
    "Entrar a la aplicación",
    "Notificaciones",
    "Este dispositivo",
  ];
  const at = titles.map((t) => html.indexOf(`>${t}</h2>`));
  expect(at.every((i) => i > -1)).toBe(true);
  expect([...at].sort((a, b) => a - b)).toEqual(at);
  expect(html.lastIndexOf("Cerrar sesión")).toBeGreaterThan(at[4]);
  expect(html).toContain("<h1>Mi cuenta</h1>");
  expect(html).toContain("ana<wbr/>@example.test");
  expect(html).toContain("[form cuenta]");
});

it("drops the texts and data the wireframe removed", async () => {
  approved();
  const html = await render();
  for (const gone of [
    "Zona horaria",
    "Tu espacio de trabajo",
    "La elección queda guardada",
    "Estado del sistema",
    "Podés corregirlos cuando quieras",
    "vos confirmás",
    "Las tareas con fecha límite",
  ])
    expect(html).not.toContain(gone);
  expect(html).toContain("<h3>Tema</h3>");
});

// Verificación independiente del PR #367: «Mi cuenta» no pasaba por la puerta
// de «Completá tus datos» porque no usa `requireAccess`.
it("applies the profile gate to an approved account", async () => {
  approved();
  m.profile.mockResolvedValue({
    data: { profile_completed_at: "2026-11-01" },
    error: null,
  });
  await render();
  expect(m.gate).toHaveBeenCalledTimes(1);
});
it("keeps the reminder hour (17:00 by default)", async () => {
  approved();
  const html = await render();
  expect(html).toContain("Recordarme tareas el día anterior a las");
  expect(html).toMatch(/<option value="17" selected[^>]*>17:00<\/option>/);
});

it("lists each team with its function select", async () => {
  approved({}, [
    {
      team_id: "t1",
      team_name: "Cámara y video",
      role_id: "r1",
      role_name: "Cámara 1",
      is_primary: true,
      person_id: "p1",
    },
  ]);
  const html = await render();
  expect(html).toContain("Cámara y video");
  expect(html).toMatch(/<option value="r1" selected[^>]*>Cámara 1/);
  expect(html).toContain("Al decir que estás disponible");
  approved();
  expect(await render()).toContain("Todavía no estás en ningún equipo.");
});

it("adds a password to a Google account, or changes the existing one", async () => {
  approved({ last_sign_in_at: new Date().toISOString() });
  const google = await render();
  expect(google).toContain("Hoy entrás con Google.");
  expect(google).toContain("Agregar contraseña");
  expect(google).not.toContain("hace pocos minutos");
  approved({ app_metadata: { providers: ["email"] } });
  const email = await render();
  expect(email).toContain("Entrás con tu correo y contraseña.");
  expect(email).toContain("Cambiar contraseña");
});

it("asks a Google-only account for a fresh sign-in before adding a password", async () => {
  approved({ last_sign_in_at: "2020-01-01T00:00:00Z" });
  expect(await render()).toContain("hace pocos minutos");
});
