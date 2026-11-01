import { describe, expect, it } from "vitest";
import { navigationFor, type NavContext } from "@/lib/nav";

const ctx = (over: Partial<NavContext> = {}): NavContext => ({
  admin: false,
  special: null,
  areas: [],
  ...over,
});
const labels = (items: { label: string }[]) => items.map((i) => i.label);
const area = (level: "responsible" | "collaborator" | "viewer") => ({
  teamId: "t1",
  name: "Multimedia",
  level,
});

describe("navigationFor", () => {
  it("preserves the legacy fallback when access is unspecified", () => {
    expect(labels(navigationFor(null).all)).toEqual([
      "Inicio",
      "Crono",
      "Calendario",
      "Personas y equipos",
      "Confirmaciones",
      "Mi feedback",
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
    expect(all).not.toContain("Mi área");
    expect(all).not.toContain("Personas y equipos");
    expect(all).not.toContain("Administración");
    expect(all).toContain("Confirmaciones");
  });
  it.each(["responsible", "collaborator", "viewer"] as const)(
    "adds Mi área for %s and puts it in the bottom bar",
    (level) => {
      const nav = navigationFor(ctx({ areas: [area(level)] }));
      expect(labels(nav.primary)).toEqual([
        "Inicio",
        "Mi área",
        "Crono",
        "Calendario",
      ]);
      expect(labels(nav.all)).toContain("Mi área");
    },
  );
  it("shows Producción Personas, read-only, and no Administración", () => {
    const nav = navigationFor(ctx({ special: "production" }));
    const personas = nav.all.find((i) => i.key === "personas");
    expect(personas).toMatchObject({ readOnly: true });
    expect(labels(nav.all)).not.toContain("Administración");
    expect(labels(nav.primary)).toEqual(["Inicio", "Crono", "Pedidos"]);
  });
  it("lets Admin manage Personas and see Administración", () => {
    const nav = navigationFor(ctx({ admin: true, special: "admin" }));
    expect(nav.all.find((i) => i.key === "personas")?.readOnly).toBe(false);
    expect(labels(nav.all)).toContain("Administración");
  });
  it("adds tabs when someone has several roles", () => {
    const nav = navigationFor(
      ctx({ special: "production", areas: [area("responsible")] }),
    );
    expect(labels(nav.all)).toEqual(
      expect.arrayContaining(["Mi área", "Personas y equipos"]),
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
    expect(labels(nav.primary)).toEqual(["Inicio", "Crono", "Personas y equipos"]);
    expect(nav.more[0]?.label).toBe("Mi área");
  });
  it("puts En vivo in the bar on a meeting day for Producción and Admin", () => {
    for (const roles of [{ special: "production" as const }, { admin: true }]) {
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
      ctx({ special: "production", next: { meetingId: "m2", published: true } }),
    );
    expect(labels(published.primary)).not.toContain("En vivo");
    expect(published.more.slice(0, 3)).toEqual([
      expect.objectContaining({ label: "Calendario" }),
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
  it("shows En vivo to an assigned person only on that day, keeping Calendario otherwise", () => {
    const day = navigationFor(
      ctx({ areas: [area("collaborator")], live: { meetingId: "m1" } }),
    );
    expect(labels(day.primary)).toEqual(["Inicio", "Mi área", "Crono", "En vivo"]);
    const other = navigationFor(ctx({ areas: [area("collaborator")] }));
    expect(labels(other.primary)).toEqual([
      "Inicio",
      "Mi área",
      "Crono",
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
  const member = {
    primary: ["inicio", "miArea", "cronograma", "calendario"],
    more: common,
  };
  it.each([
    {
      role: "Admin",
      context: ctx({ admin: true, special: "admin" }),
      primary: ["inicio", "cronograma", "personas"],
      more: [
        "calendario",
        "confirmaciones",
        "canciones",
        "repertorio",
        "pedidos",
        "disponibilidad",
        "feedback",
        "administracion",
        "configuracion",
      ],
      personasReadOnly: false,
    },
    {
      role: "Producción",
      context: ctx({ special: "production" }),
      primary: ["inicio", "cronograma", "pedidos"],
      more: [
        "calendario",
        "confirmaciones",
        "personas",
        "canciones",
        "repertorio",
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
    { role: "Responsable", context: ctx({ areas: [area("responsible")] }), ...member },
    { role: "Colabora", context: ctx({ areas: [area("collaborator")] }), ...member },
    { role: "Solo ve", context: ctx({ areas: [area("viewer")] }), ...member },
  ])("$role sees exactly its menu", ({ context, primary, more, personasReadOnly }) => {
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
  });
  it.each(["anonymous", "pending", "loading"] as const)(
    "%s sees no internal navigation",
    (access) => {
      const nav = navigationFor(ctx({ admin: true }), access);
      expect(nav).toEqual({ access, primary: [], more: [], all: [] });
    },
  );
});
