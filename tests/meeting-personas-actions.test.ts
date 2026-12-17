import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  referer: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/headers", () => ({
  headers: async () => ({ get: (name: string) => m.referer(name) }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
import {
  confirmParticipant,
  removeParticipant,
} from "../src/lib/participant-actions";
import {
  adjustPosition,
  liveReplacement,
  retryAvailabilityLink,
  setParticipationLead,
} from "../src/lib/staffing-actions";
import {
  addTeamLink,
  editTeamResponsible,
  saveTeamNotes,
} from "../src/app/(interno)/cronograma/[id]/equipos/[teamId]/actions";
import {
  answerLiveReplacement,
  respondAssignments,
  setAssignmentNote,
} from "../src/lib/confirmation-actions";

const meeting = "70000000-0000-4000-8000-000000000001";
const team = "70000000-0000-4000-8000-000000000002";
const person = "70000000-0000-4000-8000-000000000003";
const block = "70000000-0000-4000-8000-000000000004";
const other = "70000000-0000-4000-8000-000000000005";
const row = "70000000-0000-4000-8000-000000000006";
const personas = `/cronograma/${meeting}/personas`;
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const lands = (run: () => Promise<unknown>) =>
  run().then(
    () => "NO REDIRECT",
    (e: Error) => e.message.replace("REDIRECT ", ""),
  );

beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockResolvedValue({ data: null, error: null });
  m.referer.mockReturnValue(null);
});

