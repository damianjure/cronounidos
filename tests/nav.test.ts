import { describe, expect, it } from "vitest";
import { navigationFor, type NavContext } from "@/lib/nav";

const ctx = (over: Partial<NavContext> = {}): NavContext => ({
  admin: false,
  special: null,
  programLevel: null,
  areas: [],
  ...over,
});
const labels = (items: { label: string }[]) => items.map((i) => i.label);
const area = (level: "responsible" | "collaborator") => ({
  teamId: "t1",
  name: "Multimedia",
  level,
});

describe("navigationFor", () => {
  it("preserves the legacy fallback when access is unspecified", () => {
    expect(labels(navigationFor(null).all)).toEqual([
      "Inicio",
      "Cronograma",
      "Calendario",
      "Personas y equipos",
      "Confirmaciones",
      "Feedback",
      "Configuración",
    ]);
  });
  it("shows no internal navigation to a visitor", () => {
    const nav = navigationFor(null, "anonymous");
    expect(nav.all).toEqual([]);
    expect(nav.primary).toEqual([]);
    expect(nav.more).toEqual([]);
  });
  it("shows only public agenda and sign-out navigation to a pending member", () => {
    const nav = navigationFor(null, "pending");
    expect(nav.all).toEqual([]);
    expect(nav.primary).toEqual([]);
    expect(nav.more).toEqual([]);
    expect(nav.access).toBe("pending");
  });
  it("gives a plain member no Mi área, Personas or Administración", () => {
    const nav = navigationFor(ctx());
    const all = labels(nav.all);
    expect(all).not.toContain("Mi equipo");
    expect(all).not.toContain("Personas y equipos");
    expect(all).not.toContain("Administración");
    expect(all).toContain("Confirmaciones");
  });
  it("keeps Cronograma in the bottom bar for a Responsable, next to Mi equipo", () => {
    const nav = navigationFor(ctx({ areas: [area("responsible")] }));
    expect(labels(nav.primary)).toEqual([
      "Inicio",
      "Cronograma",
      "Mi equipo",
      "Calendario",
    ]);
    expect(labels(nav.all)).toContain("Mi equipo");
  });
  it.each(["collaborator"] as const)(
    "gives an Integrante (%s) the short menu: no Cronograma, Confirmaciones or Pedidos",
    (level) => {
      const nav = navigationFor(ctx({ areas: [area(level)] }));
      expect(labels(nav.primary)).toEqual([
        "Inicio",
        "Mi equipo",
        "Calendario",
      ]);
      expect(labels(nav.all)).toEqual([
        "Inicio",
        "Mi equipo",
        "Calendario",
        ...(level === "collaborator" ? ["Personas y equipos"] : []),
        "Biblioteca de canciones",
        "Repertorio y material",
        "Notas entre equipos",
        "Disponibilidad",
        "Feedback",
        "Configuración",
      ]);
    },
  );
  it("does not shorten the menu of a Consulta account that also has an area", () => {
    const nav = navigationFor(
      ctx({ special: "consulta", areas: [area("collaborator")] }),
    );
    expect(labels(nav.all)).toContain("Cronograma");
    expect(labels(nav.all)).toContain("Confirmaciones");
  });
  it("shows the Programa Responsable Personas, read-only, and no Administración", () => {
    const nav = navigationFor(ctx({ programLevel: "responsible" }));
    const personas = nav.all.find((i) => i.key === "personas");
    expect(personas).toMatchObject({ readOnly: true });
    expect(labels(nav.all)).not.toContain("Administración");
    expect(labels(nav.primary)).toEqual(["Inicio", "Cronograma", "Pedidos"]);
  });
  it("gives a Programa Colabora Cronograma and Personas, but not Administración", () => {
    const nav = navigationFor(
      ctx({
        programLevel: "collaborator",
        areas: [{ ...area("collaborator"), name: "Programa" }],
      }),
    );
    const all = labels(nav.all);
    expect(all).toContain("Cronograma");
    expect(all).toContain("Mi equipo");
    expect(all).toContain("Personas y equipos");
    expect(all).not.toContain("Administración");
  });
  it("lets Admin manage Personas and see Administración", () => {
    const nav = navigationFor(ctx({ admin: true, special: "admin" }));
    expect(nav.all.find((i) => i.key === "personas")?.readOnly).toBe(false);
    expect(labels(nav.all)).toContain("Administración");
  });
  it("adds tabs when someone has several roles", () => {
    const nav = navigationFor(
      ctx({ programLevel: "responsible", areas: [area("responsible")] }),
    );
    expect(labels(nav.all)).toEqual(
      expect.arrayContaining(["Mi equipo", "Personas y equipos"]),
    );
  });
  it("Consulta only sees the common menu", () => {
    expect(labels(navigationFor(ctx({ special: "consulta" })).all)).toEqual(
      labels(navigationFor(ctx()).all),
    );
  });
  it("sends everything outside the bottom bar to Más, with no duplicates", () => {
    const nav = navigationFor(
      ctx({ admin: true, areas: [area("responsible")] }),
    );
    const keys = [...nav.primary, ...nav.more].map((i) => i.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.sort()).toEqual(nav.all.map((i) => i.key).sort());
  });
  it("never offers more than four bottom-bar tabs besides Más", () => {
    expect(
      navigationFor(
        ctx({
          admin: true,
          areas: [area("responsible")],
          live: { meetingId: "m1" },
        }),
      ).primary.length,
    ).toBeLessThanOrEqual(4);
  });
  it("gives Admin Personas in the bottom bar and Mi área first in Más", () => {
    const nav = navigationFor(
      ctx({ admin: true, special: "admin", areas: [area("responsible")] }),
    );
    expect(labels(nav.primary)).toEqual([
      "Inicio",
      "Cronograma",
      "Personas y equipos",
    ]);
    expect(nav.more[0]?.label).toBe("Mi equipo");
  });
  it("puts En vivo in the bar on a meeting day for Producción and Admin", () => {
    for (const roles of [
      { programLevel: "responsible" as const },
      { admin: true },
    ]) {
      const nav = navigationFor(ctx({ ...roles, live: { meetingId: "m1" } }));
      expect(nav.primary[2]).toMatchObject({
        key: "enVivo",
        label: "En vivo",
        href: "/en-vivo/m1",
      });
      expect(labels(nav.all)).not.toContain("Próxima");
    }
  });
  it("offers Próxima in Más on other days: live if published, editor if draft", () => {
    const published = navigationFor(
      ctx({
        programLevel: "responsible",
        next: { meetingId: "m2", published: true },
      }),
    );
    expect(labels(published.primary)).not.toContain("En vivo");
    expect(published.more.slice(0, 4)).toEqual([
      expect.objectContaining({ label: "Calendario" }),
      expect.objectContaining({ label: "Matriz de cobertura" }),
      expect.objectContaining({ label: "Confirmaciones" }),
      expect.objectContaining({ label: "Próxima", href: "/en-vivo/m2" }),
    ]);
    const draft = navigationFor(
      ctx({ admin: true, next: { meetingId: "m3", published: false } }),
    );
    expect(draft.all.find((i) => i.key === "proxima")?.href).toBe(
      "/cronograma/m3",
    );
  });
  it("shows En vivo to any member on a meeting day, keeping Calendario otherwise", () => {
    const day = navigationFor(
      ctx({ areas: [area("collaborator")], live: { meetingId: "m1" } }),
    );
    expect(labels(day.primary)).toEqual(["Inicio", "Mi equipo", "En vivo"]);
    expect(day.primary.find((i) => i.key === "enVivo")?.href).toBe(
      "/en-vivo/m1",
    );
    const responsible = navigationFor(
      ctx({ areas: [area("responsible")], live: { meetingId: "m1" } }),
    );
    expect(labels(responsible.primary)).toEqual([
      "Inicio",
      "Cronograma",
      "Mi equipo",
      "En vivo",
    ]);
    const other = navigationFor(ctx({ areas: [area("collaborator")] }));
    expect(labels(other.primary)).toEqual([
      "Inicio",
      "Mi equipo",
      "Calendario",
    ]);
    expect(labels(other.all)).not.toContain("Próxima");
  });
});

