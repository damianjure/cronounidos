import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import type { AddableTeam } from "@/lib/add-person";

const m = vi.hoisted(() => ({ view: "search" as string | null }));
vi.mock("server-only", () => ({}));
vi.mock("@/components/ui/use-guarded-stack", () => ({
  useGuardedStack: () => ({ current: m.view, dialog: null }),
}));
vi.mock("@/components/ui/detail-sheet", () => ({
  DetailSheet: ({
    title,
    children,
    footer,
  }: Record<string, import("react").ReactNode>) => [
    `[${title}]`,
    children,
    footer,
  ],
}));
vi.mock("@/app/(interno)/agregar-persona-actions", () => ({
  loadAddPeople: vi.fn(),
}));
vi.mock("@/app/(interno)/team-person-request-actions", () => ({
  askTeamPerson: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: vi.fn() }));
import { AddPersonSheet } from "@/components/team/add-person-sheet";

const team = (over: Partial<AddableTeam> = {}): AddableTeam => ({
  id: "t1",
  name: "Música",
  mode: "direct",
  confirmer: null,
  create: "team",
  invite: true,
  ...over,
});
const ask = (confirmer: string | null) =>
  team({ mode: "ask", confirmer, create: null, invite: false });
const render = (props: Parameters<typeof AddPersonSheet>[0]) =>
  renderToStaticMarkup(createElement(AddPersonSheet, props));
const full = { teams: [], roles: [], canContact: true, canAdmin: false };
beforeEach(() => {
  m.view = "search";
});

it("says who confirms before anything is typed, and offers no link there", () => {
  const html = render({ teams: [ask("Ana Ficticia")] });
  expect(html).toContain("Lo confirma Ana Ficticia.");
  expect(html).not.toContain("Enlace o QR");
  expect(render({ teams: [ask(null)] })).toContain("Lo confirma Admin.");
});
it("who adds directly reads nothing about confirming and keeps the link and the QR", () => {
  const html = render({ teams: [team()], team: "t1" });
  expect(html).toContain("[Agregar a Música]");
  expect(html).not.toContain("Lo confirma");
  expect(html).toContain("Enlace o QR");
  expect(render({ teams: [team({ invite: false })] })).not.toContain(
    "Enlace o QR",
  );
});
it("with several teams it asks for one, as pills and never a select", () => {
  const html = render({
    teams: [team(), { ...ask("Ana"), id: "t2", name: "Sonido" }],
  });
  expect(html.match(/team-pill"/g)).toHaveLength(2);
  expect(html).not.toContain("<select");
  expect(html).not.toContain("Lo confirma");
});
it("Pastor, Responsable and the long form only for whoever has them", () => {
  const plain = render({ teams: [team()] });
  expect(plain).not.toContain("Invitar a Pastor o Responsable");
  expect(plain).not.toContain("Cargar con todos los datos");
  const all = render({
    teams: [team()],
    access: { people: [], options: [] },
    full,
  });
  expect(all).toContain("Invitar a Pastor o Responsable");
  expect(all).toContain("Cargar con todos los datos");
});
it("the new person is asked for with a note and without functions, or stored", () => {
  m.view = "new";
  const asked = render({ teams: [ask("Ana")] });
  expect(asked).toContain("Pedir alta");
  expect(asked).toContain("Nota (opcional)");
  const stored = render({ teams: [team()] });
  expect(stored).toContain("Agregar al equipo");
  expect(stored).not.toContain("Nota (opcional)");
});
it("without a team nor the long form there is no button", () => {
  m.view = null;
  expect(render({ teams: [] })).toBe("");
  expect(render({ teams: [], full })).toContain("Agregar persona");
});
