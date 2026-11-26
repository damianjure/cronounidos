import { existsSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Shell } from "@/components/shell";
import { visibleTabs } from "@/lib/entre-equipos";
import {
  menuGroups,
  navigationFor,
  ownsPath,
  type NavContext,
} from "@/lib/nav";

const mock = vi.hoisted(() => ({ context: null as NavContext | null }));
vi.mock("next/navigation", () => ({ usePathname: () => "/inicio" }));
vi.mock("@/components/use-nav-context", () => ({
  useNavContext: () => ({ context: mock.context, access: "approved" }),
}));
vi.mock("@/components/display-mode", () => ({
  useDisplayMode: () => ({ desktop: false, mobile: false }),
}));
vi.mock("@/app/auth/actions", () => ({ signOut: vi.fn() }));

const ctx = (over: Partial<NavContext> = {}): NavContext => ({
  admin: false,
  special: null,
  programLevel: null,
  areas: [],
  ...over,
});
const area = (level: "responsible" | "collaborator") => ({
  teamId: "t1",
  name: "Multimedia",
  level,
});

const inicio = ["Inicio", "/inicio", "house"];
const avisos = ["Avisos", "/respuestas", "user-check"];
const mas = ["Más", "/mas", "ellipsis-vertical"];
const servicio = ["Mi servicio", "/mi-servicio", "clipboard-list"];
const equipo = ["Equipo", "/mi-area/equipo", "clipboard-list"];
const crono = ["Crono", "/cronograma", "layout-list"];
const pedidos = ["Pedidos", "/pedidos", "sticky-note"];
const vivo = ["En vivo", "/en-vivo/m1", "radio"];
const cronoMenu = ["Cronograma", "/cronograma"];
const notas = ["Notas", "/notas"];
const notasYPedidos = ["Notas y pedidos", "/notas"];
const personas = ["Personas y equipos", "/personas"];
const historial = ["Historial", "/administracion/historial"];
const contenidos = ["Contenidos", "/cronograma/contenidos"];
const administracion = ["Administración", "/administracion/reportes"];
const commonMore = [
  ["Calendario", "/calendario"],
  ["Música por reunión", "/repertorio"],
  ["Canciones", "/canciones"],
  ["Mi cuenta", "/cuenta"],
];

const member = ctx({ areas: [area("collaborator")] });
const lead = ctx({ areas: [area("responsible")] });
const programMember = ctx({
  programLevel: "collaborator",
  areas: [{ ...area("collaborator"), name: "Programa" }],
});
const coordinator = ctx({
  programLevel: "responsible",
  programTeamId: "programa",
  areas: [{ ...area("responsible"), teamId: "programa", name: "Programa" }],
});
const admin = ctx({ admin: true });
const pastor = ctx({ special: "consulta" });
const withPastor = (context: NavContext) => ({
  ...context,
  special: "consulta" as const,
});

const leadMore = [
  cronoMenu,
  servicio.slice(0, 2),
  notasYPedidos,
  personas,
  historial,
];
const programMemberMore = [cronoMenu, notasYPedidos, contenidos, personas];
const coordinatorMore = [
  servicio.slice(0, 2),
  notasYPedidos,
  contenidos,
  personas,
  historial,
];
const adminMore = [notasYPedidos, contenidos, personas, administracion];

const roles = [
  {
    name: "Integrante",
    context: member,
    third: servicio,
    more: [notas, personas],
    coverage: false,
    tabs: [true, false],
  },
  {
    name: "Responsable",
    context: lead,
    third: equipo,
    more: leadMore,
    coverage: true,
    tabs: [true, true],
  },
  {
    name: "Integrante de Coordinación",
    context: programMember,
    third: servicio,
    more: programMemberMore,
    coverage: true,
    tabs: [true, true],
  },
  {
    name: "Coordinador",
    context: coordinator,
    third: crono,
    more: coordinatorMore,
    coverage: true,
    tabs: [true, true],
  },
  {
    name: "Admin",
    context: admin,
    third: crono,
    more: adminMore,
    coverage: true,
    tabs: [true, true],
  },
  {
    name: "Pastor solo",
    context: pastor,
    third: pedidos,
    more: [cronoMenu],
    coverage: false,
    tabs: [false, true],
  },
  {
    name: "Pastor + Integrante",
    context: withPastor(member),
    third: servicio,
    more: [cronoMenu, notasYPedidos, personas],
    coverage: false,
    tabs: [true, true],
  },
  {
    name: "Pastor + Responsable",
    context: withPastor(lead),
    third: equipo,
    more: leadMore,
    coverage: true,
    tabs: [true, true],
  },
  {
    name: "Pastor + Integrante de Coordinación",
    context: withPastor(programMember),
    third: servicio,
    more: programMemberMore,
    coverage: true,
    tabs: [true, true],
  },
  {
    name: "Pastor + Coordinador",
    context: withPastor(coordinator),
    third: crono,
    more: coordinatorMore,
    coverage: true,
    tabs: [true, true],
  },
  {
    name: "Pastor + Admin + Responsable",
    context: withPastor({ ...admin, areas: lead.areas }),
    third: crono,
    more: [equipo.slice(0, 2), servicio.slice(0, 2), ...adminMore],
    coverage: true,
    tabs: [true, true],
  },
  {
    name: "Coordinador + Responsable",
    context: { ...coordinator, areas: [...coordinator.areas, ...lead.areas] },
    third: crono,
    more: [equipo.slice(0, 2), ...coordinatorMore],
    coverage: true,
    tabs: [true, true],
  },
  {
    name: "Sin rol",
    context: ctx(),
    third: crono,
    more: [notasYPedidos],
    coverage: false,
    tabs: [false, true],
  },
];

