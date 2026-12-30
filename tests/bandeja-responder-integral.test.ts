import { beforeEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { prerender } from "react-dom/static";
import { AnsweredLine } from "@/components/inicio/answered-line";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
// A failed read offers «Reintentar», which refreshes through the router.
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/components/requests/mark-notices-read", () => ({
  markRequestNoticesRead: vi.fn(),
}));
vi.mock("@/components/bandeja/leer", () => ({ BandejaLeer: () => null }));
vi.mock("@/components/bandeja/enviado", () => ({
  BandejaEnviado: () => null,
  loadEnviado: async () => [],
}));
vi.mock("@/components/bandeja/nuevo", () => ({
  BandejaNuevo: () => null,
  loadNuevo: async () => [],
}));
vi.mock("@/app/(interno)/pedidos/actions", () => ({
  answerRequest: vi.fn(),
  sendRequest: vi.fn(),
}));
vi.mock("@/lib/confirmation-actions", () => ({
  respondAssignments: vi.fn(),
  answerLiveReplacement: vi.fn(),
  setAssignmentNote: vi.fn(),
}));
vi.mock("@/app/(interno)/disponibilidad/actions", () => ({
  acceptOwnPersonSuggestion: vi.fn(),
  createOwnPerson: vi.fn(),
  linkOwnPerson: vi.fn(),
  removeUnavailability: vi.fn(),
  respondAvailability: vi.fn(),
  addUnavailability: vi.fn(),
  saveDayAnswers: vi.fn(),
}));
vi.mock("@/components/ui/use-back-dismiss", () => ({
  useBackDismiss: () => ({ retire: async () => undefined }),
}));
vi.mock("@/components/availability/add-days-form", () => ({
  AddDaysForm: () => null,
}));
vi.mock("@/components/feedback-form", () => ({
  FeedbackForm: ({ requestId }: { requestId: string }) => `form-${requestId}`,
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
import Bandeja from "../src/app/(interno)/bandeja/page";

const me = "20000000-0000-4000-8000-000000000001";
const other = "20000000-0000-4000-8000-000000000002";
const culto = "10000000-0000-4000-8000-000000000001";
const ensayo = "10000000-0000-4000-8000-000000000002";
const pasado = "10000000-0000-4000-8000-000000000003";
const fb = "70000000-0000-4000-8000-000000000001";

type Row = {
  id: string;
  personId: string;
  personName: string;
  status: "pending" | "confirmed" | "unavailable" | "unsure";
  activity?: string;
  note?: string;
  noteBy?: string | null;
  noteAt?: string | null;
};
const snapshot = (id: string, title: string, date: string, rows: Row[]) => ({
  meetingId: id,
  title,
  date,
  assignments: rows.map((r) => ({
    id: r.id,
    status: r.status,
    respondedAt: null,
    personId: r.personId,
    personName: r.personName,
    teamName: "Cámara y video",
    roleName: "Cámara 1",
    activity: r.activity ?? "Puesto de la reunión",
    declineReason: null,
    note: r.note ?? null,
    ...(r.noteBy ? { noteBy: r.noteBy, noteAt: r.noteAt ?? null } : {}),
    history: [],
  })),
});
const mine = (n: number, status: Row["status"]): Row => ({
  id: `30000000-0000-4000-8000-00000000000${n}`,
  personId: me,
  personName: "Yo Ficticio",
  status,
});

function setup(opts: {
  meetings?: Record<string, ReturnType<typeof snapshot>>;
  availability?: unknown[];
  feedback?: unknown[];
  person?: string | null;
  offers?: unknown[];
  requests?: unknown[];
  failing?: string[];
  calendar?: unknown[];
}) {
  const meetings = opts.meetings ?? {};
  m.rpc.mockImplementation(
    async (name: string, args?: { p_meeting?: string }) => {
      if (opts.failing?.includes(name))
        return { data: null, error: { message: "down" } };
      switch (name) {
        case "list_requests":
          return { data: opts.requests ?? [], error: null };
        case "my_invitation_offers":
          return { data: opts.offers ?? [], error: null };
        case "my_rehearsal_invitations":
          return { data: [], error: null };
        case "confirmation_meetings":
          return {
            data: Object.values(meetings).map((s) => ({
              id: s.meetingId,
              title: s.title,
              date: s.date,
            })),
            error: null,
          };
        case "get_meeting_confirmations":
          return { data: meetings[args!.p_meeting!], error: null };
        case "my_live_replacement_proposals":
          return { data: [], error: null };
        case "list_my_asks":
          return { data: [], error: null };
        case "list_my_availability_requests":
          return { data: opts.availability ?? [], error: null };
        case "my_feedback_requests":
          return { data: opts.feedback ?? [], error: null };
        case "my_mentioned_feedback":
          return { data: [], error: null };
        case "feedback_request_mention_options":
          return { data: [], error: null };
        case "list_askable_teams":
          return { data: [], error: null };
        case "list_unavailability":
          return { data: [], error: null };
        case "list_offered_days":
          return { data: [], error: null };
        case "has_permission":
          return { data: false, error: null };
        case "my_assignment_calendar":
          return { data: opts.calendar ?? [], error: null };
        default:
          return { data: [], error: null };
      }
    },
  );
  const person = opts.person === undefined ? me : opts.person;
  const query = (table: string) => {
    const q: Record<string, unknown> = {
      maybeSingle: async () => ({
        data:
          table === "profiles"
            ? { person_id: person, display_name: "Cuenta Ficticia" }
            : { first_name: "Yo", last_name: "Ficticio" },
        error: null,
      }),
    };
    for (const k of [
      "select",
      "eq",
      "order",
      "in",
      "limit",
      "is",
      "not",
      "gte",
    ])
      q[k] = () => q;
    q.then = (done: (v: unknown) => unknown) => done({ data: [], error: null });
    return q;
  };
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: { from: query, rpc: m.rpc },
  });
}
const render = async (params: Record<string, string> = {}) => {
  const { prelude } = await prerender(
    await Bandeja({
      searchParams: Promise.resolve({ tab: "responder", ...params }),
    }),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
import { SOURCE_FAILED } from "../src/lib/bandeja-load";
const turnsFailed = SOURCE_FAILED.turnos;
// The number on the «Responder» tab (what the old three tabs added up to).
const count = (n: number) =>
  new RegExp(
    `Responder<span class="respuestas-count">[^>]*> esperan respuesta: </span>${n}<`,
  );
const askedDate = (answer: "can" | "cannot" | "pending", day: string) => ({
  team_id: "50000000-0000-4000-8000-000000000001",
  team_name: "Música",
  date: day,
  answer,
  auto_absence: false,
  responded_at: answer === "pending" ? null : "2099-01-01T12:00:00Z",
});
const feedbackRequest = (submitted: boolean) => ({
  id: fb,
  meetingId: culto,
  title: "Culto del 15 nov",
  dueAt: "2026-11-01T10:00:00Z",
  submittedAt: submitted ? "2026-11-02T10:00:00Z" : null,
  category: submitted ? "all_good" : null,
  comment: submitted ? "Salió bien" : null,
});
beforeEach(() => vi.resetAllMocks());

// Ported from tests/respuestas-page.test.ts (the old /respuestas page, gone):
// the same reads and the same cards, now on the «Responder» tab of /bandeja.
// Dropped with the old page: the three inner tabs and the «N pendientes tuyos»
// total (the tab number is the total now), and the old texts of a failed read
// («No pudimos cargar todas tus asignaciones», «...tus propuestas de reemplazo»)
// that are now the Bandeja's «No pudimos cargar tus turnos ni tus reemplazos.».

it("shows one number for everything pending and lists each thing in the same page", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        mine(1, "pending"),
      ]),
      [ensayo]: snapshot(ensayo, "Ensayo general", "2099-11-25", [
        mine(2, "pending"),
      ]),
    },
    availability: [askedDate("pending", "2099-11-29")],
    feedback: [feedbackRequest(false)],
  });
  const html = await render();
  expect(html).toContain("<h1>Bandeja</h1>");
  expect(html).toMatch(count(4));
  expect(html).toMatch(
    /<a aria-current="page" href="\/bandeja\?tab=responder"/,
  );
  expect(html).toContain("Culto del domingo");
  expect(html).toContain("Ensayo general");
  expect(html).toContain("Música te pregunta");
  expect(html).toContain(`form-${fb}`);
  expect(html).not.toContain("Estás al día");
});
it("counts and shows pending assignments beyond the first eight meetings", async () => {
  const meetings = Object.fromEntries(
    Array.from({ length: 9 }, (_, index) => {
      const id = `10000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
      return [
        id,
        snapshot(id, `Reunión ${index + 1}`, "2099-11-22", [
          mine(1, "pending"),
        ]),
      ];
    }),
  );
  setup({ meetings });
  const html = await render();
  expect(html).toMatch(count(9));
  expect(html).toContain("Reunión 9");
});

it("limits simultaneous snapshot reads while showing all meetings", async () => {
  const meetings = Object.fromEntries(
    Array.from({ length: 17 }, (_, index) => {
      const id = `10000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
      return [
        id,
        snapshot(id, `Reunión ${index + 1}`, "2099-11-22", [
          mine(1, "pending"),
        ]),
      ];
    }),
  );
  setup({ meetings });
  const rpc = m.rpc.getMockImplementation()!;
  let active = 0;
  let peak = 0;
  m.rpc.mockImplementation(async (name: string, args?: never) => {
    if (name !== "get_meeting_confirmations") return rpc(name, args);
    active++;
    peak = Math.max(peak, active);
    await Promise.resolve();
    const result = await rpc(name, args);
    active--;
    return result;
  });
  const html = await render();
  expect(peak).toBeLessThanOrEqual(8);
  expect(html).toMatch(count(17));
  expect(html).toContain("Reunión 17");
});

