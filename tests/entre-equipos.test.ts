import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { pendingToAnswer, unreadNotes, visibleTabs } from "@/lib/entre-equipos";
import { EntreEquiposHeader } from "@/components/entre-equipos-tabs";
import type { NavContext } from "@/lib/nav";

const ctx = (over: Partial<NavContext>): NavContext => ({
  admin: false,
  special: null,
  programLevel: null,
  areas: [],
  ...over,
});
const area = (level: "responsible" | "collaborator") => ({
  teamId: "t",
  name: "Sonido",
  level,
});

describe("qué pestañas ve cada rol (igual que el menú)", () => {
  it("un Integrante (Colabora) ve solo Notas", () => {
    for (const level of ["collaborator"] as const)
      expect(visibleTabs(ctx({ areas: [area(level)] }))).toEqual({
        notas: true,
        pedidos: false,
      });
  });
  it("un Responsable, Programa y Admin ven las dos", () => {
    const both = { notas: true, pedidos: true };
    expect(visibleTabs(ctx({ areas: [area("responsible")] }))).toEqual(both);
    expect(visibleTabs(ctx({ admin: true }))).toEqual(both);
    expect(visibleTabs(ctx({ programLevel: "responsible" }))).toEqual(both);
  });
  it("sin equipo ni rol de producción ve solo Pedidos; sin contexto, las dos", () => {
    expect(visibleTabs(ctx({}))).toEqual({ notas: false, pedidos: true });
    expect(visibleTabs(null)).toEqual({ notas: true, pedidos: true });
  });
});

describe("números de las pestañas", () => {
  it("Notas cuenta las no leídas de la bandeja", () => {
    const n = (unread: boolean, archived: boolean) =>
      ({ unread, archived }) as never;
    expect(unreadNotes([n(true, false), n(true, true), n(false, false)])).toBe(
      1,
    );
  });
  it("Pedidos cuenta los pendientes que le tocan responder", () => {
    const r = (state: string, canAnswer: boolean) =>
      ({ state, canAnswer }) as never;
    expect(
      pendingToAnswer([
        r("pending", true),
        r("pending", false),
        r("answered", true),
      ]),
    ).toBe(1);
  });
});

describe("encabezado", () => {
  const html = (tabs: ("notas" | "pedidos")[]) =>
    renderToStaticMarkup(
      EntreEquiposHeader({
        current: "pedidos",
        state: { tabs, counts: { notas: 1, pedidos: 2 } },
      }),
    );
  it("con dos pestañas las muestra con su número", () => {
    const out = html(["notas", "pedidos"]);
    expect(out).toContain('href="/notas"');
    expect(out).toContain('aria-current="page"');
    expect(out).toMatch(/Notas[\s\S]*1/);
  });
  it("con una sola no dibuja pestañas", () => {
    const out = html(["notas"]);
    expect(out).toContain("Entre equipos");
    expect(out).not.toContain("<nav");
  });
});

describe("textos y rutas", () => {
  const read = (f: string) => readFileSync(f, "utf8");
  it("las reglas viven en los formularios y no en subtítulos", () => {
    const notas = read("src/app/(interno)/notas/page.tsx");
    const pedidos = read("src/app/(interno)/pedidos/page.tsx");
    expect(notas).not.toContain("Dejá una nota a uno o varios equipos");
    expect(notas).toContain("Mencionar a (opcional)");
    expect(notas).toContain("solo la leen quien la escribe");
    expect(pedidos).not.toContain("Un pedido tiene una reunión");
    expect(pedidos).toContain("La primera respuesta lo cierra.");
  });
  it("el detalle vuelve a «Entre equipos» y las rutas viejas siguen", () => {
    expect(read("src/app/(interno)/notas/[id]/page.tsx")).toContain(
      "← Entre equipos",
    );
    for (const f of ["notas/page", "notas/[id]/page", "pedidos/page"])
      expect(() => read(`src/app/(interno)/${f}.tsx`)).not.toThrow();
  });
});
