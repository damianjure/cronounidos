import { beforeEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  nav: vi.fn(),
  live: vi.fn(),
  groups: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/components/meeting/meeting-nav", async (original) => ({
  ...(await original<typeof import("@/components/meeting/meeting-nav")>()),
  MeetingNav: () => null,
}));
vi.mock("@/lib/live-actions", () => ({
  readLive: m.live,
}));
vi.mock("@/lib/meeting-nav", async (original) => ({
  ...(await original<typeof import("@/lib/meeting-nav")>()),
  loadMeetingNav: m.nav,
  loadPersonasNav: m.nav,
}));
import {
  canSendObservation,
  canShareProgram,
  hasPersonas,
  programaHref,
  visibleMoments,
  type MeetingNav,
} from "../src/lib/meeting-nav";
import { MeetingMoments } from "../src/components/meeting/meeting-nav";
import { liveNowNext } from "../src/lib/live/now-next";
import Personas from "../src/app/(interno)/cronograma/[id]/personas/page";
import Cierre from "../src/app/(interno)/cronograma/[id]/cierre/page";
import EnVivo from "../src/app/(interno)/cronograma/[id]/en-vivo/page";

const id = "11111111-1111-4111-8111-111111111111";
const base: MeetingNav = {
  title: "Culto del domingo",
  date: "2026-11-22",
  status: "published",
  published: true,
  canPlan: false,
  canEdit: false,
  canShare: false,
  canStaff: false,
  teams: [],
};
const planner: MeetingNav = {
  ...base,
  canPlan: true,
  canEdit: true,
  canShare: true,
  canStaff: true,
  // The live session already started: Cierre has something to close.
  liveStarted: true,
};
const loaded = (data: MeetingNav) => ({ kind: "loaded", data });
const labels = (html: string, aria: string) => {
  const nav = html.match(
    new RegExp(`<nav[^>]*aria-label="${aria}"[^>]*>(.*?)</nav>`),
  );
  return nav
    ? [...nav[1].matchAll(/<a [^>]*>(.*?)<\/a>/g)].map((x) =>
        // The tabs of Preparar start with a decorative icon: the name is the text.
        x[1].replace(/<[^>]*>/g, ""),
      )
    : null;
};
const draw = (
  nav: MeetingNav,
  moment: "preparar" | "envivo" | "cierre",
  sub?: "programa" | "personas",
) => renderToStaticMarkup(h(MeetingMoments, { id, nav, moment, sub }));

beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.groups },
  });
  m.groups.mockResolvedValue({ data: [], error: null });
});

it("quien planifica ve En vivo y Cierre en la misma fila; el actual queda marcado", () => {
  const html = draw(planner, "envivo");
  expect(labels(html, "Secciones de la reunión")).toEqual([
    "Programa",
    "Personas",
    "En vivo",
    "Cierre",
  ]);
  expect(html).toMatch(
    new RegExp(`aria-current="page" href="/cronograma/${id}/en-vivo"`),
  );
  expect(html).toContain(`href="/cronograma/${id}/cierre"`);
});

it("cada rol conserva lo que ya veía: momentos según publicación, estado y permiso", () => {
  expect(visibleMoments(base)).toEqual(["preparar", "envivo"]);
  expect(
    visibleMoments({ ...base, status: "draft", published: false }),
  ).toEqual(["preparar"]);
  expect(visibleMoments({ ...base, status: "cancelled" })).toEqual([
    "preparar",
  ]);
  expect(visibleMoments({ ...base, status: "finished" })).toEqual([
    "preparar",
    "envivo",
    "cierre",
  ]);
  // Quien planifica conserva En vivo aunque sea borrador (la pestaña ya existía).
  expect(
    visibleMoments({ ...planner, status: "draft", published: false }),
  ).toEqual(["preparar", "envivo", "cierre"]);
});