it("still counts and displays a successfully loaded live proposal", async () => {
  setup({});
  const rpc = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation(async (name: string, args?: never) =>
    name === "my_live_replacement_proposals"
      ? {
          data: [
            {
              id: culto,
              meeting_title: "Culto",
              team_name: "Música",
              role_name: "Voz",
              original_name: "Ana",
            },
          ],
          error: null,
        }
      : rpc(name, args),
  );
  const html = await render();
  expect(html).toMatch(count(1));
  expect(html).toContain("Reemplazar a Ana en Voz");
  expect(html).not.toContain(turnsFailed);
});

it("shows the proposal read error next to the dates, and never «Estás al día»", async () => {
  setup({
    availability: [askedDate("pending", "2099-11-29")],
    failing: ["my_live_replacement_proposals"],
  });
  const html = await render();
  expect(html).toContain("Música te pregunta");
  expect(html).toContain(turnsFailed);
  expect(html).not.toContain("Estás al día");
});

it("does not present a partial number when live proposals cannot be read", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        mine(1, "pending"),
      ]),
    },
    failing: ["my_live_replacement_proposals"],
  });
  const html = await render();
  expect(html).toContain("Culto del domingo");
  expect(html).toContain(turnsFailed);
  expect(html).not.toContain("Estás al día");
  expect(html).not.toMatch(/Responder<span class="respuestas-count">/);
  setup({ failing: ["my_live_replacement_proposals"] });
  const empty = await render();
  expect(empty).toContain(turnsFailed);
  expect(empty).not.toContain("Estás al día");
});

