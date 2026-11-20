import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  bottomLabel,
  menuGroups,
  navigationFor,
  ownsPath,
  type NavContext,
} from "@/lib/nav";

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

const live = { meetingId: "m1" };
const keys = (items: { key: string }[]) => items.map((i) => i.key);

describe("navigationFor", () => {
  it("falls back to the common menu when the roles are unknown", () => {
    const nav = navigationFor(null);
    expect(labels(nav.primary)).toEqual(["Inicio", "Avisos", "Cronograma"]);
    expect(labels(nav.all)).toEqual([
      "Inicio",
      "Avisos",
      "Cronograma",
      "Calendario",
      "Música por reunión",
      "Notas y pedidos",
      "Canciones",
      "Personas y equipos",
      "Mi cuenta",
    ]);
  });
  it("shows no internal navigation unless the person is approved", () => {
    for (const access of [
      "anonymous",
      "pending",
      "loading",
      "unavailable",
    ] as const)
      expect(navigationFor(null, access)).toEqual({
        access,
        primary: [],
        more: [],
        all: [],
      });
  });
  it("puts Avisos second in the bottom bar for every role", () => {
    for (const context of [
      ctx(),
      ctx({ admin: true }),
      ctx({ programLevel: "responsible" }),
      ctx({ areas: [area("responsible")] }),
      ctx({ areas: [area("collaborator")] }),
      ctx({ special: "consulta" }),
    ])
      expect(navigationFor(context).primary.slice(0, 2)).toMatchObject([
        { key: "inicio", href: "/inicio" },
        { key: "respuestas", href: "/respuestas" },
      ]);
  });
  it("never offers more than four bottom-bar tabs, with or without a live meeting", () => {
    for (const liveNow of [undefined, live])
      for (const context of [
        ctx({ admin: true, areas: [area("responsible")] }),
        ctx({ areas: [area("responsible")] }),
        ctx({ areas: [area("collaborator")] }),
        ctx({ special: "consulta" }),
        ctx({ programLevel: "collaborator", areas: [area("collaborator")] }),
      ])
        expect(
          navigationFor({ ...context, live: liveNow }).primary.length,
        ).toBeLessThanOrEqual(4);
  });
  it("keeps Calendario in the bar for an Integrante and sends it to Cobertura for the rest", () => {
    expect(
      keys(navigationFor(ctx({ areas: [area("collaborator")] })).primary),
    ).toEqual(["inicio", "respuestas", "miArea", "calendario"]);
    for (const context of [
      ctx({ admin: true }),
      ctx({ programLevel: "responsible" }),
      ctx({ areas: [area("responsible")] }),
    ]) {
      const nav = navigationFor(context);
      expect(keys(nav.all)).not.toContain("calendario");
      expect(nav.more.find((i) => i.key === "cobertura")).toMatchObject({
        href: "/calendario",
        label: "Cobertura",
      });
    }
  });
  it("«Cobertura» abre en la pestaña Calendario y sigue marcada en las demás", () => {
    const nav = navigationFor(ctx({ programLevel: "responsible" }));
    const cobertura = nav.all.find((i) => i.key === "cobertura")!;
    expect(cobertura.href).toBe("/calendario");
    for (const path of ["/calendario", "/cobertura", "/cobertura/personas"])
      expect(ownsPath(cobertura, path), path).toBe(true);
    expect(ownsPath(cobertura, "/cronograma")).toBe(false);
  });
  it("un Colabora de Programa ve «Cobertura» (lo que la pantalla le muestra), no «Calendario»", () => {
    const nav = navigationFor(ctx({ programLevel: "collaborator" }));
    expect(keys(nav.all)).toContain("cobertura");
    expect(keys(nav.all)).not.toContain("calendario");
  });
  it("En vivo takes the place of the last work item on a meeting day", () => {
    const href = "/en-vivo/m1";
    expect(
      navigationFor(ctx({ areas: [area("collaborator")], live })).primary,
    ).toMatchObject([
      { key: "inicio" },
      { key: "respuestas" },
      { key: "miArea" },
      { key: "enVivo", href },
    ]);
    expect(
      navigationFor(ctx({ areas: [area("responsible")], live })).primary,
    ).toMatchObject([
      { key: "inicio" },
      { key: "respuestas" },
      { key: "cronograma" },
      { key: "enVivo", href },
    ]);
    for (const roles of [
      { programLevel: "responsible" as const },
      { admin: true },
    ]) {
      const nav = navigationFor(ctx({ ...roles, live }));
      expect(keys(nav.primary)).toEqual([
        "inicio",
        "respuestas",
        "cronograma",
        "enVivo",
      ]);
      expect(keys(nav.all)).not.toContain("proxima");
    }
  });
  it("offers Próxima in Más on other days: live if published, editor if draft", () => {
    const published = navigationFor(
      ctx({
        programLevel: "responsible",
        next: { meetingId: "m2", published: true },
      }),
    );
    expect(published.more.find((i) => i.key === "proxima")?.href).toBe(
      "/en-vivo/m2",
    );
    const draft = navigationFor(
      ctx({ admin: true, next: { meetingId: "m3", published: false } }),
    );
    expect(draft.all.find((i) => i.key === "proxima")?.href).toBe(
      "/cronograma/m3",
    );
    expect(
      keys(navigationFor(ctx({ areas: [area("collaborator")] })).all),
    ).not.toContain("proxima");
  });
  it("renames «Repertorio y material» to «Música por reunión», in the Reuniones group", () => {
    const nav = navigationFor(ctx({ admin: true }));
    expect(nav.all.find((i) => i.key === "repertorio")).toMatchObject({
      href: "/repertorio",
      label: "Música por reunión",
    });
    expect(labels(nav.all)).not.toContain("Repertorio y material");
    expect(menuGroups.find((g) => g.keys.includes("repertorio"))?.title).toBe(
      "Reuniones",
    );
  });
  it("points the repointed screens at their new routes", () => {
    const nav = navigationFor(ctx({ admin: true }));
    const href = (key: string) => nav.all.find((i) => i.key === key)?.href;
    expect(href("respuestas")).toBe("/respuestas");
    expect(href("personas")).toBe("/personas");
    expect(href("cuenta")).toBe("/cuenta");
    expect(href("notas")).toBe("/notas");
    expect(href("administracion")).toBe("/administracion/reportes");
  });
  it("never lists the retired entries or the public agenda", () => {
    const old = [
      "/confirmaciones",
      "/disponibilidad",
      "/feedback",
      "/configuracion",
      "/pedidos",
      "/completar-perfil",
      "/",
    ];
    for (const context of [
      null,
      ctx(),
      ctx({ admin: true, special: "admin" }),
      ctx({ programLevel: "responsible" }),
      ctx({ areas: [area("responsible")] }),
      ctx({ areas: [area("collaborator")] }),
    ]) {
      const nav = navigationFor(context);
      for (const entry of nav.all) {
        expect(old).not.toContain(entry.href);
        expect(entry.label).not.toMatch(/Agenda pública|Planificación/);
      }
    }
  });
  it("lets only Admin see Administración and manage Personas", () => {
    const admin = navigationFor(ctx({ admin: true, special: "admin" }));
    expect(admin.all.find((i) => i.key === "personas")?.readOnly).toBe(false);
    expect(keys(admin.all)).toContain("administracion");
    const producer = navigationFor(ctx({ programLevel: "responsible" }));
    expect(producer.all.find((i) => i.key === "personas")?.readOnly).toBe(true);
    expect(keys(producer.all)).not.toContain("administracion");
  });
  it("shows Contenidos only to whoever can edit meetings", () => {
    for (const context of [
      ctx({ admin: true }),
      ctx({ programLevel: "responsible" }),
      ctx({ programLevel: "collaborator", areas: [area("collaborator")] }),
    ])
      expect(keys(navigationFor(context).all)).toContain("contenidos");
    for (const context of [
      ctx(),
      ctx({ special: "consulta" }),
      ctx({ areas: [area("responsible")] }),
      ctx({ areas: [area("collaborator")] }),
    ])
      expect(keys(navigationFor(context).all)).not.toContain("contenidos");
  });
  it("names the entre-equipos screen by what the person can use", () => {
    const name = (c: NavContext) =>
      navigationFor(c).all.find((i) => i.key === "notas")?.label;
    expect(name(ctx({ areas: [area("collaborator")] }))).toBe("Notas");
    expect(name(ctx({ admin: true }))).toBe("Notas y pedidos");
    expect(name(ctx({ areas: [area("responsible")] }))).toBe("Notas y pedidos");
  });
});