it("el editor no repite el «⋮»: comparte desde el de su barra", () => {
  const editor = readFileSync(
    "src/app/(interno)/cronograma/[id]/editor-content.tsx",
    "utf8",
  );
  expect(editor.match(/share=\{false\}/g)).toHaveLength(2);
  expect(editor.match(/<ShareProgramLink id=\{id\} \/>/g)).toHaveLength(2);
});

it("«Compartir programa» va dentro de «⋮» en el encabezado, con su regla de permiso", () => {
  const html = draw(planner, "preparar", "programa");
  expect(html).toContain('aria-label="Más acciones"');
  expect(html).toMatch(
    /class="overflow-menu-panel">.*?>Compartir programa<\/a>/,
  );
  expect(html.match(/Compartir/g)).toHaveLength(1);
  expect(html).toContain(`href="/cronograma/${id}/compartir"`);
  expect(canShareProgram(planner)).toBe(true);
  expect(
    canShareProgram({ ...planner, published: false, status: "draft" }),
  ).toBe(false);
  expect(canShareProgram({ ...planner, status: "cancelled" })).toBe(false);
  expect(canShareProgram({ ...planner, canShare: false })).toBe(false);
  expect(
    draw({ ...planner, canShare: false }, "preparar", "programa"),
  ).not.toContain("Compartir");
  // Without anything to offer there is no «⋮».
  expect(
    draw({ ...planner, canShare: false }, "preparar", "programa"),
  ).not.toContain("Más acciones");
});

it("una sola fila: Programa y Personas van con En vivo y Cierre", () => {
  const html = draw(planner, "preparar", "programa");
  expect(labels(html, "Secciones de la reunión")).toEqual([
    "Programa",
    "Personas",
    "En vivo",
    "Cierre",
  ]);
  expect(html).toMatch(
    /aria-current="page" href="\/cronograma\/[^"]+">(<svg[^>]*>.*?<\/svg>)?Programa/,
  );
  expect(draw(planner, "cierre")).not.toContain("reunion-sub");
  // Sin nada que mostrar en Personas, la pestaña no aparece.
  expect(hasPersonas(base)).toBe(false);
  expect(draw(base, "preparar", "programa")).not.toContain("Personas");
  // The content of a team lives in Programa now: a team alone does not open Personas.
  expect(hasPersonas({ ...base, teams: [{ id, name: "Sonido" }] })).toBe(false);
});

it("Programa abre el editor para quien edita y la consulta para el resto", () => {
  expect(programaHref(id, planner)).toBe(`/cronograma/${id}`);
  expect(programaHref(id, base)).toBe(`/cronograma/${id}/ver`);
  expect(
    programaHref(id, { ...planner, canEdit: false, status: "finished" }),
  ).toBe(`/cronograma/${id}/ver`);
});

it("una reunión publicada se abre en «Ver» para quien edita y no publica", () => {
  const drafter = { ...planner, canPublish: false };
  expect(programaHref(id, drafter)).toBe(`/cronograma/${id}/ver`);
  // Drafts keep opening the editor, and so does whoever publishes.
  expect(programaHref(id, { ...drafter, status: "draft" })).toBe(
    `/cronograma/${id}`,
  );
  expect(programaHref(id, { ...planner, canPublish: true })).toBe(
    `/cronograma/${id}`,
  );
});

it("la observación la envía cualquiera, también quien edita (y no en una reunión cancelada)", () => {
  expect(canSendObservation(base)).toBe(true);
  expect(canSendObservation(planner)).toBe(true);
  expect(canSendObservation({ ...planner, status: "cancelled" })).toBe(false);
  expect(canSendObservation({ ...base, status: "cancelled" })).toBe(false);
  expect(canSendObservation({ ...base, status: "finished" })).toBe(false);
});

