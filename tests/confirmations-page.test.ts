import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/app/(interno)/confirmaciones/actions", () => ({
  respondAssignments: vi.fn(),
  setAssignmentNote: vi.fn(),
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
import Confirmations from "../src/app/(interno)/confirmaciones/page";

const meetingId = "10000000-0000-4000-8000-000000000001";
const otherMeeting = "10000000-0000-4000-8000-000000000002";
const ana = "20000000-0000-4000-8000-000000000001";
const beto = "20000000-0000-4000-8000-000000000002";
const id = (n: number) => `30000000-0000-4000-8000-00000000000${n}`;
const assignment = (
  n: number,
  personId: string,
  personName: string,
  status: string,
  activity = "Alabanza",
  roleName: string | null = "Director musical",
) => ({
  id: id(n),
  status,
  respondedAt: null,
  personId,
  personName,
  teamName: "Música",
  roleName,
  activity,
  history: [] as {
    event: string;
    at: string;
    status: string | null;
    previousStatus: string | null;
  }[],
});

function setup(
  assignments: ReturnType<typeof assignment>[],
  title = "General",
  date = "2026-10-25",
) {
  m.rpc.mockImplementation((name: string) => {
    if (name === "confirmation_meetings")
      return Promise.resolve({
        data: [
          { id: meetingId, title, date },
          { id: otherMeeting, title: "Jóvenes", date: "2026-11-01" },
        ],
        error: null,
      });
    if (name === "can_staff_meeting")
      return Promise.resolve({ data: false, error: null });
    if (name === "get_meeting_confirmations")
      return Promise.resolve({
        data: {
          meetingId,
          title,
          date,
          assignments,
        },
        error: null,
      });
    return Promise.resolve({ data: null, error: { message: "Forbidden" } });
  });
}
async function render(query: Record<string, string> = {}) {
  return renderToStaticMarkup(
    await Confirmations({ searchParams: Promise.resolve(query) }),
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: {
      rpc: m.rpc,
      // The viewer's own person is nobody in these meetings: they manage others.
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: () =>
              Promise.resolve({
                data: { person_id: "30000000-0000-4000-8000-000000000009" },
                error: null,
              }),
          }),
        }),
      }),
    },
  });
});

// F2-16: with no meeting in the url the page opens on the next one; only the
// date is faked so the render keeps its real timers.
const at = (iso: string) =>
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(iso) });
afterEach(() => vi.useRealTimers());

it("sin reunión en la url abre en la próxima, no en la pasada", async () => {
  at("2026-10-30T15:00:00Z");
  setup([assignment(1, ana, "Ana Ficticia", "pending")]);
  const html = await render();
  expect(html).toMatch(/<a aria-current="page"[^>]*>1 nov<\/a>/);
  expect(html).not.toMatch(/<a aria-current="page"[^>]*>25 oct<\/a>/);
  // Not only the tab: the data asked for is the next meeting's.
  expect(m.rpc).toHaveBeenCalledWith("get_meeting_confirmations", {
    p_meeting: otherMeeting,
  });
  expect(m.rpc).toHaveBeenCalledWith("can_staff_meeting", {
    p_meeting: otherMeeting,
  });
});

it("con ?meeting= pide los datos de esa reunión", async () => {
  at("2026-10-30T15:00:00Z");
  setup([assignment(1, ana, "Ana Ficticia", "pending")]);
  await render({ meeting: meetingId });
  expect(m.rpc).toHaveBeenCalledWith("get_meeting_confirmations", {
    p_meeting: meetingId,
  });
  expect(m.rpc).not.toHaveBeenCalledWith("get_meeting_confirmations", {
    p_meeting: otherMeeting,
  });
});

it("una pestaña por reunión con día corto y nombre; la elegida queda marcada", async () => {
  at("2026-10-20T15:00:00Z");
  setup([assignment(1, ana, "Ana Ficticia", "pending")]);
  const html = await render();
  expect(html).toContain('aria-label="25 oct · General"');
  expect(html).toContain('aria-label="1 nov · Jóvenes"');
  expect(html).toMatch(/<a aria-current="page"[^>]*>25 oct<\/a>/);
  expect(html).not.toMatch(/<a aria-current="page"[^>]*>1 nov<\/a>/);
});

