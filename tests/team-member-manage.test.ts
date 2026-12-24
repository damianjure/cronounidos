import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

// Revisión RLS del 10/12/2026: en la hoja de un integrante, «Quitar del
// equipo» es de la nómina (`can_edit_team_list`) y las funciones de la persona
// siguen siendo de «asignar». Cada botón sale por su propia regla.
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  usePathname: () => "/personas",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: vi.fn() }));

import { TeamMemberManage } from "@/components/directory/team-member-manage";

const render = (
  canAssign: boolean,
  canList: boolean,
  functionsLocked = false,
) =>
  renderToStaticMarkup(
    createElement(TeamMemberManage, {
      teamId: "11111111-1111-4111-8111-000000000001",
      personId: "11111111-1111-4111-8111-000000000002",
      entryId: "11111111-1111-4111-8111-000000000003",
      roles: [{ id: "r1", name: "Guitarra", active: true }],
      selected: [],
      canAssign,
      canList,
      functionsLocked,
      responsibleControl: createElement("p", null, "CONTROL-RESPONSABLE"),
    }),
  );

it("con las dos reglas, todo como antes: funciones, responsable y quitar", () => {
  const html = render(true, true);
  expect(html).toContain("Guitarra");
  expect(html).toContain("CONTROL-RESPONSABLE");
  expect(html).toContain("Quitar del equipo");
});

it("«asignar» sin poder editar la nómina: funciones sí, quitar no", () => {
  const html = render(true, false);
  expect(html).toContain("Guitarra");
  expect(html).not.toContain("Quitar del equipo");
});

it("poder editar la nómina sin «asignar» (p. ej. «Manejar integrantes»): quitar sí, funciones no", () => {
  const html = render(false, true);
  expect(html).toContain("Quitar del equipo");
  expect(html).not.toContain("Guitarra");
  expect(html).toContain("CONTROL-RESPONSABLE");
});

it("a un Responsable no se le ofrecen las funciones: dice quién las cambia", () => {
  const html = render(true, true, true);
  expect(html).not.toContain("Guitarra");
  expect(html).toContain(
    "Solo esta persona o Admin puede cambiar sus funciones.",
  );
  expect(html).toContain("Quitar del equipo");
  // Quien igual no las podía cambiar no necesita la aclaración.
  expect(render(false, true, true)).not.toContain("Solo esta persona o Admin");
});
