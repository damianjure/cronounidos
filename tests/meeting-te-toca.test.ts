import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  person: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({
      children,
      name,
      value,
    }: {
      children: import("react").ReactNode;
      name?: string;
      value?: string;
    }) => React.createElement("button", { name, value }, children),
  };
});

import { MeetingNav } from "@/components/meeting/meeting-nav";
import { AssignmentCard } from "@/components/inicio/assignment-card";

const id = "11111111-1111-4111-8111-111111111111";
const otherMeeting = "22222222-2222-4222-8222-222222222222";
const me = "33333333-3333-4333-8333-333333333333";
const someone = "44444444-4444-4444-8444-444444444444";
const org = "88888888-8888-4888-8888-888888888888";
const ok = (data: unknown) => ({ data, error: null });
const meeting = {
  org_id: org,
  title: "Culto del domingo",
  date: "2099-01-04",
  status: "published",
  published_revision_id: id,
};
const calendarRow = (over: Record<string, unknown> = {}) => ({
  assignment_id: "55555555-5555-4555-8555-555555555555",
  meeting_id: id,
  title: "Culto del domingo",
  starts_at: "2099-01-04T13:00:00Z",
  ends_at: "2099-01-04T15:00:00Z",
  team: "Música",
  role: "Guitarra",
  activity: null,
  status: "pending",
  ...over,
});
const confirmationRow = (
  rowId: string,
  personId: string,
  personName: string,
  status = "pending",
) => ({
  id: rowId,
  status,
  respondedAt: null,
  personId,
  personName,
  teamName: "Música",
  roleName: "Guitarra",
  activity: "Puesto de la reunión",
  history: [],
});
const snapshot = (rows: unknown[]) => ({
  meetingId: id,
  title: "Culto del domingo",
  date: "2099-01-04",
  assignments: rows,
});
const OWN_ROW = "66666666-6666-4666-8666-666666666666";
const OTHER_ROW = "77777777-7777-4777-8777-777777777777";

let answers: Record<string, unknown>;
beforeEach(() => {
  vi.resetAllMocks();
  answers = {
    can_edit_meetings: ok(false),
    can_share_program: ok(false),
    can_staff_meeting: ok(false),
    team_note_editor_teams: ok([]),
    my_assignment_calendar: ok([calendarRow()]),
    get_meeting_confirmations: ok(
      snapshot([
        confirmationRow(OWN_ROW, me, "Ana Pérez"),
        confirmationRow(OTHER_ROW, someone, "Beto Gómez"),
      ]),
    ),
  };
  m.rpc.mockImplementation((name: string) =>
    Promise.resolve(answers[name] ?? ok(null)),
  );
  m.person.mockResolvedValue(ok({ person_id: me }));
  const query = (table: string) => {
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      maybeSingle: () =>
        table === "profiles" ? m.person() : Promise.resolve(ok(meeting)),
    };
    return chain;
  };
  m.access.mockResolvedValue({
    state: "approved",
    orgId: org,
    user: { id: "user" },
    client: { from: query, rpc: m.rpc },
  });
});

const draw = async (moment: "preparar" | "envivo" | "cierre" = "preparar") =>
  renderToStaticMarkup(await MeetingNav({ id, moment, sub: "programa" }));
const called = (name: string) =>
  m.rpc.mock.calls.filter(([n]) => n === name).length;

// The post on the first line; the team and the time under it.
const OWN_POST =
  /Te toca Guitarra<\/strong><span class="te-toca-when">Música · /;

it("arriba de la reunión: «Te toca» con el puesto propio, hora y Confirmar / No puedo", async () => {
  const html = await draw();
  expect(html).toMatch(OWN_POST);
  // Dentro de la reunión no repite el título ni la ficha de fecha.
  expect(html).not.toContain("Culto del domingo");
  expect(html).not.toContain("date-tile");
  expect(html).toContain("<time");
  expect(html).toContain(">Confirmar</button>");
  expect(html).toContain(">No puedo</button>");
  expect(html).toContain('name="personId" value="' + me + '"');
  expect(html).toContain('name="meetingId" value="' + id + '"');
  // One compact row under the tabs (mockup of 22/12/2026).
  expect(html.indexOf("Te toca")).toBeGreaterThan(
    html.indexOf('aria-label="Secciones de la reunión"'),
  );
  // Answers from here and stays here (owner, 04/12/2026).
  expect(html).toContain('name="volver" value="aqui"');
  expect(html).not.toContain('name="volver" value="inicio"');
});