it("resume cuántos confirmaron y cuántos faltan", async () => {
  setup([
    assignment(1, ana, "Ana Ficticia", "confirmed"),
    assignment(2, beto, "Beto Ficticio", "pending"),
    assignment(3, beto, "Beto Ficticio", "pending", "Cierre"),
  ]);
  const html = await render();
  expect(html).toContain("1 de 3 confirmados");
  expect(html).toContain("2 pendientes");
});

it("«Pendientes» es el filtro por defecto y «Todos» muestra también a quien ya confirmó", async () => {
  setup([
    assignment(1, ana, "Ana Ficticia", "confirmed"),
    assignment(2, beto, "Beto Ficticio", "pending"),
  ]);
  const pending = await render();
  expect(pending).toContain("Asignaciones de Beto Ficticio");
  expect(pending).not.toContain("Asignaciones de Ana Ficticia");
  const all = await render({ ver: "todos" });
  expect(all).toContain("Asignaciones de Ana Ficticia");
  expect(all).toContain("Asignaciones de Beto Ficticio");
  expect(pending).toMatch(/aria-current="page"[^>]*>Pendientes<\/a>/);
  expect(all).toMatch(/aria-current="page"[^>]*>Todos<\/a>/);
});

it("con todo respondido avisa que no queda nadie y ofrece ver a todos", async () => {
  setup([assignment(1, ana, "Ana Ficticia", "confirmed")]);
  const html = await render();
  expect(html).toContain("Todo confirmado. No queda nadie por responder.");
  expect(html).toContain("Ver todos");
});

it("por persona: rol y cantidad de actividades, estado, «Confirmar» y «No puedo»; lo demás en el «⋯»", async () => {
  setup([
    assignment(1, beto, "Beto Ficticio", "pending"),
    assignment(2, beto, "Beto Ficticio", "pending", "Cierre"),
  ]);
  const html = await render();
  expect(html).toContain("Director musical, 2 actividades");
  expect(html).toContain(" Pendiente</span>");
  const menu = html.match(
    /<details class="overflow-menu"[\s\S]*?<\/details>/,
  )![0];
  expect(menu).toContain("Volver a pendiente");
  expect(html.replace(menu, "")).not.toContain("Volver todo a pendiente");
});

it("la respuesta de la persona sigue cubriendo todas sus asignaciones", async () => {
  setup([
    assignment(1, beto, "Beto Ficticio", "pending"),
    assignment(2, beto, "Beto Ficticio", "pending", "Cierre"),
  ]);
  const html = await render();
  const header = html.match(
    /class="person-actions answer-stack"[\s\S]*?<\/section>/,
  )![0];
  expect(header).toContain(id(1));
  expect(header).toContain(id(2));
  expect(header).toContain("Confirmar");
  expect(header).toContain("No puedo");
});

it("una sola actividad no repite los botones de la persona en la fila", async () => {
  setup([assignment(1, beto, "Beto Ficticio", "pending")]);
  const html = await render();
  expect(html.match(/>Confirmar</g)).toHaveLength(1);
  expect(html.match(/>No puedo</g)).toHaveLength(1);
});

it("el resumen no se anuncia como estado: «Respuestas guardadas» sigue siendo el único aviso", async () => {
  setup([assignment(1, beto, "Beto Ficticio", "pending")]);
  const html = await render({ ok: "1" });
  expect(html.match(/role="status"/g)).toHaveLength(1);
  expect(html).toMatch(/role="status"[^>]*>Respuestas guardadas/);
});

it("uses short meeting tabs without duplicating the title", async () => {
  setup([assignment(1, ana, "Ana Ficticia", "pending")]);
  const html = await render();
  expect(html).toContain('aria-label="25 oct · General"');
  expect(html).toContain(">25 oct</a>");
  expect(html).not.toContain(">25 oct · General</a>");
});

it("marks each current answer instead of offering the same response again", async () => {
  setup([
    assignment(1, beto, "Beto Ficticio", "confirmed"),
    assignment(2, beto, "Beto Ficticio", "pending", "Cierre"),
    assignment(3, beto, "Beto Ficticio", "unavailable", "Oración"),
  ]);
  const html = await render({ ver: "todos" });
  expect(html).toContain('aria-label="Estado actual: Confirmado"');
  expect(html).toContain('aria-label="Estado actual: No puedo"');
  expect(html).toContain(">Volver a pendiente</button>");
});

it("marks a single already-confirmed assignment without offering Confirmar again", async () => {
  setup([assignment(1, ana, "Ana Ficticia", "confirmed")]);
  const html = await render({ ver: "todos" });
  expect(html).toContain('aria-label="Estado actual: Confirmado"');
  expect(html).not.toContain(">Confirmar</button>");
});

