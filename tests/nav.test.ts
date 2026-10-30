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
  it("keeps today's menu while the role is unknown (loading, offline, visitor)", () => {
    const nav = navigationFor(null);
    expect(labels(nav.all)).toEqual([
      "Inicio",
      "Cronograma",
      "Calendario",
      "Personas y equipos",
      "Confirmaciones",
      "Mi feedback",
      "Configuración",
    ]);
    expect(labels(nav.primary)).toEqual(["Inicio", "Cronograma", "Calendario"]);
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
      expect(labels(nav.primary)).toEqual(["Inicio", "Mi área", "Cronograma"]);
      expect(labels(nav.all)).toContain("Mi área");
    },
  );
  it("shows Producción Personas, read-only, and no Administración", () => {
    const nav = navigationFor(ctx({ special: "production" }));
    const personas = nav.all.find((i) => i.key === "personas");
    expect(personas).toMatchObject({ readOnly: true });
    expect(labels(nav.all)).not.toContain("Administración");
    expect(labels(nav.primary)).toEqual(["Inicio", "Cronograma", "Calendario"]);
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
  it("never offers more than three bottom-bar tabs", () => {
    expect(
      navigationFor(ctx({ admin: true, areas: [area("responsible")] })).primary,
    ).toHaveLength(3);
  });
});