function bar(context: NavContext) {
  mock.context = context;
  const html = renderToStaticMarkup(createElement(Shell, null, "Contenido"));
  const nav = html
    .split('aria-label="Navegación móvil">')[1]
    .split("</nav>")[0];
  return Array.from(
    nav.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g),
    ([, href, content]) => [
      content.match(/class="bottom-nav-label">([^<]+)</)?.[1],
      href,
      content.match(/class="lucide lucide-([\w-]+)/)?.[1],
    ],
  );
}

it.each(roles)(
  "$name: barra ordenada, Más sin duplicar y En vivo en su lugar",
  ({ context, third, more, coverage, tabs }) => {
    // A stale context with draft focus must never produce a link.
    const staleContext = {
      ...context,
      next: { meetingId: "m2", published: false },
    };
    expect(bar(staleContext)).toEqual([inicio, avisos, third, mas]);
    const nav = navigationFor(staleContext);
    expect(nav.more.map(({ label, href }) => [label, href]).sort()).toEqual(
      [...commonMore, ...more].sort(),
    );
    expect(nav.all).toEqual([...nav.primary, ...nav.more]);
    expect(new Set(nav.all.map(({ href }) => href)).size).toBe(nav.all.length);
    const calendar = nav.more.find(({ href }) => href === "/calendario")!;
    expect(ownsPath(calendar, "/cobertura/personas")).toBe(coverage);
    expect(visibleTabs(context)).toEqual({ notas: tabs[0], pedidos: tabs[1] });
    const people = nav.all.find(({ href }) => href === "/personas");
    expect(people?.readOnly).toBe(
      more.includes(personas) ? !context.admin : undefined,
    );
    const today = { ...staleContext, live: { meetingId: "m1" } };
    expect(bar(today)).toEqual([inicio, avisos, vivo, mas]);
    const displaced = third === crono ? cronoMenu : third.slice(0, 2);
    expect(
      navigationFor(today)
        .more.map(({ label, href }) => [label, href])
        .sort(),
    ).toEqual([...commonMore, ...more, displaced].sort());
  },
);

it("falls back to the common menu when the roles are unknown", () => {
  expect(navigationFor(null).all.map(({ label }) => label)).toEqual([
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

it.each(["anonymous", "pending", "loading", "unavailable"] as const)(
  "shows no internal navigation for %s",
  (access) =>
    expect(navigationFor(null, access)).toEqual({
      access,
      primary: [],
      more: [],
      all: [],
    }),
);

it("keeps every destination in one group and pointing to an existing page", () => {
  const exists = (href: string) => {
    const options = (prefix: string, rest: string[]): boolean => {
      if (!rest.length) return existsSync(`${prefix}/page.tsx`);
      const [head, ...tail] = rest;
      return [head, "[id]"].some(
        (name) =>
          existsSync(`${prefix}/${name}`) && options(`${prefix}/${name}`, tail),
      );
    };
    return ["src/app", "src/app/(interno)"].some((root) =>
      options(root, href.split("/").filter(Boolean)),
    );
  };
  const grouped = menuGroups.flatMap((g) => g.keys);
  expect(new Set(grouped).size).toBe(grouped.length);
  const contexts = roles.map(({ context }) => ({
    ...context,
    live: { meetingId: "m1" },
  }));
  for (const context of [null, ...contexts]) {
    for (const entry of navigationFor(context).all) {
      expect(exists(entry.href), `${entry.label} → ${entry.href}`).toBe(true);
      expect(grouped).toContain(entry.key);
    }
  }
});
