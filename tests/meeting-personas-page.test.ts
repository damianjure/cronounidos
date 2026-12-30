import { isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  nav: vi.fn(),
  scope: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/meeting-nav", async (original) => ({
  ...(await original<typeof import("@/lib/meeting-nav")>()),
  loadPersonasNav: m.nav,
  loadConfirmationScope: m.scope,
}));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/components/meeting/meeting-nav", () => ({ MeetingNav: () => null }));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import {
  SheetHost,
  type Sheet,
  type SheetResult,
} from "../src/components/meeting/sheet-host";
import Personas from "../src/app/(interno)/cronograma/[id]/personas/page";

const id = "10000000-0000-4000-8000-000000000001";
const uid = (n: number) =>
  `20000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const musica = uid(900);
const camara = uid(901);
const pos = (
  n: number,
  role: string,
  priority: "critical" | "required" | "optional",
  status: "pending" | "confirmed" | "unavailable" | "unsure" | null,
) => ({
  id: uid(n),
  role,
  priority,
  index: 1,
  assignment: status
    ? {
        id: uid(200 + n),
        personId: uid(100 + n),
        personName: `Persona ${n}`,
        status,
        respondedAt: null,
        note: null,
      }
    : null,
  history: [],
});
const team = (
  teamId: string,
  name: string,
  positions: ReturnType<typeof pos>[],
) => ({
  id: teamId,
  name,
  configure: true,
  roles: [{ id: uid(950), name: "Guitarra" }],
  people: [{ id: uid(150), name: "Persona libre" }],
  positions,
});
// Música: 2 confirman, 1 pendiente + 1 «aún no lo sé» (también pendiente),
// 1 no puede, 2 sin asignar (uno opcional). Cámara: 1 confirma.
const staffingView = (closed = false) => ({
  meetingId: id,
  title: "Culto ficticio",
  version: 4,
  closed,
  teams: [
    team(musica, "Música", [
      pos(1, "Guitarra", "critical", "confirmed"),
      pos(2, "Bajo", "required", "confirmed"),
      pos(3, "Batería", "required", "pending"),
      pos(4, "Teclado", "required", "unsure"),
      pos(5, "Coro", "required", "unavailable"),
      pos(6, "Voz", "critical", null),
      pos(7, "Percusión", "optional", null),
    ]),
    team(camara, "Cámara", [pos(8, "Cámara 1", "required", "confirmed")]),
  ],
});

const base = {
  title: "Culto ficticio",
  date: "2099-11-22",
  status: "draft",
  published: false,
  canPlan: true,
  canEdit: true,
  canShare: false,
  canStaff: true,
  teams: [] as { id: string; name: string }[],
  canConfirm: false,
  revisionId: uid(700) as string | null,
  day: "2099-11-22" as string | null,
  staffingOnly: false,
  time: "" as string,
  draft: undefined as { id: string; date: string; time: string } | undefined,
};
const loaded = (data: Partial<typeof base>) => ({
  kind: "loaded",
  data: { ...base, ...data },
});

const confirmation = (n: number, personId: string, status: string) => ({
  id: uid(300 + n),
  status,
  respondedAt: null,
  personId,
  personName: `Persona ${n}`,
  teamName: "Música",
  roleName: "Voz",
  activity: "Alabanza",
  history: [],
  canEditNote: true,
  note: null,
});
const snapshot = {
  meetingId: id,
  title: "Culto ficticio",
  date: "2099-11-22",
  assignments: [
    confirmation(1, uid(101), "pending"),
    confirmation(2, uid(102), "confirmed"),
  ],
};

const ok = (data: unknown) => ({ data, error: null });
const notesSnapshot = {
  meetingId: id,
  version: 4,
  title: "Culto ficticio",
  // Este fixture representa a quien edita el contenido de su equipo (H47).
  canEdit: true,
  blocks: [
    {
      id: uid(400),
      name: "Alabanza",
      notes: "Nota interna ficticia",
      fieldSchema: [],
      customFields: {},
      resources: [],
    },
  ],
};
const answers = (over: Record<string, unknown> = {}) =>
  vi.fn(async (name: string) => {
    if (name in over) return over[name];
    switch (name) {
      case "get_meeting_staffing":
        return ok(staffingView());
      case "get_team_block_notes":
        return ok(notesSnapshot);
      case "list_meeting_groups":
      case "list_meeting_participants":
      case "get_staffing_conflicts":
      case "get_block_staffing":
      case "participation_leads":
      case "availability_link_status":
      case "team_availability":
      case "my_live_replacement_proposals":
        return ok([]);
      case "has_permission":
        return ok(false);
      default:
        return ok(null);
    }
  });
const table = (name: string) => {
  const chain: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_t, key: string) => {
        if (key === "maybeSingle")
          return () =>
            Promise.resolve(ok(name === "teams" ? { name: "Sonido" } : null));
        if (key === "then")
          return (done: (v: unknown) => unknown) =>
            Promise.resolve(
              ok(
                name === "meeting_blocks"
                  ? [{ client_key: uid(500), name: "Alabanza", sort_order: 1 }]
                  : [],
              ),
            ).then(done);
        return () => chain;
      },
    },
  );
  return chain;
};
const draw = async (query: Record<string, string> = {}) =>
  renderToStaticMarkup(
    await Personas({
      params: Promise.resolve({ id }),
      searchParams: Promise.resolve(query),
    }),
  );

/** Every sheet the screen can open: they are drawn only when tapped. */
const sheets = async (query: Record<string, string> = {}) => {
  const tree = await Personas({
    params: Promise.resolve({ id }),
    searchParams: Promise.resolve(query),
  });
  let found:
    | { sheets: Record<string, Sheet>; initial?: string; result?: SheetResult }
    | undefined;
  const visit = (node: ReactNode): void => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!isValidElement<{ children?: ReactNode }>(node)) return;
    if (node.type === SheetHost) found = node.props as never;
    else visit(node.props.children);
  };
  visit(tree);
  if (!found) throw new Error("no sheets");
  const { sheets: all, initial, result } = found;
  return {
    initial,
    result,
    keys: Object.keys(all),
    html: (key: string) =>
      renderToStaticMarkup(all[key].body as ReactNode).replaceAll(
        "<!-- -->",
        "",
      ),
    all,
  };
};
const assignOf = (n: number, assigned = true) =>
  `asignar:${uid(n)}:${assigned ? uid(200 + n) : ""}`;

beforeEach(() => {
  vi.resetAllMocks();
  m.rpc = answers();
  m.access.mockImplementation(async () => ({
    state: "approved",
    orgId: "org",
    user: { id: "user" },
    client: { rpc: m.rpc, from: table },
  }));
  m.nav.mockResolvedValue(loaded({}));
  m.scope.mockResolvedValue({
    snapshot: null,
    manages: false,
    ownPersonId: null,
  });
});

const oldRoutes = [
  /\/puestos/,
  /\/participantes/,
  /\/equipos\//,
  /\/confirmaciones/,
];

/** The part of the page between two section titles. */
const part = (html: string, from: string, to?: string) => {
  const start = html.indexOf(from);
  expect(start, from).toBeGreaterThan(-1);
  return html.slice(start, to ? html.indexOf(to, start) : undefined);
};
const rowsIn = (html: string) => html.match(/<li/g)?.length ?? 0;

describe("un total y tres listas", () => {
  it("un solo total, sobre los puestos requeridos; el opcional se dice aparte", async () => {
    const html = await draw();
    expect(html).toContain("3 de 7 puestos confirmados");
    expect(html).toContain("1 crítico");
    expect(html).toContain("Y 1 puesto opcional, que no cuenta.");
    expect(html.match(/puestos confirmados/g)).toHaveLength(1);
  });

  it("«Falta alguien»: el puesto vacío y el de quien no puede, con su botón; el opcional no", async () => {
    const list = part(await draw(), "Falta alguien", "Falta que respondan");
    expect(rowsIn(list)).toBe(2);
    expect(list).toContain("Música · sin asignar · crítico");
    expect(list).toContain(">Asignar</button>");
    expect(list).toContain("Música · Persona 5 no puede");
    expect(list).toContain(">Reemplazar</button>");
    expect(list).not.toContain("Percusión");
    // Critical first.
    expect(list.indexOf("Voz")).toBeLessThan(list.indexOf("Coro"));
  });

  it("«Falta que respondan»: cada persona una vez, «aún no lo sé» incluido", async () => {
    const list = part(await draw(), "Falta que respondan", ">Equipos</h2>");
    expect(rowsIn(list)).toBe(2);
    expect(list).toContain("2 personas");
    expect(list).toContain("Persona 3");
    expect(list).toContain("Persona 4");
  });

  it("los equipos vienen cerrados, un renglón cada uno, con todos sus puestos adentro", async () => {
    const html = await draw();
    const teams = part(html, ">Equipos</h2>", ">Más</h2>");
    expect(teams).toContain('id="equipo-' + musica + '"');
    expect(teams).not.toMatch(/class="fold-row team-fold"[^>]* open/);
    expect(teams).toContain("2 de 6");
    expect(teams).toContain("Faltan Batería, Teclado, Coro y 1 más");
    expect(teams).toContain("1 de 1");
    expect(teams).toContain("Todos confirmados");
    expect(html).not.toContain("Equipo listo");
    expect(teams.match(/id="puesto-/g)).toHaveLength(8);
    // What is missing goes first inside the team.
    const at = (n: number) => teams.indexOf(`id="puesto-${uid(n)}"`);
    expect(at(6)).toBeLessThan(at(5));
    expect(at(5)).toBeLessThan(at(3));
    expect(at(3)).toBeLessThan(at(1));
  });

  it("«?estado=» (Inicio) abre los equipos con puestos así y no esconde ninguno", async () => {
    const open = (html: string) =>
      [
        ...html.matchAll(
          /<details class="fold-row team-fold" id="equipo-([^"]+)" open/g,
        ),
      ].map((x) => x[1]);
    let html = await draw({ estado: "vacant" });
    expect(open(html)).toEqual([musica]);
    expect(html.match(/id="puesto-/g)).toHaveLength(8);
    expect(open(await draw({ estado: "confirmed" }))).toEqual([musica, camara]);
    html = await draw({ estado: "cualquiera" });
    expect(open(html)).toEqual([]);
  });

  it("quien ve un solo equipo lo encuentra abierto", async () => {
    m.rpc = answers({
      get_meeting_staffing: ok({
        ...staffingView(),
        teams: [staffingView().teams[1]],
      }),
    });
    expect(await draw()).toMatch(/class="fold-row team-fold"[^>]* open/);
  });
});

describe("sin ninguna sección para esta persona", () => {
  const message = "los ven Coordinación y los Responsables de equipo";
  const forbidden = {
    data: null,
    error: { code: "42501", message: "Forbidden" },
  };

  it("lo dice en vez de quedar en blanco", async () => {
    m.nav.mockResolvedValue(loaded({ canStaff: false }));
    m.rpc = answers({ list_meeting_groups: forbidden });
    expect(await draw()).toContain(message);
  });

  it("no aparece cuando hay puestos ni cuando algo falló al cargar", async () => {
    expect(await draw()).not.toContain(message);
    m.nav.mockResolvedValue(loaded({ canStaff: false }));
    m.rpc = answers({
      list_meeting_groups: { data: null, error: { message: "boom" } },
    });
    expect(await draw()).not.toContain(message);
  });
});

describe("puestos: asignar y reemplazar", () => {
  it("cada puesto tiene su hoja de asignar y el formulario vuelve a Personas", async () => {
    const { keys, html, all } = await sheets();
    expect(keys.filter((key) => key.startsWith("asignar:"))).toHaveLength(8);
    expect(all[assignOf(1)].label).toBe("Reemplazar · Guitarra");
    expect(all[assignOf(6, false)].label).toBe("Asignar · Voz");
    const assign = html(assignOf(1));
    expect(assign).toContain('name="back" value="personas"');
    expect(assign).toContain(`name="meetingId" value="${id}"`);
    expect(assign).toContain('name="version" value="4"');
    expect(assign).toContain(`name="expected" value="${uid(201)}"`);
    // Three taps: the person is a row, the confirm button replaces the checkbox.
    expect(assign).toContain('type="radio"');
    expect(assign).toContain('name="personId"');
    expect(assign).not.toContain("<select");
    expect(assign).not.toContain('type="checkbox"');
    expect(assign).not.toContain('name="note"');
  });

  it("cada botón de la pantalla lleva a una hoja que existe", async () => {
    const { keys } = await sheets();
    expect(keys).toContain(`persona:${uid(101)}`);
    expect(keys).toContain(`ajustar:${uid(6)}:critical`);
  });

  it("un aviso de baja llega con la hoja de reemplazar abierta y su equipo desplegado", async () => {
    const query = { asignar: uid(205) };
    expect((await sheets(query)).initial).toBe(assignOf(5));
    expect(await draw(query)).toMatch(new RegExp(`id="equipo-${musica}" open`));
    // Closed: there is nothing to assign, the person opens instead.
    m.rpc = answers({ get_meeting_staffing: ok(staffingView(true)) });
    expect((await sheets(query)).initial).toBe(`persona:${uid(105)}`);
  });

  it("en el selector de Asignar, quien ofreció ese día va marcado y quien ofreció otro día no", async () => {
    const assignFor = async (day: string) =>
      firstSheet({
        team_offered_days: ok([
          {
            person_id: uid(150),
            name: "Persona libre",
            day,
            role_name: null,
            assigned: false,
          },
        ]),
      });
    // La reunión del fixture es el 2099-11-22.
    expect(await assignFor("2099-11-22")).toContain("Ofreció este día");
    const other = await assignFor("2099-11-29");
    expect(other).toContain("Persona libre");
    expect(other).not.toContain("Ofreció este día");
  });

  const firstSheet = async (over: Record<string, unknown> = {}) => {
    m.rpc = answers(over);
    return (await sheets()).html(assignOf(1));
  };

  it("sin consulta para ese día lo dice y ofrece preguntar, sin grupos", async () => {
    const sheet = await firstSheet();
    expect(sheet).toContain("Todavía no se preguntó quién puede el dom 22.");
    expect(sheet).toContain(
      `href="/mi-area/equipo?tab=disponibilidad&amp;equipo=${musica}"`,
    );
    expect(sheet).not.toContain("Sin respuesta");
  });

  it("con consulta, agrupa por lo que contestó cada persona", async () => {
    const sheet = await firstSheet({
      team_availability: ok([{ person_id: uid(150), answer: "cannot" }]),
    });
    expect(sheet).toContain("No pueden");
    expect(sheet).toContain("Dijo que no puede");
    expect(sheet).not.toContain("Todavía no se preguntó");
  });

  it("sin saber el día (se asigna sin ver la reunión) el motivo queda a mano", async () => {
    expect(await firstSheet()).not.toContain('name="unavailableReason"');
    m.nav.mockResolvedValue(loaded({ day: null, staffingOnly: true }));
    expect(await firstSheet()).toContain('name="unavailableReason"');
  });

  it("coordinación en un equipo con responsable lo ve como excepción", async () => {
    const sheet = await firstSheet({
      directory_team_references: ok([
        { person_id: uid(150), label: "Responsable · Música" },
      ]),
    });
    expect(sheet).toContain(
      "<strong>Música tiene responsable.</strong> Asignás como excepción.",
    );
  });

  it("en una reunión publicada avisa que se le notifica al asignar", async () => {
    const note =
      "La reunión está publicada: al asignar se avisa a quien tiene cuenta.";
    expect(await firstSheet()).not.toContain(note);
    m.nav.mockResolvedValue(loaded({ published: true }));
    expect(await firstSheet()).toContain(note);
  });

  it("publicada: marca a quien se sabe que no tiene cuenta, con su función", async () => {
    const note = "Cámara · Sin cuenta: avisale vos";
    const asked = {
      team_availability: ok([
        {
          person_id: uid(150),
          answer: "pending",
          has_account: false,
          role_name: "Cámara",
        },
        { person_id: uid(151), answer: "pending", has_account: true },
      ]),
    };
    // A draft notifies nobody, so nobody is marked.
    expect(await firstSheet(asked)).not.toContain("Sin cuenta");
    m.nav.mockResolvedValue(loaded({ published: true }));
    const sheet = await firstSheet(asked);
    expect(sheet).toContain(note);
    expect(sheet.match(/Sin cuenta/g)).toHaveLength(1);
    // Never asked: unknown is not «sin cuenta».
    expect(await firstSheet()).not.toContain("Sin cuenta");
  });

  it("agregar y ajustar puestos también vuelven a Personas", async () => {
    const html = await draw();
    expect(html).toContain("<summary>Agregar puestos</summary>");
    expect(html).toContain('name="back" value="personas"');
    const all = await sheets();
    expect(all.html(`ajustar:${uid(1)}:critical`)).toContain(
      'name="back" value="personas"',
    );
  });

  it("«Más» junta lo que se usa poco, en filas cerradas que dicen su estado", async () => {
    const more = part(await draw(), ">Más</h2>");
    for (const [title, state] of [
      ["Ya respondieron", "4 personas"],
      ["Choques de horario", "ninguno"],
      ["Participantes y grupos", "Ninguno todavía"],
    ])
      expect(more).toMatch(
        new RegExp(
          `<details class="fold-row"[^>]*><summary><strong>${title}</strong><small>${state}</small></summary>`,
        ),
      );
    expect(more).not.toMatch(/<details class="fold-row"[^>]* open/);
  });

  it("los reemplazos en vivo aparecen solo si se llega a ellos o hay uno abierto", async () => {
    expect(await draw()).not.toContain('id="reemplazos"');
    const html = await draw({ reemplazos: "1" });
    expect(html).toContain('id="reemplazos"');
    expect(html).toContain("Pedir reemplazo de un puesto");
  });

  it("una reunión cerrada es de solo lectura", async () => {
    m.rpc = answers({ get_meeting_staffing: ok(staffingView(true)) });
    const html = await draw();
    expect(html).toContain("Reunión cerrada · solo lectura.");
    expect(html).not.toContain(">Reemplazar</button>");
    expect(html).not.toContain(">Asignar</button>");
    expect(html).not.toContain("<summary>Agregar puestos</summary>");
    const { keys, html: sheet } = await sheets();
    expect(keys.every((key) => key.startsWith("persona:"))).toBe(true);
    expect(sheet(`persona:${uid(101)}`)).not.toContain("<form");
  });
});

describe("la hoja de una persona", () => {
  const leader = (n: number, status: string) => ({
    id: uid(300 + n),
    personId: uid(100 + n),
    personName: `Persona ${n}`,
    teamId: musica,
    roleName: "Lectura",
    status,
    note: null,
  });

  it("junta su puesto y su actividad, cada uno con su estado: no se contradice", async () => {
    m.nav.mockResolvedValue(loaded({ canConfirm: true }));
    m.scope.mockResolvedValue({ snapshot, manages: true, ownPersonId: null });
    // Persona 1: post confirmed, activity pending.
    m.rpc = answers({ get_block_staffing: ok([leader(1, "pending")]) });
    const html = await draw();
    const waiting = part(html, "Falta que respondan", ">Equipos</h2>");
    expect(waiting.match(/Persona 1</g)).toHaveLength(1);
    expect(waiting).toContain("Guitarra ✓ · falta 1 actividad");
    const { html: sheet, keys } = await sheets();
    const person = sheet(`persona:${uid(101)}`);
    expect(person.match(/<h3>/g)).toHaveLength(2);
    expect(person).toContain("Puesto de la reunión");
    expect(person).toContain("Actividad del programa");
    expect(person).toContain("Confirmado");
    expect(person).toContain("Pendiente");
    expect(person).toContain('name="volver" value="personas"');
    expect(person).toContain('name="back" value="personas"');
    expect(keys).toContain(`actividad:${uid(301)}`);
    expect(sheet(`actividad:${uid(301)}`)).toContain("Proponer reemplazo");
  });

  it("quien no puede en una actividad cuenta como «Falta alguien», con Reemplazar", async () => {
    m.rpc = answers({ get_block_staffing: ok([leader(1, "unavailable")]) });
    const list = part(await draw(), "Falta alguien", "Falta que respondan");
    expect(list).toContain("Lectura");
    expect(list).toContain("Persona 1 no puede");
    expect(rowsIn(list)).toBe(3);
  });

  it("un choque de horario abre a la persona de esa actividad", async () => {
    m.rpc = answers({ get_block_staffing: ok([leader(9, "confirmed")]) });
    expect((await sheets({ actividad: uid(309) })).initial).toBe(
      `persona:${uid(109)}`,
    );
  });

  it("lo recién respondido vuelve a abrir su hoja con el aviso", async () => {
    m.nav.mockResolvedValue(loaded({ canConfirm: true }));
    m.scope.mockResolvedValue({ snapshot, manages: true, ownPersonId: null });
    const { initial, result } = await sheets({ ok: "1", guardada: uid(101) });
    expect(initial).toBe(`persona:${uid(101)}`);
    expect(result).toEqual({ kind: "saved" });
  });

  it("un error al guardar también se dice dentro de la hoja abierta", async () => {
    const { result } = await sheets({ error: "conflicto" });
    expect(result?.kind).toBe("error");
    expect(result?.text).toContain("La reunión cambió");
  });
});

describe("coordinación: mira qué falta y lo pide", () => {
  const led = {
    directory_team_references: ok([
      { person_id: uid(150), label: "Responsable · Música" },
    ]),
  };
  const sectionOf = async (over: Record<string, unknown>) => {
    m.rpc = answers(over);
    return draw();
  };

  it("en un equipo con responsable dice quién es y ofrece pedirle que pregunte", async () => {
    const html = await sectionOf(led);
    expect(html).toContain("Responsable: Persona libre · No preguntó todavía");
    expect(html).toContain("Pedirle que pregunte");
    expect(html).not.toContain("Pedirle que complete");
    // Cámara no tiene responsable: no hay a quién pedirle.
    expect(html).toContain("Sin responsable: lo manejás vos.");
  });

  it("si desde la reunión ya se le preguntó a alguien del equipo, no dice que nadie preguntó", async () => {
    for (const state of ["asked", "said_can"]) {
      const html = await sectionOf({
        ...led,
        // Everybody with a post on the fixture: only the led team's count.
        meeting_ask_states: ok(
          [1, 2, 3, 4].map((n) => ({
            assignment_id: uid(200 + n),
            person_id: uid(100 + n),
            state,
          })),
        ),
      });
      expect(html).toContain(
        "Responsable: Persona libre · Ya se le preguntó a su gente",
      );
      expect(html).not.toContain("No preguntó todavía");
    }
  });

  it("si ya preguntó y faltan puestos, ofrece pedirle que complete", async () => {
    const html = await sectionOf({
      ...led,
      team_availability: ok([{ person_id: uid(150), answer: "pending" }]),
    });
    expect(html).toContain("Responsable: Persona libre · Ya preguntó");
    expect(html).toContain("Pedirle que complete");
  });

  it("si no se pudo leer, no afirma que ya preguntó", async () => {
    const html = await sectionOf({
      ...led,
      team_availability: { data: null, error: { message: "timeout" } },
    });
    expect(html).toContain("No pudimos comprobar si preguntó");
    expect(html).not.toContain("Ya preguntó");
  });

  it("quien planifica pero la base no deja mandar pedidos no ve el botón", async () => {
    const html = await sectionOf({
      ...led,
      pastor_recipients: { data: null, error: { message: "Forbidden" } },
    });
    expect(html).toContain("Responsable: Persona libre · No preguntó todavía");
    expect(html).not.toContain("Pedirle que");
  });

  it("quien no planifica, o si no se pudo leer a los responsables, no ve nada de esto", async () => {
    let html = await draw();
    expect(html).not.toContain("Sin responsable");
    m.nav.mockResolvedValue(loaded({ canPlan: false }));
    html = await sectionOf(led);
    expect(html).not.toContain("Pedirle que");
    expect(html).not.toContain("Sin responsable");
  });
});

describe("accesos que ya existían", () => {
  it("with staffing but no meeting read, it draws the posts and claims nothing about participants", async () => {
    m.nav.mockResolvedValue(
      loaded({
        canPlan: false,
        canEdit: false,
        date: "",
        revisionId: null,
        day: null,
        staffingOnly: true,
      }),
    );
    const html = await draw();
    expect(html).toContain(">Equipos</h2>");
    expect(html).toContain("Choques de horario");
    expect(html).not.toContain("Participantes");
    expect(html).not.toContain("No se pudo cargar");
  });

  it("responder por terceros no pide permiso de asignar: solo Respuestas, sin leer puestos", async () => {
    m.nav.mockResolvedValue(
      loaded({ canStaff: false, canPlan: false, canConfirm: true }),
    );
    m.scope.mockResolvedValue({
      snapshot,
      manages: true,
      ownPersonId: uid(999),
    });
    const html = await draw();
    expect(html).toContain("Falta que respondan");
    expect(html).toContain("Persona 1");
    expect(html).toContain("Ya respondieron");
    const { html: sheet, keys } = await sheets();
    expect(sheet(`persona:${uid(101)}`)).toContain(
      'name="volver" value="personas"',
    );
    expect(keys.every((key) => key.startsWith("persona:"))).toBe(true);
    expect(html).not.toContain("Puestos por equipo");
    expect(html).not.toContain("Estado por equipo");
    expect(m.rpc).not.toHaveBeenCalledWith(
      "get_meeting_staffing",
      expect.anything(),
    );
  });

  it("cinco personas a la vista y el resto en «Ver las N»", async () => {
    m.nav.mockResolvedValue(loaded({ canStaff: false, canConfirm: true }));
    const many = {
      ...snapshot,
      assignments: [1, 2, 3, 4, 5, 6, 7].map((n) =>
        confirmation(n, uid(100 + n), "pending"),
      ),
    };
    m.scope.mockResolvedValue({
      snapshot: many,
      manages: true,
      ownPersonId: null,
    });
    const html = await draw();
    expect(html).toContain("<summary>Ver las 7</summary>");
    const [before, after] = html.split("<summary>Ver las 7</summary>");
    expect(before.match(/id="respuesta-/g)).toHaveLength(5);
    expect(after.match(/id="respuesta-/g)).toHaveLength(2);
    // «?ver=todos» arrives with everybody in view.
    expect(await draw({ ver: "todos" })).toContain(
      '<details class="place-more" open="">',
    );
    m.scope.mockResolvedValue({ snapshot, manages: true, ownPersonId: null });
    expect(await draw()).not.toContain("Ver las");
  });

  it("con todo confirmado lo dice", async () => {
    m.nav.mockResolvedValue(loaded({ canStaff: false, canConfirm: true }));
    m.scope.mockResolvedValue({
      snapshot: {
        ...snapshot,
        assignments: [confirmation(2, uid(102), "confirmed")],
      },
      manages: true,
      ownPersonId: null,
    });
    const html = await draw();
    expect(html).toContain("Todo confirmado.");
    expect(html).not.toContain("Falta que respondan");
  });

  it("los reemplazos que te proponen se responden desde Personas", async () => {
    m.nav.mockResolvedValue(loaded({ canStaff: false, canConfirm: true }));
    m.scope.mockResolvedValue({ snapshot, manages: true, ownPersonId: null });
    m.rpc = answers({
      my_live_replacement_proposals: ok([
        {
          id: uid(600),
          meeting_title: "Culto ficticio",
          team_name: "Música",
          role_name: "Voz",
          original_name: "Persona 9",
        },
      ]),
    });
    const html = await draw();
    expect(html).toContain("Te proponen un reemplazo ahora");
    expect(html).toContain("Reemplazar a Persona 9 en Voz (Música)");
    expect(html).toContain(`name="meetingId" value="${id}"`);
    expect(html).toContain('name="volver" value="personas"');
  });

  it("solo con respuestas propias o sin permiso no hay acceso", async () => {
    m.nav.mockResolvedValue({ kind: "forbidden" });
    const html = await draw();
    expect(html).toContain("No tenés acceso a esto");
    expect(html).not.toContain("Culto ficticio");
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("una reunión ausente o de otra iglesia es «no encontrada» (como HTML) y no lee nada", async () => {
    m.nav.mockResolvedValue({ kind: "not-found" });
    expect(await draw()).toContain("<h1>No encontramos esta reunión</h1>");
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("una falla de carga de la reunión no se confunde con falta de acceso", async () => {
    m.nav.mockResolvedValue({ kind: "failure" });
    const html = await draw();
    expect(html).toContain("No se pudo cargar");
    expect(html).not.toContain("No tenés acceso");
  });
});

describe("contenido de equipo y participantes dentro de la pantalla", () => {
  it("el contenido de un equipo ya no se dibuja en Personas (vive en Programa)", async () => {
    m.nav.mockResolvedValue(
      loaded({
        canStaff: false,
        canPlan: false,
        teams: [{ id: musica, name: "Música" }],
      }),
    );
    m.rpc = answers({
      list_meeting_groups: { data: null, error: { message: "Forbidden" } },
    });
    const html = await draw();
    expect(html).not.toContain("Contenido por equipo");
    expect(html).not.toContain("Alabanza");
    expect(html).not.toContain("Nota interna ficticia");
    expect(html).not.toContain("Participantes");
    for (const old of oldRoutes) expect(html).not.toMatch(old);
  });

  it("los participantes se agregan y responden desde la misma pantalla", async () => {
    const html = await draw();
    expect(html).toContain("Participantes");
    expect(html).toContain(">Agregar persona</button>");
    expect(html).toContain("Todavía no hay participantes");
    expect(html).toContain('name="back" value="personas"');
  });
});

describe("la pantalla ya no manda a las cuatro rutas viejas", () => {
  it("ningún enlace ni formulario nombra Puestos, Participantes, equipos/[teamId] ni Confirmaciones", async () => {
    m.nav.mockResolvedValue(
      loaded({ canConfirm: true, teams: [{ id: musica, name: "Música" }] }),
    );
    m.scope.mockResolvedValue({ snapshot, manages: true, ownPersonId: null });
    const html = await draw({ estado: "pending", ver: "todos" });
    for (const old of oldRoutes) expect(html).not.toMatch(old);
    expect(html).not.toContain("Ver respuestas");
    expect(html).not.toContain("Cobertura de puestos");
  });
});

describe("una sección que falla lo dice y no tira las demás", () => {
  it("la lectura de puestos fallida no se muestra como falta de acceso", async () => {
    m.rpc = answers({
      get_meeting_staffing: { data: null, error: { message: "timeout" } },
    });
    const html = await draw();
    expect(html).toContain("No se pudo cargar los puestos");
    expect(html).not.toContain("No tenés acceso");
    expect(html).not.toContain("Estado por equipo");
    expect(html).toContain("Participantes");
  });
  it("los participantes fallidos tampoco se confunden con «sin permiso»", async () => {
    m.rpc = answers({
      list_meeting_groups: { data: null, error: { message: "timeout" } },
    });
    const html = await draw();
    expect(html).toContain("No se pudo cargar los participantes");
    expect(html).toContain(">Equipos</h2>");
  });
});

describe("mensajes", () => {
  it("un código de error o de éxito de cualquiera de las cuatro pantallas se explica", async () => {
    expect(await draw({ error: "repetido" })).toContain(
      "Esa persona o grupo ya está en la actividad.",
    );
    expect(await draw({ error: "conflicto" })).toContain("La reunión cambió.");
    expect(await draw({ error: "inventado" })).toContain(
      "No se guardó. Reintentá; si sigue igual, avisá a Admin.",
    );
    expect(await draw({ ok: "enlace" })).toContain(
      "Enlace agregado al borrador.",
    );
    expect(await draw({ ok: "1" })).toContain("Cambios guardados.");
    expect(await draw({ disp: "ok" })).toContain("Disponibilidad actualizada.");
  });
});

// Tanda 4: the teams chosen for the meeting come first.
describe("equipos de esta reunión", () => {
  const withChosen = (teamIds: string[]) => {
    const from = (name: string) => {
      if (name !== "meeting_teams") return table(name);
      const chain = {
        select: () => chain,
        eq: () => Promise.resolve(ok(teamIds.map((team_id) => ({ team_id })))),
      };
      return chain;
    };
    m.access.mockImplementation(async () => ({
      state: "approved",
      orgId: "org",
      user: { id: "user" },
      client: { rpc: m.rpc, from },
    }));
  };

  it("lists the chosen teams first and the rest apart", async () => {
    withChosen([camara]);
    const html = await draw();
    const at = (text: string) => html.indexOf(text);
    expect(at("Equipos de esta reunión")).toBeGreaterThan(-1);
    expect(at("Equipos de esta reunión")).toBeLessThan(at("Cámara"));
    expect(at("Cámara")).toBeLessThan(at("Otros equipos"));
    expect(at("Otros equipos")).toBeLessThan(html.lastIndexOf("Música</"));
  });

  it("with none chosen stays as before", async () => {
    withChosen([]);
    const html = await draw();
    expect(html).not.toContain("Equipos de esta reunión");
    expect(html).not.toContain("Otros equipos");
    expect(html).toMatch(/>\s*Equipos\s*</);
  });
});

describe("own team without posts", () => {
  const empty = { ...team(musica, "Música", []), configure: false };
  const noPosts = () =>
    answers({
      get_meeting_staffing: ok({ ...staffingView(), teams: [empty] }),
    });
  const ROW = "Música · Sin puestos en esta reunión. Los carga Coordinación.";
  const text = (html: string) => html.replace(/<[^>]+>/g, "");

  it("shows the viewer's team and who adds its posts", async () => {
    m.rpc = noPosts();
    m.nav.mockResolvedValue(loaded({ canPlan: false }));
    expect(text(await draw())).toContain(ROW);
  });

  it("is not added for whoever plans without configuring that team", async () => {
    m.rpc = noPosts();
    expect(text(await draw())).not.toContain(ROW);
  });

  it("claims no totals from the teams this person cannot see", async () => {
    m.rpc = noPosts();
    m.nav.mockResolvedValue(loaded({ canPlan: false }));
    const html = await draw();
    expect(html).not.toContain("Sin puestos requeridos");
  });

  it("keeps the totals for whoever plans", async () => {
    m.rpc = noPosts();
    const html = await draw();
    expect(html).toContain("Sin puestos requeridos");
  });
});

describe("Quién está libre", () => {
  const person = (n: number, name: string, state: string, teams: string[]) => ({
    personId: uid(600 + n),
    name,
    teams,
    state,
  });
  const matrix = [
    person(1, "Ana Libre", "free", ["Música"]),
    person(2, "Beto Confirmado", "confirmed", ["Música", "Cámara"]),
    person(3, "Caro Pendiente", "pending", []),
    person(4, "Dani Ausente", "unavailable", ["Cámara"]),
    person(5, "Eli Suelta", "unassigned", []),
  ];
  const fold = (html: string) => {
    const at = html.indexOf("Quién está libre");
    return at < 0 ? "" : html.slice(at);
  };

  it("lists the people by state with their teams and a count per group", async () => {
    m.rpc = answers({ people_matrix: ok(matrix) });
    const html = await draw();
    expect(html).toMatch(
      /<details(?![^>]*\bopen\b)[^>]*>\s*<summary>\s*<strong>Quién está libre/,
    );
    const body = fold(html);
    for (const label of [
      "Confirmado",
      "Pendiente",
      "No puede",
      "Libre",
      "Sin asignar",
    ])
      expect(body).toMatch(new RegExp(`${label} <small>\\(1\\)</small>`));
    expect(body).toContain("Ana Libre");
    expect(body).toContain("Beto Confirmado");
    expect(body).toContain("Música, Cámara");
    expect(body).not.toContain("No asignado");
    // Assigning stays in the positions UI: no assign form comes from the fold.
    expect(body).not.toContain("<form");
    expect(m.rpc).toHaveBeenCalledWith("people_matrix", { p_meeting: id });
  });

  it("puts the free people first and leaves empty groups out", async () => {
    m.rpc = answers({
      people_matrix: ok([matrix[1], matrix[0], matrix[4]]),
    });
    const body = fold(await draw());
    expect(body.indexOf("Libre <small>")).toBeLessThan(
      body.indexOf("Confirmado <small>"),
    );
    expect(body).not.toContain("Pendiente <small>");
    expect(body).not.toContain("No puede <small>");
    expect(body).not.toContain("Nadie.");
  });

  it("keeps the long «Sin asignar» list behind its own closed fold", async () => {
    m.rpc = answers({ people_matrix: ok([matrix[0], matrix[4]]) });
    const body = fold(await draw());
    expect(body).toMatch(
      /Sin asignar <small>\(1\)<\/small><\/h3>\s*<details(?![^>]*\bopen\b)[^>]*>\s*<summary>Ver la persona<\/summary>[\s\S]*Eli Suelta/,
    );
    // The free people stay listed in the open.
    expect(body).toMatch(/Libre <small>\(1\)<\/small><\/h3>\s*<ul/);
  });

  it("says so when nobody is free", async () => {
    m.rpc = answers({ people_matrix: ok([matrix[1]]) });
    const body = fold(await draw());
    expect(body).toContain("Nadie libre para los puestos vacíos.");
    expect(body).not.toContain("Libre <small>");
  });

  it("is not drawn, nor read, for someone who cannot plan", async () => {
    m.nav.mockResolvedValue(loaded({ canPlan: false }));
    m.rpc = answers({ people_matrix: ok(matrix) });
    const html = await draw();
    expect(html).not.toContain("Quién está libre");
    expect(m.rpc).not.toHaveBeenCalledWith("people_matrix", expect.anything());
  });

  it("is left out, quietly, when the read fails or is forbidden", async () => {
    for (const error of [
      { code: "42501", message: "Forbidden" },
      { message: "boom" },
    ]) {
      m.rpc = answers({ people_matrix: { data: null, error } });
      const html = await draw();
      expect(html).not.toContain("Quién está libre");
      // The rest of the screen is intact and no error banner is added for it.
      expect(html).toContain("Música");
      expect(html).not.toContain("No se pudo cargar");
    }
    m.rpc = answers({ people_matrix: ok([{ personId: "x", state: "free" }]) });
    expect(await draw()).not.toContain("Quién está libre");
  });
});

describe("«¿Vos también vas a servir?»", () => {
  const drawn = async (serves: boolean | null, ask = true, closed = false) => {
    m.rpc = answers({
      get_meeting_staffing: ok(staffingView(closed)),
      meeting_lead_service: ok([
        { team_id: musica, person_id: uid(150), serves, ask, day: base.day },
      ]),
    });
    return draw();
  };

  it("se pregunta dentro del equipo propio, y contestada se puede cambiar", async () => {
    const asked = await drawn(null);
    expect(asked.match(/¿Vos también vas a servir\?/g)).toHaveLength(1);
    expect(asked).toContain("Es solo para esta reunión.");
    expect(asked).not.toContain(">Cambiar</button>");
    const yes = await drawn(true);
    expect(yes).toContain("Vas a servir");
    expect(yes).toMatch(/name="serves" value="no"\/><button>Cambiar/);
    const no = await drawn(false);
    expect(no).toContain("No vas a servir, solo organizás");
    expect(no).toMatch(/name="serves" value="si"\/><button>Cambiar/);
  });

  it("no se pregunta por otra persona ni con la reunión cerrada", async () => {
    expect(await drawn(null, false)).not.toContain("vas a servir");
    expect(await drawn(null, true, true)).not.toContain("vas a servir");
  });
});

describe("people in activities, without posts", () => {
  const act = (n: number, status: string, teamId = musica) => ({
    id: uid(800 + n),
    blockId: uid(500),
    teamId,
    personId: uid(100 + n),
    personName: `Persona ${n}`,
    roleName: "Voz",
    status,
    note: null,
  });
  const staffed = (acts: unknown[], over = {}) =>
    answers({
      get_meeting_staffing: ok({
        ...staffingView(),
        teams: [
          { ...team(musica, "Música", []), ...over },
          { ...team(camara, "Cámara", []), ...over },
        ],
      }),
      get_block_staffing: ok(acts),
    });
  const text = (html: string) => html.replace(/<[^>]+>/g, " ");

  it("does not say «no posts» over people who still have to answer", async () => {
    // The same person twice counts once.
    m.rpc = staffed([
      act(1, "pending"),
      { ...act(1, "pending"), id: uid(890) },
      act(2, "unsure"),
      act(3, "confirmed"),
    ]);
    const html = await draw();
    expect(html).not.toContain("Sin puestos requeridos");
    expect(html).not.toContain("people-total");
    expect(html).toContain("2 personas");
    expect(text(html)).toMatch(/Música\s+2 sin responder/);
    expect(text(html)).toMatch(/Cámara\s+Nadie asignado/);
  });

  it("with everybody answered the team says so", async () => {
    m.rpc = staffed([act(1, "confirmed")]);
    expect(text(await draw())).toMatch(/Música\s+Todos respondieron/);
  });

  it("whoever cannot add posts reads the same, not «Los carga Coordinación»", async () => {
    m.rpc = staffed([act(1, "pending")], { configure: false });
    m.nav.mockResolvedValue(loaded({ canPlan: false }));
    const html = text(await draw());
    expect(html).toMatch(/Música\s+1 sin responder/);
    expect(html).toMatch(/Cámara\s+· Sin puestos en esta reunión/);
  });
});

describe("unpublished changes", () => {
  const draft = { id: uid(701), date: "2099-11-22", time: "10:30" };
  const published = { published: true, status: "published", time: "10:00" };
  const NOTICE = "Hay cambios sin publicar.";

  it("says what Programa shows when the schedule differs", async () => {
    m.nav.mockResolvedValue(loaded({ ...published, draft }));
    const html = await draw();
    expect(html).toContain(`${NOTICE} En Programa figura 10:30`);
  });

  it("names the day only when it changed", async () => {
    m.nav.mockResolvedValue(
      loaded({ ...published, draft: { ...draft, date: "2099-11-29" } }),
    );
    expect(await draw()).toContain("En Programa figura Dom 29/11 · 10:30");
  });

  it("with the same schedule says only that there are changes", async () => {
    m.nav.mockResolvedValue(
      loaded({ ...published, draft: { ...draft, time: "10:00" } }),
    );
    const html = await draw();
    expect(html).toContain(NOTICE);
    expect(html).not.toContain("En Programa figura");
  });

  it("without a draft there is no notice", async () => {
    m.nav.mockResolvedValue(loaded(published));
    expect(await draw()).not.toContain(NOTICE);
  });
});
