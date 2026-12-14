import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("@/app/(interno)/disponibilidad/actions", () => ({
  justifyUnavailable: vi.fn(),
}));
import { ResponsiblePicker } from "@/components/editor/responsible-picker";
import { assignList } from "@/lib/staffing/assign-list";
import {
  responsibleGroups,
  toggleResponsible,
  typedActions,
  type PickerData,
} from "@/lib/staffing/responsible-list";

const people = [
  { id: "a", name: "Ana Ficticia" },
  { id: "b", name: "Beto Ejemplo" },
  { id: "c", name: "Caro Prueba" },
];
const facts = {
  asked: true,
  canSaid: new Set(["a"]),
  offered: new Set<string>(),
  cannot: new Set<string>(),
  unsure: new Set<string>(),
  away: new Set(["b"]),
  otherRoles: new Map<string, string[]>(),
  lastServed: new Map<string, string>(),
};
const data: PickerData = {
  day: "2026-12-20",
  failed: false,
  teams: [
    {
      id: "t1",
      unchecked: false,
      groups: assignList(people.slice(0, 2), facts),
    },
  ],
};
const base = {
  people,
  data,
  teamId: "t1",
  query: "",
  day: "2026-12-20",
  unavailable: new Set(["b"]),
};
const shape = (input: typeof base) =>
  responsibleGroups(input).groups.map((g) => [
    g.title,
    g.people.map((p) => p.id),
  ]);

it("starts on the team with the same groups as the posts", () => {
  expect(shape(base)).toEqual([
    ["Pueden", ["a"]],
    ["No pueden", ["b"]],
  ]);
});

it("searches the whole directory and keeps outsiders apart", () => {
  expect(shape({ ...base, query: "car" })).toEqual([["Otras personas", ["c"]]]);
  expect(shape({ ...base, query: "ana" })).toEqual([["Pueden", ["a"]]]);
});

it("«Todos» never says anyone can, but knows the absences", () => {
  const { groups } = responsibleGroups({ ...base, teamId: "" });
  expect(groups.map((g) => g.title)).toEqual(["Personas"]);
  const rows = groups[0].people;
  expect(rows.find((p) => p.id === "a")?.detail).toBe("");
  expect(rows.find((p) => p.id === "b")?.away).toBe(true);
});

it("shows one list when nobody was asked for the day", () => {
  const quiet = {
    ...data,
    teams: [
      {
        id: "t1",
        unchecked: false,
        groups: assignList(people, { ...facts, asked: false }),
      },
    ],
  };
  expect(shape({ ...base, data: quiet }).map(([title]) => title)).toEqual([
    "Equipo",
  ]);
});

it("still lists everyone when the reading failed, and says so", () => {
  const out = responsibleGroups({
    ...base,
    data: { day: "2026-12-20", failed: true, teams: [] },
  });
  expect(out.groups[0].people).toHaveLength(3);
  expect(out.notice).toBe("No pudimos leer quién puede ese día.");
});

it("drops answers read for another date", () => {
  expect(shape({ ...base, day: "2026-12-27" }).map(([t]) => t)).toEqual([
    "Personas",
  ]);
});

it("one tap adds, another removes, and a saved one comes back as it was", () => {
  const added = toggleResponsible([], "a", "t1", undefined);
  expect(added.responsibles).toEqual([
    { assignmentId: null, personId: "a", teamId: "t1", roleId: null },
  ]);
  expect(toggleResponsible(added.responsibles, "a", "t1").responsibles).toEqual(
    [],
  );
  const saved = [
    { assignmentId: "s1", personId: "a", teamId: "t1", roleId: "r1" },
  ];
  const off = toggleResponsible(saved, "a", "");
  expect(toggleResponsible([], "a", "", off.removed).responsibles).toEqual(
    saved,
  );
});

it("offers guest and create only while typing, create only with permission", () => {
  expect(typedActions("", true)).toEqual({ guest: false, create: false });
  expect(typedActions("Zoe", false)).toEqual({ guest: true, create: false });
  expect(typedActions("Zoe", true)).toEqual({ guest: true, create: true });
});

it("lists people without typing and without an add button", () => {
  const html = renderToStaticMarkup(
    createElement(ResponsiblePicker, {
      people,
      data,
      teams: [{ id: "t1", name: "Sonido" }],
      teamId: "t1",
      onTeam: () => {},
      day: "2026-12-20",
      unavailable: new Set(["b"]),
      selected: new Set(["a"]),
      canCreatePerson: false,
      disabled: false,
      onToggle: () => {},
      onGuest: () => {},
      onCreatePerson: async () => true,
    }),
  );
  expect(html).toContain('aria-pressed="true"');
  expect(html).toContain("Ana Ficticia");
  expect(html).toContain("Todos");
  expect(html).not.toContain("como invitado");
  expect(html).not.toContain("Agregar responsable");
});