const hundredMeetings = (upcomingCount: number) =>
  Object.fromEntries(
    // Real database order (#378): upcoming meetings first, past ones after.
    Array.from({ length: 100 }, (_, index) => {
      const id = `10000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
      return [
        id,
        snapshot(
          id,
          `Reunión ${index + 1}`,
          index < upcomingCount ? "2099-01-01" : "2020-01-01",
          [mine(1, "pending")],
        ),
      ];
    }),
  );

it("does not warn when 100 rows hold fewer than 100 upcoming meetings", async () => {
  setup({ meetings: hundredMeetings(1) });
  const html = await render();
  expect(html).toContain("Reunión 1");
  expect(html).toMatch(count(1));
  expect(html).not.toContain(turnsFailed);
});

it("marks the list incomplete when 100 or more upcoming meetings may be cut", async () => {
  setup({ meetings: hundredMeetings(100) });
  const html = await render();
  expect(html).toContain("Reunión 1");
  expect(html).toContain(turnsFailed);
  expect(html).not.toContain("Estás al día");
  expect(html).not.toMatch(/Responder<span class="respuestas-count">/);
});

it("does not warn below the 100-row limit", async () => {
  setup({
    meetings: Object.fromEntries(
      Object.entries(hundredMeetings(1)).slice(0, 99),
    ),
  });
  const html = await render();
  expect(html).toMatch(count(1));
  expect(html).not.toContain(turnsFailed);
});

it("Confirmar: Confirmar / No puedo per card, the note once, no title and no Program tools", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        mine(1, "pending"),
      ]),
      [ensayo]: snapshot(ensayo, "Ensayo general", "2099-11-25", [
        mine(2, "pending"),
      ]),
    },
  });
  const html = await render();
  expect(html.match(/>Confirmar<\/button>/g)).toHaveLength(2);
  expect(html.match(/>No puedo<\/button>/g)).toHaveLength(2);
  expect(
    html.match(
      /Si no podés, tu puesto queda libre y Coordinación busca a otra persona\./g,
    ),
  ).toHaveLength(1);
  expect(html).not.toContain("¿Qué pasa si digo que no puedo?");
  expect(html).not.toContain("Participantes");
  expect(html).not.toContain("Gestionar puestos");
  // «No puedo» asks in place before answering (owner decision 04/12/2026).
  expect(html).toMatch(/<button[^>]*type="button"[^>]*>No puedo</);
  expect(html).not.toContain("Motivo (opcional)");
  expect(html).toContain('name="volver" value="respuestas"');
});
it("Confirmar: what is already answered goes under «Ya contestaste»", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        mine(1, "pending"),
      ]),
      [ensayo]: snapshot(ensayo, "Ensayo general", "2099-11-25", [
        mine(2, "confirmed"),
      ]),
    },
  });
  const html = await render();
  const answered = html.indexOf("Ya contestaste");
  expect(answered).toBeGreaterThan(html.indexOf("Culto del domingo"));
  expect(html.indexOf("Ensayo general")).toBeGreaterThan(answered);
  expect(html).toContain("✓ Confirmado");
  const fold = /<details class="panel bandeja-answered"[^>]*>/;
  expect(html.match(fold)?.[0]).not.toContain("open");
  // «Cambiar respuesta» arrives with its meeting: the fold is already open.
  expect((await render({ meeting: ensayo })).match(fold)?.[0]).toContain(
    "open",
  );
  expect((await render({ meeting: culto })).match(fold)?.[0]).not.toContain(
    "open",
  );
});
it("«Cambiar respuesta» lands on the card of its meeting", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        mine(1, "pending"),
      ]),
      [ensayo]: snapshot(ensayo, "Ensayo general", "2099-11-25", [
        mine(2, "confirmed"),
      ]),
    },
  });
  const link = renderToStaticMarkup(
    createElement(AnsweredLine, {
      meeting: { id: ensayo, title: "Ensayo general", status: "confirmed" },
    }),
  ).match(/href="([^"]+)"/)![1];
  const target = new URL(link.replaceAll("&amp;", "&"), "http://app.test");
  const html = await render({ meeting: target.searchParams.get("meeting")! });
  expect(target.hash).not.toBe("");
  const card = html.indexOf(`id="${target.hash.slice(1)}"`);
  expect(card).toBeGreaterThan(html.indexOf("Ya contestaste"));
  expect(html.indexOf("Ensayo general", card)).toBeGreaterThan(card);
});
it("Confirmar: past meetings are not offered unless a link asks for them", async () => {
  setup({
    meetings: {
      [pasado]: snapshot(pasado, "Culto viejo", "2020-01-05", [
        mine(3, "pending"),
      ]),
    },
  });
  expect(await render()).not.toContain("Culto viejo");
  expect(await render({ meeting: pasado })).toContain("Culto viejo");
});
it("Confirmar: a past meeting asked by a link is informative, with no answer buttons", async () => {
  setup({
    meetings: {
      [pasado]: snapshot(pasado, "Culto viejo", "2020-01-05", [
        mine(3, "pending"),
      ]),
    },
  });
  const html = await render({ meeting: pasado });
  expect(html).toContain("Culto viejo");
  expect(html).toContain("Reunión pasada");
  expect(html).not.toMatch(/>Confirmar<\/button>/);
  expect(html).not.toMatch(/>No puedo<\/button>/);
});
it("Confirmar: someone who answers for others gets a link to the management view", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        { ...mine(1, "pending"), personId: other, personName: "Ana Ficticia" },
      ]),
    },
  });
  const html = await render();
  expect(html).toContain(`href="/cronograma/${culto}/personas"`);
  expect(html).toContain("Responder por otras personas");
  // Others' answers are not this person's to give here.
  expect(html).not.toContain("Ana Ficticia");
  expect(html).toContain("Estás al día");
});
it("Disponibilidad: only dates pending show the buttons, with the link to mark them all", async () => {
  setup({ availability: [askedDate("pending", "2099-11-29")] });
  const html = await render();
  expect(html).toContain("te pregunta");
  expect(html).toContain(">Puedo<");
  expect(html).toContain(">No puedo<");
  expect(html).toContain('href="/mi-servicio?tab=disponibilidad"');
  expect(html).toContain('<span id="disponibilidad"></span>');
  expect(html).not.toContain("Domingos que puedo");
  expect(html).not.toContain("Bloquear un rango de fechas");
  expect(html).not.toContain("Avisaste que no podés");
  expect(m.rpc).not.toHaveBeenCalledWith(
    "list_unavailability",
    expect.anything(),
  );
  expect(m.rpc).not.toHaveBeenCalledWith(
    "list_offered_days",
    expect.anything(),
  );
});
it("Disponibilidad: pending dates carry the buttons, what was sent is read-only inside «Ya contestaste»", async () => {
  setup({
    availability: [
      askedDate("pending", "2099-11-29"),
      askedDate("can", "2099-12-06"),
    ],
  });
  const html = await render();
  expect(html.match(/name="response"/g)).toHaveLength(2);
  expect(html).toContain("Ya contestaste · 1");
  expect(html.indexOf("Ya contestaste")).toBeGreaterThan(
    html.indexOf('name="response"'),
  );
  expect(html).toContain("Respuesta guardada");
  expect(html).toContain("Disponible · todavía sin puesto");
});
it("Disponibilidad: with every date answered, the fold carries the #disponibilidad anchor", async () => {
  setup({ availability: [askedDate("can", "2099-12-06")] });
  const html = await render();
  expect(html).toContain('id="disponibilidad"');
  expect(html).toContain("Ya contestaste · 1");
  expect(html).not.toContain('name="response"');
  expect(html).toContain("Estás al día");
});
it("Feedback: an open request is answered in place and folded, what was sent is folded below", async () => {
  setup({
    feedback: [
      feedbackRequest(false),
      {
        ...feedbackRequest(true),
        id: "70000000-0000-4000-8000-000000000002",
        title: "Culto del 8 nov",
      },
    ],
  });
  const html = await render();
  expect(html).toMatch(count(1));
  expect(html).toContain('<span id="feedback"></span>');
  expect(html).toContain(`form-${fb}`);
  expect(html).toMatch(/<details[^>]*class="panel feedback-fold"/);
  expect(html).toContain("Enviadas");
  expect(html).toContain("Culto del 8 nov");
  expect(html).not.toContain("Feedback donde te mencionaron");
});
it("Feedback: with nothing open, the folded history carries the #feedback anchor", async () => {
  setup({
    feedback: [
      {
        ...feedbackRequest(true),
        id: "70000000-0000-4000-8000-000000000002",
        title: "Culto del 8 nov",
      },
    ],
  });
  const html = await render();
  expect(html.match(/id="feedback"/g)).toHaveLength(1);
  expect(html).toContain("Culto del 8 nov");
});
it("says «Estás al día» with «Nada para responder.» when nothing waits anywhere", async () => {
  setup({});
  const html = await render();
  expect(html).toContain("Estás al día");
  expect(html).toContain("Nada para responder.");
  expect(html).not.toMatch(/Responder<span class="respuestas-count">/);
  expect(html).toMatch(
    /<a aria-current="page" href="\/bandeja\?tab=responder"/,
  );
  expect(html.match(/Estás al día/g)).toHaveLength(1);
});
it("keeps working when the dates and the feedback cannot be read", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        mine(1, "pending"),
      ]),
    },
  });
  const rpc = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation(async (name: string, args?: never) =>
    name === "list_my_availability_requests" || name === "my_feedback_requests"
      ? { data: null, error: { message: "db" } }
      : rpc(name, args),
  );
  const html = await render();
  expect(html).toContain("Culto del domingo");
  expect(html).toContain(SOURCE_FAILED.fechas);
  expect(html).toContain(SOURCE_FAILED.feedback);
  expect(html).not.toContain("Estás al día");
});
it("does not show a number when part of the list could not be read", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        mine(1, "pending"),
      ]),
    },
    availability: [askedDate("pending", "2099-11-29")],
    feedback: [feedbackRequest(false)],
  });
  const rpc = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation(async (name: string, args?: never) =>
    name === "list_requests"
      ? { data: null, error: { message: "db" } }
      : rpc(name, args),
  );
  const html = await render();
  // «Me piden» is unknown: a number would undercount.
  expect(html).toContain("Culto del domingo");
  expect(html).not.toMatch(/Responder<span class="respuestas-count">/);
});
it("tells an account without a person how to link it", async () => {
  setup({ person: null });
  const html = await render();
  expect(html).toContain("Tu cuenta todavía no está vinculada a una persona");
  expect(html).toContain('href="/mi-servicio?tab=disponibilidad"');
});
it("shows the saved and the error notices on top of the list", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        mine(1, "pending"),
      ]),
    },
  });
  expect(await render({ ok: "1" })).toContain("Respuestas guardadas.");
  expect(await render({ error: "motivo" })).toContain(
    "El motivo puede tener hasta 300 caracteres.",
  );
  expect(await render({ error: "conflicto" })).toContain(
    "Alguien cambió esta respuesta recién.",
  );
});

it("the card names the team and the post, and shows the manager's note", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        {
          ...mine(1, "pending"),
          note: "Llegá a las 9:30 para probar la señal.",
        },
      ]),
      [ensayo]: snapshot(ensayo, "Ensayo general", "2099-11-25", [
        {
          ...mine(2, "pending"),
          activity: "Testimonio",
        },
      ]),
    },
  });
  const html = await render();
  expect(html).toContain(
    '<p class="muted">Dom 22/11 · Cámara 1 · Cámara y video</p>',
  );
  // The meeting post says nothing extra; a specific activity is named under it.
  expect(html).not.toContain("Puesto de la reunión");
  expect(html).toContain('<p class="muted">Testimonio</p>');
  expect(html).toContain("«Llegá a las 9:30 para probar la señal.»");
  expect(html.match(/Nota del Responsable/g)).toHaveLength(1);
});
it("the note says who wrote it and when; without an author it keeps the plain label", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        {
          ...mine(1, "pending"),
          note: "Llegá a las 9:30.",
          noteBy: "Lucas Ficticio",
          noteAt: "2099-11-20T15:00:00.000Z",
        },
      ]),
      [ensayo]: snapshot(ensayo, "Ensayo general", "2099-11-25", [
        { ...mine(2, "pending"), note: "Traé el trípode." },
      ]),
    },
  });
  const html = await render();
  expect(html).toContain("Lucas Ficticio, Responsable");
  expect(html).toMatch(/Lucas Ficticio, Responsable[^<]*20 nov/);
  // A note written before authors were kept still reads as it always did.
  expect(html).toContain("«Traé el trípode.»");
  expect(html).toContain("Nota del Responsable");
  expect(html.match(/, Responsable/g)).toHaveLength(1);
});
it("una cuenta eliminada como autora no queda como «Cuenta eliminada, Responsable»", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        {
          ...mine(1, "pending"),
          note: "Llegá a las 9:30.",
          noteBy: "Cuenta eliminada",
          noteAt: "2099-11-20T15:00:00.000Z",
        },
      ]),
    },
  });
  const html = await render();
  expect(html).toContain("Cuenta eliminada · 20 nov");
  expect(html).not.toContain("Cuenta eliminada, Responsable");
});
it("each card offers «Confirmar», «No puedo» and «Aún no lo sé», stacked", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        mine(1, "pending"),
      ]),
      [ensayo]: snapshot(ensayo, "Ensayo general", "2099-11-25", [
        mine(2, "pending"),
      ]),
    },
  });
  const html = await render();
  // Tanda 4 (13/12/2026): «Aún no lo sé» is offered again (removed 04/12/2026).
  expect(html.match(/>Aún no lo sé<\/button>/g)).toHaveLength(2);
  expect(html.match(/class="request-actions answer-stack"/g)).toHaveLength(2);
  expect(
    html.match(/<button[^>]*type="button"[^>]*>Confirmar<\/button>/g),
  ).toHaveLength(2);
  expect(html.match(/>No puedo<\/button>/g)).toHaveLength(2);
});
it("«Aún no lo sé» still counts as pending: same number, still before «Ya contestaste», and it can change", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        mine(1, "unsure"),
      ]),
      [ensayo]: snapshot(ensayo, "Ensayo general", "2099-11-25", [
        mine(2, "confirmed"),
      ]),
    },
  });
  const html = await render();
  // The number counts the undecided card (1), not the confirmed one.
  expect(html).toMatch(count(1));
  expect(html.indexOf("Culto del domingo")).toBeLessThan(
    html.indexOf("Ya contestaste"),
  );
  expect(html).toContain("Aún no lo sé");
  expect(html).not.toContain('value="unsure"');
  expect(html).toContain("Te recordamos 7 y 2 días antes.");
  // It does not promise something nobody does: Programa is not pushed a notice.
  expect(html).not.toContain("Le avisamos a Programa");
  // The person can still confirm or say «No puedo» whenever they want.
  expect(html).toContain(">Confirmar</button>");
  expect(html).toContain(">No puedo</button>");
  // The manager's third-person wording never shows on the person's own card.
  expect(html).not.toContain("Aún no sabe");
});
it("a card with an answered row and an undecided one stays pending", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        mine(1, "confirmed"),
        { ...mine(3, "unsure"), activity: "Testimonio" },
      ]),
    },
  });
  const html = await render();
  expect(html).not.toContain("Ya contestaste");
  expect(html).toMatch(count(1));
});

// Recorrido 18/11/2026: la tarjeta dice el estado una sola vez y el aviso de
// guardado concuerda en número con lo que se respondió.
it("«Aún no lo sé» con un solo puesto dice el estado una vez en la tarjeta", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        mine(1, "unsure"),
      ]),
    },
  });
  const html = await render();
  expect(html.match(/<strong>Aún no lo sé<\/strong>/g)).toBeNull();
  expect(html).toContain("Aún no lo sé");
});
it("con dos puestos la tarjeta sigue diciendo el estado de cada uno", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        mine(1, "unsure"),
        { ...mine(2, "confirmed"), activity: "Testimonio" },
      ]),
    },
  });
  const html = await render();
  // Each post says its state with a chip (yellow waits, green is done).
  expect(html).toMatch(/data-tone="warn">[^]*?<\/svg>Aún no lo sé<\/span>/);
  expect(html).toMatch(/data-tone="ok">[^]*?<\/svg>Confirmado<\/span>/);
});
it("el aviso de guardado va en singular con un puesto y en plural con varios", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        mine(1, "pending"),
      ]),
      [ensayo]: snapshot(ensayo, "Ensayo general", "2099-11-25", [
        mine(2, "pending"),
        { ...mine(3, "pending"), activity: "Testimonio" },
      ]),
    },
  });
  expect(await render({ ok: "1", meeting: culto })).toContain(
    "Respuesta guardada.",
  );
  expect(await render({ ok: "1", meeting: ensayo })).toContain(
    "Respuestas guardadas.",
  );
});

it("an invitation Inicio asks about is also answerable here", async () => {
  setup({
    offers: [
      {
        id: "88888888-8888-4888-8888-888888888881",
        team_id: "50000000-0000-4000-8000-000000000001",
        team: "Multimedia",
        level: "collaborator",
        expires_at: "2099-12-01T00:00:00Z",
        invited_by: "Ana Ficticia",
      },
    ],
  });
  const html = await render();
  expect(html).not.toContain("Estás al día");
  expect(html).toContain("Ana Ficticia te invitó a Multimedia");
  expect(html).toContain('name="volver" value="avisos"');
  expect(html).toMatch(count(1));
});

it("a failed assignments read never says «Estás al día»", async () => {
  setup({ failing: ["confirmation_meetings"] });
  const html = await render();
  expect(html).toContain(turnsFailed);
  expect(html).not.toContain("Estás al día");
});

it("a failed feedback read stays in the list, with the tabs still there", async () => {
  setup({ failing: ["my_feedback_requests"] });
  const html = await render();
  expect(html).toContain("<h1>Bandeja</h1>");
  expect(html).toContain("No pudimos cargar tu feedback");
  expect(html).not.toContain("Estás al día");
});

// Owner, 04/12/2026: what Inicio asks, the Bandeja lists too; a request is
// answered right in the list now.
const pending = {
  id: "99999999-0000-4000-8000-000000000001",
  meetingId: culto,
  meetingTitle: "Culto del domingo",
  date: "2099-11-22",
  body: "¿Podés sumar una luz?",
  state: "pending",
  answer: null,
  createdAt: "2026-12-01T12:00:00Z",
  answeredAt: null,
  sender: "Ana Ficticia",
  senderKind: "team",
  to: "Sonido",
  answeredBy: null,
  canAnswer: true,
};

it("a pending request is listed, counted and answered in the list", async () => {
  setup({ requests: [pending] });
  const html = await render();
  expect(html).toContain("¿Podés sumar una luz?");
  expect(html).toContain(`id="bandeja-pedido-${pending.id}"`);
  expect(html).toMatch(count(1));
  expect(html).not.toContain("Estás al día");
});

it("my own request with others able to answer is not listed", async () => {
  setup({ requests: [{ ...pending, mine: true, alone: false }] });
  const html = await render();
  expect(html).not.toContain("¿Podés sumar una luz?");
  expect(html).toContain("Estás al día");
});

it("a failed requests read is said, never «Estás al día»", async () => {
  setup({ failing: ["list_requests"] });
  const html = await render();
  expect(html).toContain("No pudimos cargar tus pedidos");
  expect(html.match(/Reintentar<\/button>/g)).toHaveLength(1);
  expect(html).not.toContain("Estás al día");
});

// Ported from tests/respuestas-confirmar-unico.test.ts (08/12/2026, like old
// issue 4 in Avisos): only the first pending meeting keeps a primary «Confirmar»;
// every other one is outlined.
const confirmClasses = (html: string) =>
  [
    ...html.matchAll(
      /<button[^>]*class="([^"]*)"[^>]*>(?:<[^>]+>)*Confirmar</g,
    ),
  ].map((m) => m[1]);
const ids = (n: number) =>
  `10000000-0000-4000-8000-${String(n + 10).padStart(12, "0")}`;

it("one primary «Confirmar»: only the first pending meeting is primary", async () => {
  const meetings = Object.fromEntries(
    [1, 2, 3].map((n) => [
      ids(n),
      snapshot(ids(n), `Reunión ${n}`, `2099-12-${10 + n * 3}`, [
        mine(n, "pending"),
      ]),
    ]),
  );
  setup({ meetings });
  const classes = confirmClasses(await render());
  expect(classes).toHaveLength(3);
  expect(classes[0]).toContain("button-primary");
  expect(classes.slice(1).every((c) => c.includes("button-outline"))).toBe(
    true,
  );
});

it("one primary «Confirmar»: a card answered post by post has one primary, on its first post", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-12-13", [
        { ...mine(1, "pending"), activity: "Alabanza" },
        { ...mine(2, "pending"), activity: "Ofrendas" },
      ]),
    },
  });
  const classes = confirmClasses(await render());
  expect(classes).toHaveLength(2);
  expect(classes.filter((c) => c.includes("button-primary"))).toHaveLength(1);
  expect(classes[0]).toContain("button-primary");
});

it("one primary answer across kinds: an invitation and turns", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-12-13", [
        mine(1, "pending"),
      ]),
    },
    offers: [1, 2].map((n) => ({
      id: `88888888-8888-4888-8888-88888888888${n}`,
      team_id: `50000000-0000-4000-8000-00000000000${n}`,
      team: `Equipo ${n}`,
      level: "collaborator",
      invited_by: "Ana Ficticia",
      expires_at: "2099-12-01T00:00:00Z",
    })),
  });
  const html = await render();
  expect(html).toContain(">Confirmar</button>");
  expect(html.match(/>Aceptar</g)).toHaveLength(2);
  const answers = [
    ...html.matchAll(
      /<button[^>]*class="([^"]*)"[^>]*>(?:<[^>]+>)*(?:Confirmar|Aceptar)</g,
    ),
  ].map((m) => m[1]);
  expect(answers).toHaveLength(3);
  expect(answers.filter((c) => c.includes("button-primary"))).toHaveLength(1);
  expect(answers[0]).toContain("button-primary");
});
it("the turn card shows the published time of one's own turn", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        mine(1, "pending"),
      ]),
    },
    calendar: [
      {
        assignment_id: mine(1, "pending").id,
        meeting_id: culto,
        title: "Culto del domingo",
        starts_at: "2099-11-22T12:00:00Z",
        ends_at: "2099-11-22T14:00:00Z",
        team: "Cámara y video",
        role: "Cámara 1",
        activity: null,
        status: "pending",
        activity_starts_at: "2099-11-22T13:00:00Z",
      },
    ],
  });
  expect(await render()).toContain(
    '<p class="muted">Dom 22/11 · 10:00 · Cámara 1 · Cámara y video</p>',
  );
});
it("without a calendar read the card just leaves the time out", async () => {
  setup({
    meetings: {
      [culto]: snapshot(culto, "Culto del domingo", "2099-11-22", [
        mine(1, "pending"),
      ]),
    },
    failing: ["my_assignment_calendar"],
  });
  const html = await render();
  expect(html).toContain(
    '<p class="muted">Dom 22/11 · Cámara 1 · Cámara y video</p>',
  );
  expect(html).not.toContain(turnsFailed);
});