// One table for every role, so a menu change shows up as a single, reviewable
// diff. Roles never grant access here; pages and RPCs still enforce their rules.
describe("navigation role matrix", () => {
  const common = [
    "confirmaciones",
    "canciones",
    "repertorio",
    "pedidos",
    "disponibilidad",
    "feedback",
    "configuracion",
  ];
  // A Responsable reads their own team in Personas (owner decision 3, 04/11/2026).
  const responsible = {
    primary: ["inicio", "cronograma", "miArea", "calendario"],
    more: [
      "cobertura",
      "confirmaciones",
      "personas",
      ...common
        .filter((k) => k !== "confirmaciones")
        .flatMap((k) =>
          k === "pedidos"
            ? [k, "notas"]
            : k === "configuracion"
              ? ["historial", k]
              : [k],
        ),
    ],
    personasReadOnly: true,
  };
  const integrante = {
    primary: ["inicio", "miArea", "calendario"],
    more: [
      "canciones",
      "repertorio",
      "notas",
      "disponibilidad",
      "feedback",
      "configuracion",
    ],
  };
  it.each([
    {
      role: "Admin",
      context: ctx({ admin: true, special: "admin" }),
      primary: ["inicio", "cronograma", "personas"],
      more: [
        "calendario",
        "cobertura",
        "confirmaciones",
        "canciones",
        "repertorio",
        "pedidos",
        "notas",
        "disponibilidad",
        "feedback",
        "administracion",
        "configuracion",
      ],
      personasReadOnly: false,
    },
    {
      role: "Producción",
      context: ctx({ programLevel: "responsible" }),
      primary: ["inicio", "cronograma", "pedidos"],
      more: [
        "calendario",
        "cobertura",
        "confirmaciones",
        "personas",
        "canciones",
        "repertorio",
        "notas",
        "disponibilidad",
        "feedback",
        "configuracion",
      ],
      personasReadOnly: true,
    },
    {
      role: "Consulta",
      context: ctx({ special: "consulta" }),
      primary: ["inicio", "cronograma", "calendario"],
      more: common,
    },
    {
      role: "Responsable",
      context: ctx({ areas: [area("responsible")] }),
      ...responsible,
    },
    {
      role: "Colabora",
      context: ctx({ areas: [area("collaborator")] }),
      ...integrante,
      more: ["personas", ...integrante.more],
      personasReadOnly: true,
    },
  ])(
    "$role sees exactly its menu",
    ({ context, primary, more, personasReadOnly }) => {
      const nav = navigationFor(context, "approved");
      expect(nav.primary.map((i) => i.key)).toEqual(primary);
      expect(nav.more.map((i) => i.key)).toEqual(more);
      expect(nav.all.map((i) => i.key)).toEqual([...primary, ...more]);
      const personas = nav.all.find((i) => i.key === "personas");
      if (personasReadOnly === undefined) expect(personas).toBeUndefined();
      else expect(personas?.readOnly).toBe(personasReadOnly);
      expect(nav.all.some((i) => i.key === "administracion")).toBe(
        context.admin,
      );
    },
  );
  it.each(["anonymous", "pending", "loading", "unavailable"] as const)(
    "%s sees no internal navigation",
    (access) => {
      const nav = navigationFor(ctx({ admin: true }), access);
      expect(nav).toEqual({ access, primary: [], more: [], all: [] });
    },
  );
});