// One table for every role, so a menu change shows up as a single, reviewable
// diff. Roles never grant access here; pages and RPCs still enforce their rules.
describe("navigation role matrix", () => {
  it.each([
    {
      role: "Admin",
      context: ctx({ admin: true, special: "admin" }),
      primary: ["inicio", "respuestas", "cronograma"],
      more: [
        "cobertura",
        "repertorio",
        "notas",
        "canciones",
        "contenidos",
        "personas",
        "administracion",
        "cuenta",
      ],
      personasReadOnly: false,
    },
    {
      role: "Programa Responsable",
      context: ctx({ programLevel: "responsible" }),
      primary: ["inicio", "respuestas", "cronograma"],
      more: [
        "cobertura",
        "repertorio",
        "notas",
        "canciones",
        "contenidos",
        "personas",
        "cuenta",
      ],
      personasReadOnly: true,
    },
    {
      role: "Programa Colabora",
      context: ctx({
        programLevel: "collaborator",
        areas: [{ ...area("collaborator"), name: "Programa" }],
      }),
      primary: ["inicio", "respuestas", "cronograma", "miArea"],
      more: [
        "cobertura",
        "repertorio",
        "notas",
        "canciones",
        "contenidos",
        "personas",
        "cuenta",
      ],
      personasReadOnly: true,
    },
    {
      role: "Consulta",
      context: ctx({ special: "consulta" }),
      primary: ["inicio", "respuestas", "cronograma", "calendario"],
      more: ["repertorio", "notas", "canciones", "cuenta"],
    },
    {
      role: "Responsable de equipo",
      context: ctx({ areas: [area("responsible")] }),
      primary: ["inicio", "respuestas", "cronograma", "miArea"],
      more: [
        "cobertura",
        "repertorio",
        "notas",
        "canciones",
        "personas",
        "historial",
        "cuenta",
      ],
      personasReadOnly: true,
    },
    {
      role: "Integrante (Colabora)",
      context: ctx({ areas: [area("collaborator")] }),
      primary: ["inicio", "respuestas", "miArea", "calendario"],
      more: ["repertorio", "notas", "canciones", "personas", "cuenta"],
      personasReadOnly: true,
    },
    {
      role: "Sin rol",
      context: ctx(),
      primary: ["inicio", "respuestas", "cronograma", "calendario"],
      more: ["repertorio", "notas", "canciones", "cuenta"],
    },
  ])(
    "$role sees exactly its menu",
    ({ context, primary, more, personasReadOnly }) => {
      const nav = navigationFor(context, "approved");
      expect(keys(nav.primary)).toEqual(primary);
      expect(keys(nav.more)).toEqual(more);
      expect(keys(nav.all)).toEqual([...primary, ...more]);
      const personas = nav.all.find((i) => i.key === "personas");
      if (personasReadOnly === undefined) expect(personas).toBeUndefined();
      else expect(personas?.readOnly).toBe(personasReadOnly);
      expect(keys(nav.all).includes("administracion")).toBe(context.admin);
    },
  );
  it("sends everything outside the bottom bar to Más, with no duplicates", () => {
    const nav = navigationFor(
      ctx({ admin: true, areas: [area("responsible")] }),
    );
    const all = [...nav.primary, ...nav.more].map((i) => i.key);
    expect(new Set(all).size).toBe(all.length);
    expect(all).toEqual(nav.all.map((i) => i.key));
  });
});