it("does not repeat the date when it is already included in the meeting title", async () => {
  setup(
    [assignment(1, ana, "Ana Ficticia", "pending")],
    "Encuentro · Domingo 25 de octubre",
  );
  const html = await render();
  expect(html).toContain("<h2>Encuentro · Domingo 25 de octubre</h2>");
  expect(html).not.toContain("Domingo 25 de octubre · 25 de octubre de 2026");
});
it("keeps the date visible when the title does not contain it", async () => {
  setup([assignment(1, ana, "Ana Ficticia", "pending")]);
  expect(await render()).toContain("<h2>General · 25 de octubre de 2026</h2>");
});

it("offers «No puedo» as a button that does not answer on its own", async () => {
  setup([assignment(1, beto, "Beto Ficticio", "pending")]);
  const html = await render();
  expect(html).toMatch(/<button[^>]*type="button"[^>]*>No puedo</);
  expect(html).toContain('name="expected"');
  expect(html).not.toContain('name="reason"');
  // The unavailable answer only exists after that first tap.
  // The only submit is the hidden one the modal presses.
  expect(html).toMatch(/<button type="submit" class="answer-submit"/);
});

it("marks a single unavailable assignment without offering the same decline again", async () => {
  setup([assignment(1, ana, "Ana Ficticia", "unavailable")]);
  const html = await render({ ver: "todos" });
  expect(html).toContain('aria-label="Estado actual: No puedo"');
  expect(html).not.toContain(">No puedo</summary>");
  expect(html).toContain(">Volver a pendiente</button>");
});

it("only calls it undo when the last response actually replaced pending", async () => {
  const confirmed = {
    ...assignment(1, beto, "Beto Ficticio", "confirmed"),
    history: [
      {
        event: "responded",
        at: "2026-10-25T13:00:00Z",
        status: "confirmed",
        previousStatus: "pending",
      },
    ],
  };
  setup([confirmed, assignment(2, beto, "Beto Ficticio", "pending", "Cierre")]);
  expect(await render({ ver: "todos" })).toContain(">Deshacer</button>");
  const afterDecline = {
    ...confirmed,
    history: [
      {
        event: "responded",
        at: "2026-10-25T13:00:00Z",
        status: "confirmed",
        previousStatus: "unavailable",
      },
    ],
  };
  setup([
    afterDecline,
    assignment(2, beto, "Beto Ficticio", "pending", "Cierre"),
  ]);
  const html = await render({ ver: "todos" });
  expect(html).not.toContain(">Deshacer</button>");
  expect(html).toContain(">Volver a pendiente</button>");
});

it("keeps the just-saved confirmed person in pending view with feedback at the card", async () => {
  setup([
    assignment(1, ana, "Ana Ficticia", "confirmed"),
    assignment(2, beto, "Beto Ficticio", "pending"),
  ]);
  const html = await render({ ok: "1", guardada: ana });
  expect(html).toContain('id="respuesta-' + ana + '"');
  expect(html).toContain("Asignaciones de Ana Ficticia");
  expect(html).toContain("Respuesta guardada en esta tarjeta.");
  expect(html.indexOf("Respuesta guardada en esta tarjeta.")).toBeGreaterThan(
    html.indexOf("Asignaciones de Ana Ficticia"),
  );
});

it("offers exact undo for one response whose prior state was pending", async () => {
  const item = {
    ...assignment(1, ana, "Ana Ficticia", "confirmed"),
    history: [
      {
        event: "responded",
        at: "2026-10-25T13:00:00Z",
        status: "confirmed",
        previousStatus: "pending",
      },
    ],
  };
  setup([item]);
  const html = await render({ ver: "todos", ok: "1", guardada: ana });
  expect(html).toContain(">Deshacer</button>");
  expect(html).toContain('name="expected"');
});

it("does not leave middle-dot separators orphaned at the start of wrapped lines", async () => {
  setup([
    assignment(1, beto, "Beto Ficticio", "pending"),
    assignment(2, beto, "Beto Ficticio", "unavailable", "Cierre"),
  ]);
  const html = await render();
  expect(html).toContain("Director musical, 2 actividades");
  expect(html).toContain("1 no puede");
  expect(html).not.toContain(" · 1 no puede");
  expect(html).not.toContain(" · 2 actividades");
});