const OLD_ROUTES = [
  /\/cronograma\/[^"]+\/puestos/,
  /\/cronograma\/[^"]+\/participantes/,
  /\/cronograma\/[^"]+\/equipos\//,
  /\/confirmaciones/,
];
const answers =
  (over: Record<string, unknown> = {}) =>
  (name: string) => {
    if (name in over) return Promise.resolve(over[name]);
    const empty = { data: [], error: null };
    if (name === "get_meeting_staffing")
      return Promise.resolve({
        error: null,
        data: {
          meetingId: id,
          title: "Culto del domingo",
          version: 1,
          closed: false,
          teams: [
            {
              id,
              name: "Cámara",
              configure: true,
              roles: [],
              people: [],
              positions: [],
            },
          ],
        },
      });
    if (name === "get_team_block_notes")
      return Promise.resolve({
        error: null,
        data: { meetingId: id, version: 1, title: "x", blocks: [] },
      });
    return Promise.resolve(
      name === "has_permission" ? { data: false, error: null } : empty,
    );
  };
const table = () => {
  const chain: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_t, key: string) =>
        key === "maybeSingle"
          ? () => Promise.resolve({ data: { name: "Sonido" }, error: null })
          : key === "then"
            ? (done: (v: unknown) => unknown) =>
                Promise.resolve({ data: [], error: null }).then(done)
            : () => chain,
    },
  );
  return chain;
};

it("Personas muestra solo las secciones que cada rol alcanza y no manda a las cuatro pantallas viejas", async () => {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "user" },
    client: { rpc: m.groups, from: table },
  });
  m.nav.mockResolvedValue(loaded({ ...base, teams: [{ id, name: "Sonido" }] }));
  m.groups.mockImplementation(
    answers({
      list_meeting_groups: { data: null, error: { message: "Forbidden" } },
    }),
  );
  let html = renderToStaticMarkup(
    await Personas({ params: Promise.resolve({ id }) }),
  );
  expect(html).not.toContain("Contenido por equipo");
  expect(html).not.toContain(">Equipos</h2>");
  expect(html).not.toContain("Participantes");
  for (const old of OLD_ROUTES) expect(html).not.toMatch(old);

  m.nav.mockResolvedValue(loaded(planner));
  m.groups.mockImplementation(answers());
  html = renderToStaticMarkup(
    await Personas({ params: Promise.resolve({ id }) }),
  );
  expect(html).toContain(">Equipos</h2>");
  expect(html).toContain("Cámara");
  expect(html).toContain("Participantes");
  expect(html).toContain('name="back" value="personas"');
  for (const old of OLD_ROUTES) expect(html).not.toMatch(old);
  expect(html).not.toContain("Ver respuestas");
  expect(html).not.toContain("Confirmaciones<");

  m.nav.mockResolvedValue(loaded(base));
  html = renderToStaticMarkup(
    await Personas({ params: Promise.resolve({ id }) }),
  );
  expect(html).toContain("No tenés acceso a esto");
  expect(html).toContain('href="/inicio"');
  expect(html).not.toContain(base.title);
});

it("Cierre conserva el acceso denegado dentro de la iglesia sin cargar secciones", async () => {
  m.nav.mockResolvedValue(loaded(base));
  const html = renderToStaticMarkup(
    await Cierre({ params: Promise.resolve({ id }) }),
  );
  expect(html).toContain("No tenés acceso a esto");
  expect(html).toContain('href="/inicio"');
  expect(html).not.toContain(base.title);
  expect(m.groups).not.toHaveBeenCalled();
});

const meetingPages = [
  ["Personas", Personas],
  ["Cierre", Cierre],
  ["En vivo", EnVivo],
] as const;

it.each(meetingPages)(
  "%s muestra el fallo de la carga y permite reintentar",
  async (_name, page) => {
    m.nav.mockResolvedValue({ kind: "failure" });
    const html = renderToStaticMarkup(
      await page({ params: Promise.resolve({ id }) }),
    );
    expect(html).toContain("<h1>No se pudo cargar</h1>");
    expect(html).toContain('role="alert"');
    expect(html).toMatch(/<button[^>]*>Reintentar<\/button>/);
    expect(html).not.toContain("No tenés acceso");
    expect(html).not.toContain(base.title);
    expect(m.live).not.toHaveBeenCalled();
    expect(m.groups).not.toHaveBeenCalled();
  },
);