// Nothing in the menu may point to a page that does not exist, and every key
// belongs to exactly one group (the sidebar and «Más» draw from the same list).
describe("navigation destinations", () => {
  const exists = (href: string) => {
    const segments = href.split("?")[0].split("/").filter(Boolean);
    const options = (prefix: string, rest: string[]): boolean => {
      if (!rest.length) return existsSync(`${prefix}/page.tsx`);
      const [head, ...tail] = rest;
      return [head, "[id]"].some(
        (name) =>
          existsSync(`${prefix}/${name}`) && options(`${prefix}/${name}`, tail),
      );
    };
    return ["src/app", "src/app/(interno)"].some((root) =>
      options(root, segments),
    );
  };
  const everyone = [
    ctx({ admin: true, special: "admin", live, areas: [area("responsible")] }),
    ctx({
      programLevel: "responsible",
      next: { meetingId: "m2", published: false },
    }),
    ctx({
      programLevel: "responsible",
      next: { meetingId: "m2", published: true },
    }),
    ctx({ programLevel: "collaborator", areas: [area("collaborator")] }),
    ctx({ areas: [area("responsible")] }),
    ctx({ areas: [area("collaborator")] }),
    ctx({ special: "consulta" }),
    ctx(),
  ];
  it("every link of every role is an existing page", () => {
    for (const context of [null, ...everyone])
      for (const entry of navigationFor(context).all)
        expect(exists(entry.href), `${entry.label} → ${entry.href}`).toBe(true);
  });
  it("every key is in exactly one group", () => {
    const grouped = menuGroups.flatMap((g) => g.keys);
    expect(new Set(grouped).size).toBe(grouped.length);
    for (const context of [null, ...everyone])
      for (const entry of navigationFor(context).all)
        expect(grouped).toContain(entry.key);
  });
});

describe("bottomLabel", () => {
  it("shortens the long names only for the bottom bar", () => {
    expect(bottomLabel({ key: "cronograma", label: "Cronograma" })).toBe(
      "Crono",
    );
    expect(bottomLabel({ key: "calendario", label: "Calendario" })).toBe(
      "Fechas",
    );
    expect(bottomLabel({ key: "respuestas", label: "Avisos" })).toBe("Avisos");
    expect(bottomLabel({ key: "miArea", label: "Mi equipo" })).toBe("Equipo");
    expect(bottomLabel({ key: "inicio", label: "Inicio" })).toBe("Inicio");
  });
});