it("distinguishes confirmation states with both color and a decorative symbol", async () => {
  setup([
    assignment(1, ana, "Ana Ficticia", "confirmed"),
    assignment(2, beto, "Beto Ficticio", "pending"),
    assignment(
      3,
      "20000000-0000-4000-8000-000000000003",
      "Ceci Ficticia",
      "unavailable",
    ),
  ]);
  const html = await render({ ver: "todos" });
  expect(html).toContain(
    'data-tone="success"><span aria-hidden="true">✓</span>',
  );
  expect(html).toContain(
    'data-tone="pending"><span aria-hidden="true">◷</span>',
  );
  expect(html).toContain('data-tone="alert"><span aria-hidden="true">!</span>');
});

function noMeetings(personId: string | null, readError = false) {
  m.rpc.mockImplementation((name: string) =>
    Promise.resolve(
      name === "confirmation_meetings"
        ? { data: [], error: null }
        : { data: null, error: { message: "Forbidden" } },
    ),
  );
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: {
      rpc: m.rpc,
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: () =>
              Promise.resolve(
                readError
                  ? { data: null, error: { message: "db" } }
                  : { data: { person_id: personId }, error: null },
              ),
          }),
        }),
      }),
    },
  });
}
// Answering for yourself lives in «Respuestas»: without other people to answer
// for, this route sends the visit (and its notice) to the Confirmar tab.
const redirectTarget = async (query: Record<string, string> = {}) => {
  try {
    await Confirmations({ searchParams: Promise.resolve(query) });
  } catch (error) {
    return String((error as { digest?: string }).digest ?? error);
  }
  return null;
};
it("sends an account without a linked person to the Confirmar tab", async () => {
  noMeetings(null);
  expect(await redirectTarget()).toContain("/respuestas?tab=confirmar");
});
it("sends a person who only answers for themself to Respuestas, keeping meeting and notice", async () => {
  setup([
    assignment(
      1,
      "30000000-0000-4000-8000-000000000009",
      "Yo Ficticio",
      "pending",
    ),
  ]);
  const target = await redirectTarget({
    meeting: meetingId,
    ok: "1",
    error: "motivo",
  });
  expect(target).toContain(
    `/respuestas?tab=confirmar&meeting=${meetingId}&ok=1&error=motivo`,
  );
});
it("keeps the management view for someone who can answer for others", async () => {
  setup([assignment(1, ana, "Ana Ficticia", "pending")]);
  expect(await redirectTarget()).toBeNull();
});

it("«Aún no lo sé» se ve distinto («Aún no sabe») pero sigue contando como pendiente", async () => {
  setup([
    assignment(1, ana, "Ana Ficticia", "confirmed"),
    assignment(2, beto, "Beto Ficticio", "unsure"),
    assignment(
      3,
      "20000000-0000-4000-8000-000000000003",
      "Cora Ficticia",
      "pending",
    ),
  ]);
  const html = await render();
  expect(html).toContain("2 pendientes (1 aún no sabe)");
  expect(html).toContain(" Aún no sabe</span>");
  expect(html).toContain("Asignaciones de Beto Ficticio");
  // Quien gestiona no responde «Aún no lo sé» por otra persona; sí puede confirmar o marcar «No puedo».
  expect(html).not.toContain('value="unsure"');
  expect(html).toContain("Confirmar");
  expect(html).toContain("No puedo");
});

it("la nota la ve quien gestiona y solo quien puede asignar la edita", async () => {
  setup([
    {
      ...assignment(1, beto, "Beto Ficticio", "pending"),
      note: "Llegá a las 9:30",
      canEditNote: true,
    } as ReturnType<typeof assignment>,
    {
      ...assignment(2, ana, "Ana Ficticia", "pending", "Cierre"),
      note: "Traé el trípode",
      canEditNote: false,
    } as ReturnType<typeof assignment>,
  ]);
  const html = await render();
  expect(html).toContain("Nota para la persona: Llegá a las 9:30");
  expect(html).toContain("Nota para la persona: Traé el trípode");
  // Un solo editor: el de la fila donde se puede escribir.
  expect(html.match(/name="note"/g)).toHaveLength(1);
  expect(html).toContain("Cambiar la nota");
  expect(html).toContain('maxLength="300"');
});

it("el aviso de la nota guardada", async () => {
  setup([assignment(1, beto, "Beto Ficticio", "pending")]);
  expect(await render({ ok: "nota" })).toContain("Nota guardada.");
  expect(await render({ error: "nota" })).toContain(
    "La nota puede tener hasta 300 caracteres.",
  );
});