describe("Puestos: vuelve a Personas solo cuando el formulario lo pide", () => {
  const lead = { meetingId: meeting, teamId: team, personId: person };
  it("éxito y error vuelven a Personas con back=personas", async () => {
    expect(
      await lands(() =>
        setParticipationLead(form({ ...lead, back: "personas" })),
      ),
    ).toBe(`${personas}?ok=1`);
    m.rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
    expect(
      await lands(() =>
        setParticipationLead(form({ ...lead, back: "personas" })),
      ),
    ).toBe(`${personas}?error=guardar`);
  });
  it("datos inválidos no llaman a la base y vuelven a Personas", async () => {
    expect(
      await lands(() =>
        adjustPosition(
          form({ meetingId: meeting, back: "personas", positionId: "x" }),
        ),
      ),
    ).toBe(`${personas}?error=confirmar`);
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("sin back vuelve a Personas (Puestos se retiró)", async () => {
    expect(await lands(() => setParticipationLead(form(lead)))).toBe(
      `/cronograma/${meeting}/personas?ok=1`,
    );
  });
  it("con back=equipo vuelve a «Equipo», con el equipo y la reunión", async () => {
    expect(
      await lands(() =>
        setParticipationLead(form({ ...lead, back: "equipo", backTeam: team })),
      ),
    ).toBe(`/mi-area?area=${team}&meeting=${meeting}&ok=1`);
  });
  it("un valor de back desconocido no cambia el destino", async () => {
    expect(
      await lands(() =>
        setParticipationLead(form({ ...lead, back: "https://evil.test" })),
      ),
    ).toBe(`/cronograma/${meeting}/personas?ok=1`);
  });
  it("un id de reunión inválido no llega a ninguna pantalla de la reunión", async () => {
    expect(
      await lands(() =>
        liveReplacement(form({ meetingId: "x", back: "personas" })),
      ),
    ).toBe("/cronograma");
  });
  it("reemplazo en vivo y «Reintentar carga» vuelven a Personas", async () => {
    expect(
      await lands(() =>
        liveReplacement(
          form({
            meetingId: meeting,
            operation: "return",
            target: row,
            back: "personas",
          }),
        ),
      ),
    ).toBe(`${personas}?ok=1`);
    m.rpc.mockResolvedValue({ data: [{ pending: 0 }], error: null });
    expect(
      await lands(() =>
        retryAvailabilityLink(form({ meetingId: meeting, back: "personas" })),
      ),
    ).toBe(`${personas}?disp=ok`);
  });
  it("revalida Personas", async () => {
    await lands(() => setParticipationLead(form(lead)));
    const paths = m.revalidate.mock.calls.map((c) => c[0]);
    expect(paths).toContain(personas);
    expect(paths).toContain(`/cronograma/${meeting}/personas`);
  });
});

describe("Participantes", () => {
  const answer = {
    meetingId: meeting,
    participantId: row,
    expectedVersion: "1",
    status: "confirmed",
  };
  it("vuelve a Personas con éxito y con cada código de error", async () => {
    expect(
      await lands(() =>
        confirmParticipant(form({ ...answer, back: "personas" })),
      ),
    ).toBe(`${personas}?ok=1`);
    m.rpc.mockResolvedValue({
      data: null,
      error: { code: "CU318", message: "Participant version conflict" },
    });
    expect(
      await lands(() =>
        removeParticipant(form({ ...answer, back: "personas" })),
      ),
    ).toBe(`${personas}?error=conflicto`);
    expect(
      await lands(() =>
        confirmParticipant(form({ meetingId: meeting, back: "personas" })),
      ),
    ).toBe(`${personas}?error=datos`);
  });
  it("sin back también vuelve a Personas", async () => {
    expect(await lands(() => confirmParticipant(form(answer)))).toBe(
      `/cronograma/${meeting}/personas?ok=1`,
    );
  });
});

describe("Contenido de equipo", () => {
  const notes = {
    meetingId: meeting,
    teamId: team,
    blockId: block,
    version: "2",
    notes: "x",
    moment: "2",
  };
  it("el formulario de Personas vuelve a Personas", async () => {
    expect(
      await lands(() => saveTeamNotes(form({ ...notes, back: "personas" }))),
    ).toBe(`${personas}?ok=1`);
    expect(
      await lands(() =>
        addTeamLink(
          form({
            ...notes,
            back: "personas",
            title: "Guía",
            url: "https://example.org/guia",
          }),
        ),
      ),
    ).toBe(`${personas}?ok=enlace`);
    m.rpc.mockResolvedValue({
      data: null,
      error: { code: "CU001", message: "Version conflict" },
    });
    expect(
      await lands(() => saveTeamNotes(form({ ...notes, back: "personas" }))),
    ).toBe(`${personas}?error=conflicto`);
  });
  it("los componentes compartidos del editor se reconocen por la página de origen", async () => {
    const responsible = {
      meetingId: meeting,
      teamId: team,
      blockId: block,
      version: "2",
      action: "remove",
      assignmentId: other,
      moment: "2",
    };
    m.referer.mockReturnValue(`https://crono.test${personas}?estado=pending`);
    expect(await lands(() => editTeamResponsible(form(responsible)))).toBe(
      `${personas}?ok=responsables`,
    );
    // Otra página de la misma reunión, o ninguna: la página del equipo.
    m.referer.mockReturnValue(`https://crono.test/cronograma/${meeting}/ver`);
    expect(await lands(() => editTeamResponsible(form(responsible)))).toBe(
      `/cronograma/${meeting}/equipos/${team}?ok=responsables&momento=2`,
    );
    m.referer.mockReturnValue(null);
    expect(await lands(() => saveTeamNotes(form(notes)))).toBe(
      `/cronograma/${meeting}/equipos/${team}?ok=1&momento=2`,
    );
  });
  it("el referer de otra reunión no redirige a Personas", async () => {
    m.referer.mockReturnValue(
      `https://crono.test/cronograma/${other}/personas`,
    );
    expect(await lands(() => saveTeamNotes(form(notes)))).toBe(
      `/cronograma/${meeting}/equipos/${team}?ok=1&momento=2`,
    );
  });
});

describe("Respuestas de personas", () => {
  const answer = {
    meetingId: meeting,
    personId: person,
    status: "confirmed",
    expected: JSON.stringify([
      { id: row, status: "pending", respondedAt: null },
    ]),
    volver: "personas",
  };
  it("responder vuelve a la tarjeta de la persona en Personas", async () => {
    expect(await lands(() => respondAssignments(form(answer)))).toBe(
      `${personas}?ver=pendientes&ok=1&guardada=${person}#respuesta-${person}`,
    );
    expect(
      await lands(() => respondAssignments(form({ ...answer, ver: "todos" }))),
    ).toBe(`${personas}?ver=todos&ok=1&guardada=${person}#respuesta-${person}`);
  });
  it("conflicto, datos y motivo vuelven a Personas", async () => {
    m.rpc.mockResolvedValue({
      data: null,
      error: { code: "CU103", message: "Confirmation conflict" },
    });
    expect(await lands(() => respondAssignments(form(answer)))).toBe(
      `${personas}?ver=pendientes&error=conflicto`,
    );
    expect(
      await lands(() =>
        respondAssignments(form({ ...answer, status: "nada" })),
      ),
    ).toBe(`${personas}?error=datos`);
    expect(
      await lands(() =>
        respondAssignments(
          form({ ...answer, status: "unavailable", reason: "x".repeat(301) }),
        ),
      ),
    ).toBe(`${personas}?error=motivo`);
  });
  it("sin volver va a Respuestas", async () => {
    const legacy = Object.fromEntries(
      Object.entries(answer).filter(([key]) => key !== "volver"),
    );
    expect(await lands(() => respondAssignments(form(legacy)))).toBe(
      `/respuestas?tab=confirmar&meeting=${meeting}&ok=1`,
    );
  });
  it("el reemplazo propuesto responde y vuelve a Personas", async () => {
    expect(
      await lands(() =>
        answerLiveReplacement(
          form({
            request: row,
            accept: "yes",
            meetingId: meeting,
            volver: "personas",
          }),
        ),
      ),
    ).toBe(`${personas}?ok=1`);
    m.rpc.mockResolvedValue({ data: null, error: { message: "x" } });
    expect(
      await lands(() =>
        answerLiveReplacement(
          form({
            request: row,
            accept: "no",
            meetingId: meeting,
            volver: "personas",
          }),
        ),
      ),
    ).toBe(`${personas}?error=conflicto`);
    // Sin una reunión válida no hay a dónde volver en Personas.
    expect(
      await lands(() =>
        answerLiveReplacement(
          form({
            request: row,
            accept: "yes",
            meetingId: "x",
            volver: "personas",
          }),
        ),
      ),
    ).toBe("/respuestas?tab=confirmar&error=conflicto");
  });
  it("la nota de quien asigna vuelve a Personas, también desde el editor del equipo", async () => {
    const note = { meetingId: meeting, assignmentId: row, note: "Llegá 9:30" };
    expect(
      await lands(() => setAssignmentNote(form({ ...note, back: "personas" }))),
    ).toBe(`${personas}?ok=nota-asignacion`);
    m.referer.mockReturnValue(`https://crono.test${personas}`);
    expect(
      await lands(() =>
        setAssignmentNote(form({ ...note, back: "equipo", teamId: team })),
      ),
    ).toBe(`${personas}?ok=nota-asignacion`);
    m.referer.mockReturnValue(null);
    expect(
      await lands(() =>
        setAssignmentNote(form({ ...note, back: "equipo", teamId: team })),
      ),
    ).toBe(`/cronograma/${meeting}/equipos/${team}?ok=nota-asignacion`);
    expect(await lands(() => setAssignmentNote(form(note)))).toBe(
      `/respuestas?tab=confirmar&meeting=${meeting}&ok=nota`,
    );
  });
});
