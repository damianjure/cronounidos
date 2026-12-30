import { existsSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Shell } from "@/components/shell";
import {
  menuGroups,
  navigationFor,
  ownsPath,
  type NavContext,
} from "@/lib/nav";
import { readAppCss } from "./helpers/app-css";

const mock = vi.hoisted(() => ({
  context: null as NavContext | null,
  counts: null as { pending: number | null; unread: number | null } | null,
}));
// The shell reads the number from one shared store; here it is set by hand.
vi.mock("@/components/bandeja/count-badge", async (original) => ({
  ...(await original<typeof import("@/components/bandeja/count-badge")>()),
  useBandejaCounts: () => mock.counts,
}));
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
const bandeja = ["Bandeja", "/bandeja", "inbox"];
const mas = ["Más", "/mas", "menu"];
const servicio = ["Mi servicio", "/mi-servicio", "clipboard-list"];
const equipo = ["Equipo", "/mi-area", "clipboard-list"];
const crono = ["Reuniones", "/cronograma", "layout-list"];
const vivo = ["En vivo", "/en-vivo/m1", "radio"];
const cronoMenu = ["Reuniones", "/cronograma"];
const personas = ["Personas y equipos", "/personas"];
const historial = ["Historial", "/administracion/historial"];
const administracion = ["Administración", "/administracion/reportes"];
const commonMore = [
  ["Recursos", "/recursos"],
  ["Mi cuenta", "/cuenta"],
];
// 30/12/2026: «Recursos» has nothing for who is only Pastor.
const commonFor = (name: string) =>
  name === "Pastor solo" ? commonMore.slice(1) : commonMore;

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

const leadMore = [cronoMenu, servicio.slice(0, 2), personas, historial];
const programMemberMore = [servicio.slice(0, 2), personas];
// 22/12/2026: Admin and Coordinación get «Equipo» in «Más».
const coordinatorMore = [
  equipo.slice(0, 2),
  servicio.slice(0, 2),
  personas,
  historial,
];
const adminMore = [equipo.slice(0, 2), personas, historial, administracion];