// Personas contesta «No encontramos» como elemento (un notFound() tardío obliga
// a hidratar: ~1,4 s con CPU ×4); Cierre y En vivo siguen con notFound().
it("Personas dice «No encontramos esta reunión» como HTML para una reunión ausente o ajena", async () => {
  m.nav.mockResolvedValue({ kind: "not-found" });
  const html = renderToStaticMarkup(
    await Personas({ params: Promise.resolve({ id }) }),
  );
  expect(html).toContain("<h1>No encontramos esta reunión</h1>");
  expect(m.live).not.toHaveBeenCalled();
  expect(m.groups).not.toHaveBeenCalled();
});

it.each([
  ["Cierre", Cierre],
  ["En vivo", EnVivo],
] as const)(
  "%s responde notFound para una reunión ausente o ajena",
  async (_name, page) => {
    m.nav.mockResolvedValue({ kind: "not-found" });
    // En vivo asks whether it is a parallel program: it cannot be read either.
    const absent = {
      select: () => absent,
      eq: () => absent,
      maybeSingle: async () => ({ data: null, error: null }),
    };
    m.access.mockResolvedValue({
      state: "approved",
      orgId: "org",
      client: { rpc: m.groups, from: () => absent },
    });
    await expect(page({ params: Promise.resolve({ id }) })).rejects.toThrow(
      "NOT_FOUND",
    );
    expect(m.live).not.toHaveBeenCalled();
    expect(m.groups).not.toHaveBeenCalled();
  },
);

it("En vivo niega una pantalla sin permiso cuando la reunión pertenece a la iglesia", async () => {
  m.nav.mockResolvedValue(loaded({ ...base, status: "cancelled" }));
  const html = renderToStaticMarkup(
    await EnVivo({ params: Promise.resolve({ id }) }),
  );
  expect(html).toContain("No tenés acceso a esto");
  expect(html).toContain('href="/inicio"');
  expect(html).not.toContain(base.title);
  expect(m.live).not.toHaveBeenCalled();
});

const snapshot = (over: Record<string, unknown> = {}) => ({
  status: "running",
  activeBlockId: "b1",
  blocks: [
    { id: "b0", name: "Bienvenida", status: "finished" },
    { id: "b1", name: "Mensaje", status: "running" },
    { id: "b2", name: "Libre", kind: "free", status: "pending" },
    { id: "b3", name: "Ofrenda", status: "pending" },
  ].map((block) => ({
    liveNote: null,
    areaIndications: [],
    parts: [],
    people: [],
    ...block,
  })),
  // `readLive` parses the answer and fills those lists in; this mock skips
  // that step, so the helper spells the defaults out.
  ...over,
});

it("En vivo: Ahora, Sigue, abrir la consola y enviar la observación", async () => {
  m.nav.mockResolvedValue(loaded(base));
  m.live.mockResolvedValue({ ok: true, snapshot: snapshot() });
  const html = renderToStaticMarkup(
    await EnVivo({ params: Promise.resolve({ id }) }),
  );
  expect(html).toContain("Ahora");
  expect(html).toContain("Mensaje");
  // The whole program is one tap away (screen 9), so «Ofrenda» is listed there.
  expect(html).toContain("Ver todo el programa");
  expect(html).toContain("Ofrenda");
  expect(html).not.toContain("Libre");
  expect(html).toContain(`href="/en-vivo/${id}"`);
  expect(html).toContain("Enviar una observación");
  expect(html).toContain(`href="/cronograma/${id}/observacion"`);
  expect(html).toContain("la ven Coordinación y Admin");
});

it("En vivo: quien edita envía una observación y también puede leer las recibidas; borrador avisa", async () => {
  m.nav.mockResolvedValue(loaded(planner));
  m.live.mockResolvedValue({ ok: true, snapshot: snapshot() });
  let html = renderToStaticMarkup(
    await EnVivo({ params: Promise.resolve({ id }) }),
  );
  expect(html).toContain("Enviar una observación");
  expect(html).toContain("Ver observaciones recibidas");
  m.nav.mockResolvedValue(
    loaded({ ...planner, published: false, status: "draft" }),
  );
  html = renderToStaticMarkup(
    await EnVivo({ params: Promise.resolve({ id }) }),
  );
  expect(html).toContain("todavía es un borrador");
  expect(m.live).toHaveBeenCalledTimes(1);
});

