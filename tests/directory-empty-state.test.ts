import { expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/personas",
}));
import {
  DirectoryView,
  type DirectoryViewProps,
} from "../src/components/directory/directory-view";

const base: DirectoryViewProps = {
  storageScope: "org:user",
  people: [],
  teams: [],
  initialView: "personas",
  selectedTeam: null,
  addPerson: null,
  addTeam: null,
  generalRoles: null,
};
const render = (props: Partial<DirectoryViewProps>) =>
  renderToStaticMarkup(createElement(DirectoryView, { ...base, ...props }));

it("does not blame a permission when the directory is empty and the user can add people", () => {
  const html = render({
    addPerson: createElement("button", null, "Agregar persona"),
  });
  expect(html).toContain("Todavía no hay personas cargadas");
  expect(html).toContain("Agregar persona");
  expect(html).not.toContain(
    "Tu cuenta no puede ver personas de otros equipos",
  );
});
it("keeps the permission explanation for a user who cannot add people", () => {
  const html = render({});
  expect(html).toContain("Tu cuenta no puede ver personas de otros equipos");
  expect(html).not.toContain("Todavía no hay personas cargadas");
});
it("keeps the search hint when there are people but none match", () => {
  const html = render({
    people: [
      {
        id: "p1",
        name: "Ana Ficticia",
        active: true,
        teamIds: [],
        roles: [],
        account: null,
      },
    ],
    addPerson: createElement("button", null, "Agregar persona"),
    initialView: "personas",
  });
  expect(html).not.toContain("Todavía no hay personas cargadas");
});

// Audit 29/12/2026: «1 integrante · 0 roles» for a team the account cannot read.
it("counts only the teams this account reads; of the others, who leads them", () => {
  const team = (over: object) => ({
    id: "t1",
    name: "Sonido",
    active: true,
    members: null,
    roles: null,
    lead: "Carla Domínguez",
    detail: null,
    ...over,
  });
  const rowOf = (over: object, selectedTeam: string | null = null) =>
    render({ initialView: "equipos", teams: [team(over)], selectedTeam });
  const small = (html: string) => html.match(/<small>(.*?)<\/small>/)?.[1];
  expect(small(rowOf({ members: 9, roles: 6 }))).toBe(
    "9 integrantes · 6 funciones",
  );
  expect(small(rowOf({ members: 1, roles: 1 }))).toBe(
    "1 integrante · 1 función",
  );
  expect(small(rowOf({}))).toBe("Responsable: Carla Domínguez");
  expect(small(rowOf({ lead: "" }))).toBeUndefined();
  expect(small(rowOf({ lead: "", active: false }))).toBe("Inactivo");
  // An integrante reads the people of their team, not its functions.
  expect(small(rowOf({ members: 9 }))).toBe("9 integrantes");
  // Opened, the same.
  expect(rowOf({}, "t1")).toContain(
    '<p class="muted">Responsable: Carla Domínguez</p>',
  );
  expect(rowOf({ members: 9, roles: 6 }, "t1")).toContain(
    "9 integrantes · Responsable: Carla Domínguez",
  );
});