const roles = [
  {
    name: "Integrante",
    context: member,
    third: crono,
    more: [servicio.slice(0, 2), personas],
    coverage: false,
  },
  {
    name: "Responsable",
    context: lead,
    third: equipo,
    more: leadMore,
    coverage: true,
  },
  {
    name: "Integrante de Coordinación",
    context: programMember,
    third: crono,
    more: programMemberMore,
    coverage: true,
  },
  {
    name: "Coordinador",
    context: coordinator,
    third: crono,
    more: coordinatorMore,
    coverage: true,
  },
  {
    name: "Admin",
    context: admin,
    third: crono,
    more: adminMore,
    coverage: true,
  },
  {
    name: "Pastor solo",
    context: pastor,
    third: crono,
    more: [],
    coverage: false,
  },
  {
    name: "Pastor + Integrante",
    context: withPastor(member),
    third: crono,
    more: [servicio.slice(0, 2), personas],
    coverage: false,
  },
  {
    name: "Pastor + Responsable",
    context: withPastor(lead),
    third: equipo,
    more: leadMore,
    coverage: true,
  },
  {
    name: "Pastor + Integrante de Coordinación",
    context: withPastor(programMember),
    third: crono,
    more: programMemberMore,
    coverage: true,
  },
  {
    name: "Pastor + Coordinador",
    context: withPastor(coordinator),
    third: crono,
    more: coordinatorMore,
    coverage: true,
  },
  {
    name: "Pastor + Admin + Responsable",
    context: withPastor({ ...admin, areas: lead.areas }),
    third: crono,
    more: [equipo.slice(0, 2), servicio.slice(0, 2), ...adminMore.slice(1)],
    coverage: true,
  },
  {
    name: "Coordinador + Responsable",
    context: { ...coordinator, areas: [...coordinator.areas, ...lead.areas] },
    third: crono,
    more: coordinatorMore,
    coverage: true,
  },
  {
    name: "Sin rol",
    context: ctx(),
    third: crono,
    more: [],
    coverage: false,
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
  ({ name, context, third, more, coverage }) => {
    const common = commonFor(name);
    // A stale context with draft focus must never produce a link.
    const staleContext = {
      ...context,
      next: { meetingId: "m2", published: false },
    };
    expect(bar(staleContext)).toEqual([inicio, bandeja, third, mas]);
    const nav = navigationFor(staleContext);
    expect(nav.more.map(({ label, href }) => [label, href]).sort()).toEqual(
      [...common, ...more].sort(),
    );
    expect(nav.all).toEqual([...nav.primary, ...nav.more]);
    expect(new Set(nav.all.map(({ href }) => href)).size).toBe(nav.all.length);
    // One «Reuniones» entry owns both views and, with coverage, its matrices.
    const meetings = nav.all.find(({ href }) => href === "/cronograma")!;
    expect(ownsPath(meetings, "/calendario")).toBe(true);
    expect(ownsPath(meetings, "/cobertura/personas")).toBe(coverage);
    expect(nav.all.some(({ href }) => href === "/calendario")).toBe(false);
    // «Notas» and «Pedidos» left the menu: the Bandeja is their only entry, and
    // it also marks a note's own page (alsoPaths /notas).
    expect(
      nav.all.some(({ href }) =>
        /^\/(notas|pedidos|respuestas|avisos)/.test(href),
      ),
    ).toBe(false);
    const inbox = nav.all.find(({ href }) => href === "/bandeja")!;
    expect(ownsPath(inbox, "/notas/n1")).toBe(true);
    expect(ownsPath(inbox, "/bandeja")).toBe(true);
    const people = nav.all.find(({ href }) => href === "/personas");
    expect(people?.readOnly).toBe(
      more.includes(personas) ? !context.admin : undefined,
    );
    const today = { ...staleContext, live: { meetingId: "m1" } };
    expect(bar(today)).toEqual([inicio, bandeja, vivo, mas]);
    const displaced = third === crono ? cronoMenu : third.slice(0, 2);
    expect(
      navigationFor(today)
        .more.map(({ label, href }) => [label, href])
        .sort(),
    ).toEqual([...common, ...more, displaced].sort());
  },
);

// DECISIONS 25/11/2026, «Recursos» en «Más»: «Barra de abajo solo con lo que usa
// todo el rol: Integrante «Inicio · Avisos · Mi servicio · Más»; Responsable
// «Inicio · Avisos · Equipo · Más»; Coordinador «Inicio · Avisos · Crono · Más»;
// Pastor «Inicio · Avisos · Pedidos · Más». (Simplificar por rol: «Avisos»,
// «Notas» y «Pedidos» pasaron a la «Bandeja»; Integrante y Pastor ven «Reuniones»
// y «Mi servicio» queda en «Más».) En día de reunión «En vivo» sigue
// reemplazando a la tercera para quien opera.» Y «Calendario pasa a «Más»».
// DECISIONS 10/12/2026: «Una sola entrada «Reuniones» con la elección
// «Calendario / Lista» visible arriba.» L2: la barra dice «Reus».
// DECISIONS 13/12/2026: dice «Reuniones», la palabra entera.
it("la barra de abajo tiene solo lo que usa todo el rol y «Reuniones» reúne Calendario y Lista", () => {
  const expected: [string, NavContext, string[]][] = [
    ["Integrante", member, ["Inicio", "Bandeja", "Reuniones", "Más"]],
    ["Responsable", lead, ["Inicio", "Bandeja", "Equipo", "Más"]],
    ["Coordinador", coordinator, ["Inicio", "Bandeja", "Reuniones", "Más"]],
    ["Pastor", pastor, ["Inicio", "Bandeja", "Reuniones", "Más"]],
    ["Admin", admin, ["Inicio", "Bandeja", "Reuniones", "Más"]],
  ];
  for (const [role, context, labels] of expected) {
    mock.context = context;
    const html = renderToStaticMarkup(createElement(Shell, null, "Contenido"));
    const nav = html
      .split('aria-label="Navegación móvil">')[1]
      .split("</nav>")[0];
    expect(
      [...nav.matchAll(/bottom-nav-label">([^<]+)</g)].map((m) => m[1]),
      role,
    ).toEqual(labels);
    // Calendario ya no es una entrada propia: es una vista de «Reuniones».
    expect(nav, role).not.toContain("/calendario");
    expect(
      navigationFor(context).all.map(({ label, href }) => [label, href]),
      role,
    ).toContainEqual(["Reuniones", "/cronograma"]);
    expect(
      navigationFor(context).all.some(({ label }) => label === "Calendario"),
      role,
    ).toBe(false);
    // Ni «Fechas» (etiqueta corta vieja, DECISIONS L1007) ni una pestaña de Recursos.
    expect(nav, role).not.toContain("Fechas");
  }
});

it("en día de reunión «En vivo» reemplaza la tercera entrada de quien opera", () => {
  mock.context = { ...member, live: { meetingId: "m1" } };
  const html = renderToStaticMarkup(createElement(Shell, null, "Contenido"));
  const nav = html
    .split('aria-label="Navegación móvil">')[1]
    .split("</nav>")[0];
  expect(
    [...nav.matchAll(/bottom-nav-label">([^<]+)</g)].map((m) => m[1]),
  ).toEqual(["Inicio", "Bandeja", "En vivo", "Más"]);
});

it("falls back to the common menu when the roles are unknown", () => {
  expect(navigationFor(null).all.map(({ label }) => label)).toEqual([
    "Inicio",
    "Bandeja",
    "Reuniones",
    "Recursos",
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

it("bottom bar links carry their own accessible name and hide the label only when the page itself is zoomed", () => {
  // The name is the label, or «Bandeja, 4 esperan respuesta» when it has a number.
  mock.context = member;
  mock.counts = { pending: 4, unread: 0 };
  const names = badgeLinks(member).map(linkName);
  expect(names).toEqual([
    "Bandeja, 4 esperan respuesta",
    "Bandeja, 4 esperan respuesta",
  ]);
  const css = readAppCss();
  expect(css).toMatch(
    /@media \(max-width: 260px\) \{\s*\.bottom-nav-label \{\s*display: none;/,
  );
  // The phone's font size never hides the labels: their size has a cap.
  expect(css).toMatch(
    /\.bottom-nav a \{[^}]*font-size: var\(--text-fixed-box\);/,
  );
});

it("every bottom bar link keeps a name when the stylesheet hides its label", () => {
  mock.context = member;
  for (const counts of [
    { pending: 0, unread: 0 },
    { pending: 4, unread: 0 },
  ]) {
    mock.counts = counts;
    const html = renderToStaticMarkup(createElement(Shell, null, "Contenido"));
    const bar = html.slice(html.indexOf('class="bottom-nav"'));
    const names = Array.from(
      bar
        .slice(0, bar.indexOf("</nav>"))
        .matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g),
      ([, attributes, content]) =>
        attributes.match(/aria-label="([^"]*)"/)?.[1] ??
        // display: none takes the label out of the accessibility tree too.
        content
          .replace(/<span class="bottom-nav-label"[^>]*>[\s\S]*?<\/span>/g, "")
          .replace(
            /<(svg|span)\b[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/\1>/g,
            "",
          )
          .replace(/<[^>]+>/g, "")
          .trim(),
    );
    expect(names.length).toBeGreaterThan(2);
    expect(names.filter((name) => !name)).toEqual([]);
    expect(names).toContain("Más");
    expect(names).toContain(
      counts.pending ? "Bandeja, 4 esperan respuesta" : "Bandeja",
    );
  }
});

// The name a screen reader computes: aria-label, else the content that is not
// aria-hidden. An aria-label replaces the content and axe flags one that skips
// a drawn number, so it is allowed only on a link with no mark drawn on it.
function linkName({ tag, content }: { tag: string; content: string }) {
  const label = tag.slice(0, tag.indexOf(">")).match(/aria-label="([^"]*)"/);
  if (label) {
    expect(content).not.toMatch(/more-count|notice-dot/);
    return label[1];
  }
  return content
    .replace(/<(svg|span)\b[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/\1>/g, "")
    .replace(/<[^>]+>/g, "")
    .trim();
}

// Simplificar por rol, B2: the number rides on «Bandeja» in the bar and in the
// desktop menu, with its own accessible name; no other entry carries one.
function badgeLinks(context: NavContext) {
  mock.context = context;
  const html = renderToStaticMarkup(createElement(Shell, null, "Contenido"));
  return Array.from(
    html.matchAll(/<a\b[^>]*href="(\/bandeja)"[^>]*>([\s\S]*?)<\/a>/g),
    ([tag, , content]) => ({ tag, content }),
  );
}

it("«Bandeja» shows the number in the bottom bar and the desktop menu, named for who reads it", () => {
  mock.counts = { pending: 4, unread: 2 };
  const links = badgeLinks(member);
  // The sidebar link and the bottom bar link.
  expect(links).toHaveLength(2);
  for (const link of links) {
    expect(linkName(link)).toBe("Bandeja, 4 esperan respuesta");
    expect(link.content).toContain(">4<");
  }
  mock.counts = { pending: 1, unread: 0 };
  expect(linkName(badgeLinks(member)[0])).toBe("Bandeja, 1 espera respuesta");
  // The number never lands on another destination.
  mock.context = member;
  const html = renderToStaticMarkup(createElement(Shell, null, "Contenido"));
  expect(html.match(/more-count/g)).toHaveLength(2);
});

it("«Bandeja» shows a dot when only something is unread and nothing when a read failed", () => {
  mock.counts = { pending: 0, unread: 3 };
  const [dot] = badgeLinks(member);
  expect(linkName(dot)).toBe("Bandeja, hay algo sin leer");
  expect(dot.content).toContain("notice-dot");
  for (const unknown of [
    null,
    { pending: null, unread: 5 },
    { pending: 0, unread: 0 },
  ]) {
    mock.counts = unknown;
    for (const link of badgeLinks(member)) {
      expect(linkName(link)).toBe("Bandeja");
      expect(link.content).not.toMatch(/more-count|notice-dot/);
    }
  }
});

it("the header has no bell any more: Avisos live in the Bandeja", () => {
  mock.counts = null;
  mock.context = member;
  const html = renderToStaticMarkup(createElement(Shell, null, "Contenido"));
  expect(html).not.toContain("notice-bell");
  expect(html).not.toContain('href="/avisos"');
});