it("En vivo: una reunión terminada ofrece ver la ejecución", async () => {
  m.nav.mockResolvedValue(loaded({ ...base, status: "finished" }));
  m.live.mockResolvedValue({
    ok: true,
    snapshot: snapshot({ status: "finished", activeBlockId: null }),
  });
  const html = renderToStaticMarkup(
    await EnVivo({ params: Promise.resolve({ id }) }),
  );
  // Closed meeting = a closing message (never a connection error) and the way
  // to Cierre, with nothing left to send.
  expect(html).toContain("Esta reunión terminó");
  expect(html).toContain("Gracias por servir.");
  expect(html).toContain(`href="/cronograma/${id}/cierre"`);
  expect(html).not.toContain("/observacion");
  expect(html).not.toContain("No se pudo");
  expect(html).not.toContain("Ver todo el programa");
});

it("liveNowNext ignora el tiempo libre y no inventa actividad", () => {
  expect(liveNowNext(snapshot() as never)).toEqual({
    status: "running",
    now: "Mensaje",
    next: "Ofrenda",
  });
  expect(
    liveNowNext(snapshot({ status: "ready", activeBlockId: null }) as never),
  ).toMatchObject({
    now: null,
    next: "Ofrenda",
  });
});

// The editor's content lives in editor-content.tsx (page.tsx only wraps it in Suspense).
const page = (p: string) =>
  readFileSync(
    `src/app/(interno)/cronograma/[id]/${p === "page.tsx" ? "editor-content.tsx" : p}`,
    "utf8",
  );

it("cada pantalla de la reunión lleva el encabezado de su momento", () => {
  const expected: Record<string, string> = {
    "page.tsx": 'moment="preparar" sub="programa"',
    "ver/consultation.tsx": 'moment="preparar" sub="programa"',
    "equipos/[teamId]/page.tsx": 'moment="preparar" sub="programa"',
    "personas/page.tsx": 'moment="preparar" sub="personas"',
    "en-vivo/page.tsx": 'moment="envivo"',
    "observacion/page.tsx": 'moment="envivo"',
    "resumen/page.tsx": 'moment="cierre"',
    "cierre/page.tsx": 'moment="cierre"',
  };
  for (const [file, props] of Object.entries(expected))
    // Prettier may wrap the tag: compare without the line breaks.
    expect(page(file).replace(/\s+/g, " "), file).toContain(
      `<MeetingNav id={id} ${props}`,
    );
});

it("la consulta ya no suelta once acciones: quedan Editar, y «⋮» con compartir", () => {
  const ver = page("ver/consultation.tsx");
  // «Compartir» vive en «⋮» y lleva a /compartir, donde están PDF, enlace y
  // WhatsApp (09/12/2026).
  expect(ver).toMatch(
    /href=\{`\/cronograma\/\$\{id\}\/compartir`\}\s*>\s*Compartir\s*<\/Link>/,
  );
  expect(ver).not.toContain("Compartir programa");
  for (const gone of [
    "Enviar una observación",
    "/resumen",
    "/participacion",
    "/en-vivo/",
  ])
    expect(ver).not.toContain(gone);
  expect(ver).toMatch(/>\s*Editar\s*<\/Link>/);
  expect(ver).toContain("<PrintButton />");
  expect(ver).not.toContain("ShareWhatsApp");
  expect(ver).not.toContain("Compartir por WhatsApp");
});

it("el vivo vuelve a la reunión", () => {
  const live = readFileSync("src/components/live/live-header.tsx", "utf8");
  expect(live).toContain("href={`/cronograma/${snapshot.meetingId}/en-vivo`}");
});
