import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  accessSummary,
  describeRole,
  levelRoleKey,
  roleGrants,
  specialRoleKey,
  type RoleKey,
} from "@/lib/area-roles";
import { RoleSelect } from "@/components/personas/role-select";

const keys: RoleKey[] = [
  "member",
  "program_member",
  "responsible",
  "coordinator",
  "admin",
];

// Phrases decided by the owner on 25/11/2026 (docs/DECISIONS.md, «Descripción
// del rol al elegirlo»).
const summaries: Record<RoleKey, string> = {
  member: "Recibe sus asignaciones, las confirma y marca su disponibilidad",
  responsible:
    "Arma su equipo: consulta disponibilidad, asigna puestos y suma o quita integrantes",
  program_member: "Edita el borrador de la reunión y lo envía a revisión",
  coordinator: "Arma y publica las reuniones y conduce el vivo",
  admin:
    "Todo lo anterior, más cuentas, permisos y nombrar Responsables en cualquier equipo",
};

describe("describeRole", () => {
  it("has a name and the approved phrase for every selectable role", () => {
    expect(
      Object.fromEntries(keys.map((k) => [k, describeRole(k).summary])),
    ).toEqual(summaries);
    expect(describeRole("program_member").name).toBe(
      "Integrante de Coordinación",
    );
    expect(describeRole("coordinator").name).toBe("Coordinador de reunión");
    expect(describeRole("responsible").name).toBe("Responsable");
    expect(describeRole("member").name).toBe("Integrante");
  });

  it("derives what each role can see, publish and conduct from its grants", () => {
    for (const key of keys) {
      const own = [{ id: "own", name: "su equipo" }];
      const expected = accessSummary(roleGrants(key), own);
      const d = describeRole(key);
      expect(d.view).toEqual(expected.view);
      expect(d.publish).toBe(expected.publish);
      expect(d.conduct).toBe(expected.conduct);
      expect(d.full).toContain(`Puede ver: ${expected.view.join(", ")}`);
      expect(d.full).toContain(
        `Puede publicar: ${expected.publish ? "Sí" : "No"}`,
      );
      expect(d.full).toContain(
        `Puede conducir: ${expected.conduct ? "Sí" : "No"}`,
      );
    }
  });

  it("matches the expected powers of each role", () => {
    const power = (k: RoleKey) =>
      [describeRole(k).publish, describeRole(k).conduct] as const;
    expect(power("member")).toEqual([false, false]);
    expect(power("program_member")).toEqual([false, false]);
    expect(power("responsible")).toEqual([false, false]);
    expect(power("coordinator")).toEqual([true, true]);
    expect(power("admin")).toEqual([true, true]);
    expect(describeRole("responsible").view).toEqual([
      "Programa publicado",
      "Contenido de su equipo",
    ]);
    expect(describeRole("admin").view).toContain("Todos los equipos");
    expect(describeRole("program_member").full).toContain(
      "Planificar (en toda la organización)",
    );
    expect(describeRole("responsible").full).toContain(
      "Asignar (en su equipo)",
    );
  });

  it("lists the Coordinator's powers over teams without a Responsable", () => {
    const full = describeRole("coordinator").full;
    expect(full).toEqual(
      expect.arrayContaining([
        "Aprobar o devolver lo enviado a revisión",
        "Iniciar y cerrar el vivo",
        "Proponer tareas a otros equipos",
        "Nombrar Integrantes en cualquier equipo",
        "Nombrar o retirar Responsables e invitar Responsables y Pastor en los equipos sin Responsable que gestiona Coordinación",
        "Ver cumpleaños, notas y contactos de todos",
      ]),
    );
    expect(describeRole("responsible").full.join(" ")).not.toContain(
      "sin Responsable",
    );
  });
});

describe("role keys", () => {
  it("tells Coordinación apart from a plain team", () => {
    expect(levelRoleKey("collaborator", "program")).toBe("program_member");
    expect(levelRoleKey("responsible", "program")).toBe("coordinator");
    expect(levelRoleKey("collaborator", null)).toBe("member");
    expect(levelRoleKey("collaborator")).toBe("member");
    expect(levelRoleKey("responsible", "music")).toBe("responsible");
  });
  it("only Admin is a special role with a description", () => {
    expect(specialRoleKey("admin")).toBe("admin");
    expect(specialRoleKey("consulta")).toBeNull();
    expect(specialRoleKey(null)).toBeNull();
  });
});

// The grants in area-roles.ts mirror the ones the database gives. Reading the
// migration keeps the two from drifting apart silently.
describe("grants follow the database", () => {
  const sql = (file: string) =>
    readFileSync(`supabase/migrations/${file}`, "utf8");
  const arrays = (text: string, re: RegExp) =>
    [...(re.exec(text)?.[1].matchAll(/'(\w+)'/g) ?? [])].map((m) => m[1]);
  const perms = (key: RoleKey) =>
    roleGrants(key)
      .map((g) => g.permission)
      .sort();
  it("Coordinación's Responsable and Integrante packages", () => {
    const text = sql("20261103091300_area_switches.sql");
    expect(
      arrays(text, /when 'responsible' then array\[([^\]]*)\]/).sort(),
    ).toEqual(perms("coordinator"));
    // plan and edit_schedule are fixed; read_people and read_content start on.
    const fixed = arrays(text, /when 'collaborator' then array\[([^\]]*)\]/);
    expect(perms("program_member")).toEqual(
      [...fixed, "read_people", "read_content"].sort(),
    );
  });
  it("a team Responsable's team-scoped grants", () => {
    const text = sql("20261123110000_team_responsible_acceptance.sql");
    expect(
      arrays(text, /foreach action in array array\[([^\]]*)\]/).sort(),
    ).toEqual(perms("responsible"));
  });
});

describe("RoleSelect", () => {
  const options = (["member", "responsible"] as const).map((key) => ({
    value: key === "member" ? "collaborator" : "responsible",
    label: describeRole(key).name,
    description: describeRole(key),
  }));
  const render = (defaultValue: string) =>
    renderToStaticMarkup(
      createElement(RoleSelect, {
        name: "area:t1",
        label: "Música",
        emptyLabel: "Sin rol en este equipo",
        defaultValue,
        options,
      }),
    );

  it("shows the description of the chosen role with the full list folded", () => {
    const html = render("responsible");
    expect(html).toContain(summaries.responsible);
    expect(html).not.toContain(summaries.member);
    expect(html).toContain("Ver todo lo que puede");
    expect(html).toContain("Puede publicar: No");
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('name="area:t1"');
  });
  it("shows nothing before a role is chosen and keeps the empty option", () => {
    const html = render("");
    expect(html).not.toContain("Ver todo lo que puede");
    expect(html).toContain("Sin rol en este equipo");
  });
});