it("es una fila compacta: estado, «Responder» y las tres respuestas adentro", async () => {
  const html = await draw();
  const row = html.match(/<details class="te-toca-row">[\s\S]*<\/details>/)![0];
  const [summary, answersPanel] = row.split("</summary>");
  expect(summary).toMatch(OWN_POST);
  expect(summary).toContain("Sin responder");
  expect(summary).toContain("Responder<");
  for (const label of ["Confirmar", "No puedo", "Aún no sé"])
    expect(answersPanel).toContain(`>${label}</button>`);
  expect(answersPanel).not.toContain("button-primary");
  // «Aún no lo sé» is the lightest answer: text, no border.
  expect(answersPanel).toMatch(
    /<button[^>]*class="button button-text"[^>]*>Aún no sé</,
  );
  expect(html).not.toContain("home-step ");
  expect(html).not.toContain("emphasis-card");
});

describe("cambió el día de la reunión", () => {
  const moved = (previousTime?: string) => ({
    payload_json: {
      date: "2099-01-04",
      previousDate: "2098-12-28",
      previousTime,
    },
  });
  // The notices are the only list read here; the other tables stay as they are.
  const withNotices = async (read: () => unknown) => {
    const access = await m.access();
    const asked = vi.fn();
    const from = access.client.from;
    m.access.mockResolvedValue({
      ...access,
      client: {
        ...access.client,
        from: (table: string) => {
          if (table !== "assignment_notifications") return from(table);
          asked();
          const q: Record<string, unknown> = {};
          for (const k of ["select", "eq", "order"]) q[k] = () => q;
          q.limit = async () => read();
          return q;
        },
      },
    });
    return asked;
  };
  const text = "Cambió el día: antes era dom 28/12 · 11:00. ¿Podés igual?";

  it("mientras espera respuesta dice por qué se la piden de nuevo", async () => {
    const asked = await withNotices(() => ok([moved("11:00")]));
    const summary = (await draw()).split("</summary>")[0];
    expect(summary).toContain(text);
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it("sin la hora vieja, solo el día", async () => {
    await withNotices(() => ok([moved()]));
    expect(await draw()).toContain("antes era dom 28/12. ¿Podés igual?");
  });

  it("ya contestada no lo dice ni lo lee", async () => {
    const asked = await withNotices(() => ok([moved("11:00")]));
    answers.my_assignment_calendar = ok([calendarRow({ status: "confirmed" })]);
    expect(await draw()).not.toContain("Cambió el día");
    expect(asked).not.toHaveBeenCalled();
  });

  it("si la lectura falla, «Te toca» sale como siempre", async () => {
    await withNotices(() => ({ data: null, error: { message: "down" } }));
    const html = await draw();
    expect(html).toMatch(OWN_POST);
    expect(html).toContain(">Confirmar</button>");
    expect(html).not.toContain("Cambió el día");
  });
});

it("solo muestra lo propio: las filas y el nombre de otra persona no salen", async () => {
  const html = await draw();
  expect(html).toContain(OWN_ROW);
  expect(html).not.toContain(OTHER_ROW);
  expect(html).not.toContain("Beto Gómez");
  expect(html).not.toContain(someone);
  const expected = html.match(/name="expected" value="([^"]*)"/g) ?? [];
  expect(expected.length).toBeGreaterThan(0);
  for (const field of expected) {
    expect(field).toContain(OWN_ROW);
    expect(field).not.toContain(OTHER_ROW);
  }
});

it("sin asignación propia en esta reunión no hay «Te toca»", async () => {
  answers.my_assignment_calendar = ok([
    calendarRow({ meeting_id: otherMeeting }),
  ]);
  const html = await draw();
  expect(html).not.toContain("Te toca");
  expect(html).not.toContain("No se pudo cargar");
  expect(html).toContain('aria-label="Secciones de la reunión"');
  // One read of the saved rows, to tell a «No puedo» given from here.
  expect(called("get_meeting_confirmations")).toBe(1);
});

it("lo ya confirmado sigue en «Te toca», con «Ya no puedo» y sin «Confirmar»", async () => {
  answers.my_assignment_calendar = ok([calendarRow({ status: "confirmed" })]);
  answers.get_meeting_confirmations = ok(
    snapshot([
      confirmationRow(OWN_ROW, me, "Ana Pérez", "confirmed"),
      confirmationRow(OTHER_ROW, someone, "Beto Gómez", "confirmed"),
    ]),
  );
  const html = await draw();
  expect(html).toMatch(OWN_POST);
  expect(html).toContain(">Ya no puedo</button>");
  expect(html).not.toContain(">Confirmar</button>");
  expect(html).toContain("Confirmado");
  expect(html).toContain("Cambiar respuesta");
  expect(html).toContain(OWN_ROW);
  expect(html).not.toContain(OTHER_ROW);
});

it("una asignación rechazada o de una fecha pasada no se ofrece", async () => {
  answers.my_assignment_calendar = ok([calendarRow({ status: "unavailable" })]);
  expect(await draw()).not.toContain("Te toca");
  answers.my_assignment_calendar = ok([
    calendarRow({ starts_at: "2020-01-05T13:00:00Z" }),
  ]);
  expect(await draw()).not.toContain("Te toca");
});

it("«Aún no lo sé» sigue pendiente: se puede responder", async () => {
  answers.my_assignment_calendar = ok([calendarRow({ status: "unsure" })]);
  answers.get_meeting_confirmations = ok(
    snapshot([confirmationRow(OWN_ROW, me, "Ana Pérez", "unsure")]),
  );
  expect(await draw()).toMatch(OWN_POST);
});

it("solo en Preparar: En vivo y Cierre no lo leen ni lo dibujan", async () => {
  for (const moment of ["envivo", "cierre"] as const) {
    const html = await draw(moment);
    expect(html).not.toContain("Te toca");
  }
  expect(called("my_assignment_calendar")).toBe(0);
});

it("si no se pueden leer las filas para responder, quedan los enlaces y ningún formulario", async () => {
  answers.get_meeting_confirmations = {
    data: null,
    error: { message: "Forbidden" },
  };
  const html = await draw();
  expect(html).toMatch(OWN_POST);
  expect(html).toContain(`/bandeja?tab=responder&amp;meeting=${id}`);
  expect(html).not.toContain('name="expected"');
  expect(html).not.toContain(">Confirmar</button>");
});

it("si falla la lectura de la asignación lo dice y la reunión sigue visible", async () => {
  answers.my_assignment_calendar = {
    data: null,
    error: { message: "boom" },
  };
  const html = await draw();
  expect(html).not.toContain("Te toca");
  expect(html).toContain("No se pudo cargar tu asignación");
  expect(html).toContain('role="status"');
  expect(html).toContain('aria-label="Secciones de la reunión"');
});

it("Inicio: la tarjeta de «Ahora» lleva a la respuesta exacta en la Bandeja", () => {
  const html = renderToStaticMarkup(
    h(AssignmentCard, {
      assignment: {
        id,
        title: "Culto del domingo",
        startsAt: "2099-01-04T13:00:00Z",
        date: "2099-01-04",
        pending: true,
        post: "Guitarra · Música",
        status: "pending",
      },
      inline: { personId: me, expected: [] },
    }),
  );
  expect(html).toContain(
    `/bandeja?tab=responder&amp;meeting=${id}#respuesta-${id}`,
  );
  expect(html).not.toContain('name="expected"');
  expect(html).toContain("Te toca Guitarra · Música");
});

// DECISIONS 25/11/2026: «Desde «Te toca» y la tarjeta de Inicio se llega en un
// toque («Ver la música», «Ver el material»).»
const MUSIC_TEAM = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const MEDIA_TEAM = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const withTeams = (
  teams: { team_id: string; area_key: string; primary: boolean }[],
) =>
  m.access.mockResolvedValue({
    state: "approved",
    orgId: org,
    user: { id: "user" },
    client: {
      from: (table: string) => {
        if (table !== "area_roles") {
          const chain: Record<string, unknown> = {
            maybeSingle: () =>
              table === "profiles" ? m.person() : Promise.resolve(ok(meeting)),
          };
          chain.select = () => chain;
          chain.eq = () => chain;
          return chain;
        }
        return {
          select: () => ({
            eq: () => ({
              eq: () =>
                Promise.resolve(
                  ok(
                    teams.map((t) => ({
                      team_id: t.team_id,
                      teams: { area_key: t.area_key },
                    })),
                  ),
                ),
            }),
          }),
        };
      },
      rpc: m.rpc,
    },
  });
const functions = (rows: { team_id: string; is_primary: boolean }[]) => {
  answers.my_team_functions = ok(rows);
};

it("la música se abre desde la pestaña, no desde un botón de «Te toca», cuando el equipo de Música tiene canciones", async () => {
  functions([{ team_id: MUSIC_TEAM, is_primary: true }]);
  answers.repertoire_song_counts = ok([{ meeting_id: id, songs: 2 }]);
  withTeams([{ team_id: MUSIC_TEAM, area_key: "music", primary: true }]);
  const html = await draw();
  expect(html).not.toContain("Ver la música");
  expect(html).toContain(`href="/repertorio/${id}"`);
  // Sin equipo de Multimedia no se ofrece el material, y el repertorio no se lee.
  expect(html).not.toContain("Ver el material");
  expect(called("get_material")).toBe(0);
});

it("el material se abre desde la pestaña cuando el equipo de Multimedia recibió algo", async () => {
  functions([{ team_id: MEDIA_TEAM, is_primary: true }]);
  answers.get_material = ok({
    locked: false,
    blocks: [
      {
        blockKey: "99999999-9999-4999-8999-999999999999",
        name: "Alabanza",
        state: "new",
        contentVersion: "0".repeat(32),
        preparedAt: null,
        songs: [{ songId: id, title: "Canción", lyrics: null }],
        notes: [],
      },
    ],
  });
  withTeams([{ team_id: MEDIA_TEAM, area_key: "multimedia", primary: true }]);
  const html = await draw();
  expect(html).not.toContain("Ver el material");
  expect(html).toContain(`href="/material/${id}"`);
  expect(html).not.toContain("Ver la música");
  expect(called("repertoire_song_counts")).toBe(0);
});

it("con los dos equipos, primero la pestaña de la función principal", async () => {
  functions([
    { team_id: MUSIC_TEAM, is_primary: false },
    { team_id: MEDIA_TEAM, is_primary: true },
  ]);
  answers.repertoire_song_counts = ok([{ meeting_id: id, songs: 1 }]);
  answers.get_material = ok({
    locked: false,
    blocks: [
      {
        blockKey: "99999999-9999-4999-8999-999999999999",
        name: "Alabanza",
        state: "new",
        contentVersion: "0".repeat(32),
        preparedAt: null,
        songs: [],
        notes: [
          { id: id, title: "Especial", lyrics: "Letra", byProduction: false },
        ],
      },
    ],
  });
  withTeams([
    { team_id: MUSIC_TEAM, area_key: "music", primary: false },
    { team_id: MEDIA_TEAM, area_key: "multimedia", primary: true },
  ]);
  const html = await draw();
  // Las pestañas de la reunión ponen primero la de la función principal.
  const sub = html.match(
    /<nav[^>]*aria-label="Secciones de la reunión"[^>]*>(.*?)<\/nav>/,
  )?.[1];
  const labels = [...(sub ?? "").matchAll(/<a [^>]*>(.*?)<\/a>/g)].map((x) =>
    x[1].replace(/<[^>]*>/g, ""),
  );
  // Sin permiso de Personas en esta reunión, la fila es Programa + el contenido.
  expect(labels).toEqual(["Programa", "Material", "Música", "En vivo"]);
});

it("Música aparece como pestaña aunque la reunión todavía no tenga canciones", async () => {
  functions([{ team_id: MUSIC_TEAM, is_primary: true }]);
  answers.repertoire_song_counts = ok([{ meeting_id: id, songs: 0 }]);
  withTeams([{ team_id: MUSIC_TEAM, area_key: "music", primary: true }]);
  const html = await draw();
  expect(html).toContain(`href="/repertorio/${id}"`);
  expect(html).not.toContain("Ver la música");
});
