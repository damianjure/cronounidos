import { renderToStaticMarkup } from "react-dom/server";
import { withCode } from "./helpers/db-error-variants";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { access, from, eq, rpc, row } = vi.hoisted(() => ({
  access: vi.fn(),
  from: vi.fn(),
  eq: vi.fn(),
  rpc: vi.fn(),
  row: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: access }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
}));

import { MeetingNav } from "@/components/meeting/meeting-nav";
import {
  hasPersonasScreen,
  loadMeetingNav,
  loadPersonasNav,
  type PersonasNav,
} from "@/lib/meeting-nav";

const id = "11111111-1111-4111-8111-111111111111";
const org = "22222222-2222-4222-8222-222222222222";
const otherOrg = "33333333-3333-4333-8333-333333333333";
const meeting = {
  org_id: org,
  title: "Reunión ficticia",
  date: "2026-11-22",
  status: "published",
  published_revision_id: id,
  start_local_time: "10:00:00",
};
const ok = (data: unknown) => ({ data, error: null });

beforeEach(() => {
  vi.resetAllMocks();
  const query = { select: () => query, eq, maybeSingle: row };
  eq.mockReturnValue(query);
  from.mockReturnValue(query);
  access.mockResolvedValue({
    state: "approved",
    orgId: org,
    client: { from, rpc },
  });
  row.mockResolvedValue(ok(meeting));
  rpc.mockImplementation((name: string) =>
    Promise.resolve(ok(name === "team_note_editor_teams" ? [] : true)),
  );
});

it("mantiene los datos autorizados y busca solo en la iglesia actual", async () => {
  expect(await loadMeetingNav(id)).toEqual({
    kind: "loaded",
    data: {
      title: meeting.title,
      date: meeting.date,
      // E4 option 2: the header shows the start time as HH:MM.
      time: "10:00",
      status: meeting.status,
      published: true,
      canPlan: true,
      canEdit: true,
      canPublish: true,
      canShare: true,
      canStaff: true,
      teams: [],
      liveRunning: false,
      liveStarted: false,
    },
  });
  expect(eq).toHaveBeenCalledWith("id", id);
  expect(eq).toHaveBeenCalledWith("org_id", org);
});

it.each([null, { ...meeting, org_id: otherOrg }])(
  "no distingue una reunión inexistente, ajena u oculta por RLS (%j)",
  async (data) => {
    row.mockResolvedValue(ok(data));
    expect(await loadMeetingNav(id)).toEqual({ kind: "not-found" });
    expect(rpc).not.toHaveBeenCalled();
  },
);

it.each([
  [{ data: false, error: null }, false],
  // A failed question keeps the previous behavior: no «no», the editor opens.
  [{ data: null, error: { code: "PGRST202" } }, undefined],
])("lee el permiso de publicar (%j)", async (answer, canPublish) => {
  rpc.mockImplementation((name: string) =>
    Promise.resolve(
      name === "can_publish_meetings"
        ? answer
        : ok(name === "team_note_editor_teams" ? [] : true),
    ),
  );
  const outcome = await loadMeetingNav(id);
  expect(outcome).toMatchObject({ kind: "loaded" });
  expect(outcome.kind === "loaded" && outcome.data.canPublish).toBe(canPublish);
});

it("no consulta la base para un id inválido", async () => {
  expect(await loadMeetingNav("no-es-un-uuid")).toEqual({ kind: "not-found" });
  expect(from).not.toHaveBeenCalled();
  expect(rpc).not.toHaveBeenCalled();
});

it("el encabezado conserva sus pestañas y deja el acceso a la página", async () => {
  const props = { id, moment: "cierre" } as const;
  const html = renderToStaticMarkup(await MeetingNav(props));
  expect(html).toContain('aria-label="Secciones de la reunión"');
  expect(html).toContain(`aria-current="page" href="/cronograma/${id}/cierre"`);
  row.mockResolvedValue(ok(null));
  expect(await MeetingNav(props)).toBeNull();
  row.mockRejectedValue(new Error("fetch failed"));
  const error = renderToStaticMarkup(await MeetingNav(props));
  expect(error).toContain("<h2>No se pudo cargar</h2>");
  expect(error).toContain("Reintentar");
  expect(error).not.toContain("No tenés acceso");
  expect(error).not.toContain('aria-label="Secciones de la reunión"');
});

describe("fallas de carga", () => {
  it("el error de la consulta no se confunde con la falta de una fila", async () => {
    row.mockResolvedValue({
      data: null,
      error: { code: "42501", message: "Forbidden" },
    });
    expect(await loadMeetingNav(id)).toEqual({ kind: "failure" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("una lectura rechazada no se confunde con falta de permiso", async () => {
    row.mockRejectedValue(new Error("fetch failed"));
    expect(await loadMeetingNav(id)).toEqual({ kind: "failure" });
  });

  it.each([
    "can_edit_meetings",
    "can_share_program",
    "can_staff_meeting",
    "team_note_editor_teams",
  ])(
    "un error en %s no se trata como permiso falso o lista vacía",
    async (failed) => {
      rpc.mockImplementation((name: string) =>
        Promise.resolve(
          name === failed
            ? { data: null, error: { message: "timeout" } }
            : ok(name === "team_note_editor_teams" ? [] : true),
        ),
      );
      expect(await loadMeetingNav(id)).toEqual({ kind: "failure" });
    },
  );

  it("una fila inválida o datos de permisos inválidos son fallas", async () => {
    row.mockResolvedValueOnce(ok({ ...meeting, title: null }));
    expect(await loadMeetingNav(id)).toEqual({ kind: "failure" });
    rpc.mockResolvedValue(ok(null));
    expect(await loadMeetingNav(id)).toEqual({ kind: "failure" });
  });
});

// Personas reads the meeting by its id (parallel programs are not in
// meeting_list) and keeps the access the old screens had.
const personasData = (outcome: unknown) =>
  (outcome as { data: PersonasNav }).data;

describe("loadPersonasNav", () => {
  const me = "44444444-4444-4444-8444-444444444444";
  const myPerson = "55555555-5555-4555-8555-555555555555";
  const third = "66666666-6666-4666-8666-666666666666";
  const draft = "77777777-7777-4777-8777-777777777777";
  const published = "88888888-8888-4888-8888-888888888888";
  const parallel = {
    org_id: org,
    title: "Programa paralelo",
    date: "2026-11-22",
    status: "draft",
    published_revision_id: null,
    draft_revision_id: draft,
  };
  const assignment = (personId: string, n: number) => ({
    id: `99999999-9999-4999-8999-99999999999${n}`,
    status: "pending",
    respondedAt: null,
    personId,
    personName: "Persona ficticia",
    teamName: "Música",
    roleName: "Voz",
    activity: "Alabanza",
    history: [],
  });
  const snapshot = (...people: string[]) => ({
    meetingId: id,
    title: "Reunión ficticia",
    date: "2026-11-22",
    assignments: people.map(assignment),
  });
  const tables: Record<string, unknown> = {};
  const rpcs: Record<string, unknown> = {};
  const read = (table: string) => {
    const query: Record<string, unknown> = {};
    for (const key of ["select", "eq", "in"]) query[key] = () => query;
    const failed = tables[table] instanceof Error;
    const fail = { data: null, error: { message: "timeout" } };
    query.maybeSingle = () =>
      Promise.resolve(failed ? fail : ok(tables[table] ?? null));
    query.then = (done: (v: unknown) => unknown) =>
      Promise.resolve(failed ? fail : ok(tables[table] ?? [])).then(done);
    return query;
  };
  const tableCalls: [string, string, unknown][] = [];

  beforeEach(() => {
    tableCalls.length = 0;
    for (const k of Object.keys(tables)) delete tables[k];
    for (const k of Object.keys(rpcs)) delete rpcs[k];
    Object.assign(tables, {
      meetings: parallel,
      meeting_revisions: [
        { id: draft, title: "Título del borrador", local_date: "2026-11-29" },
      ],
      profiles: { person_id: myPerson },
    });
    Object.assign(rpcs, {
      can_edit_meetings: false,
      can_share_program: false,
      can_staff_meeting: false,
      team_note_editor_teams: [],
      get_meeting_confirmations: snapshot(third),
    });
    access.mockResolvedValue({
      state: "approved",
      orgId: org,
      user: { id: me },
      client: {
        from: (table: string) => {
          const query = read(table);
          const eqSpy = (column: string, value: unknown) => {
            tableCalls.push([table, column, value]);
            return query;
          };
          query.eq = eqSpy;
          return query;
        },
        rpc: (name: string) => {
          const value = rpcs[name];
          return Promise.resolve(
            value instanceof Error
              ? { data: null, error: withCode(value.message) }
              : ok(value),
          );
        },
      },
    });
  });

  it("abre un programa paralelo por su id aunque meeting_list no lo devuelva, y usa el borrador para el día", async () => {
    const outcome = await loadPersonasNav(id);
    expect(outcome).toEqual({
      kind: "loaded",
      data: {
        title: "Título del borrador",
        date: "2026-11-29",
        // No start time in the fixture: the header shows only the day.
        time: "",
        status: "draft",
        published: false,
        canPlan: false,
        canEdit: false,
        canShare: false,
        canStaff: false,
        teams: [],
        liveRunning: false,
        liveStarted: false,
        canConfirm: true,
        revisionId: draft,
        day: "2026-11-29",
      },
    });
    expect(tableCalls).toContainEqual(["meetings", "id", id]);
    expect(tableCalls).toContainEqual(["meetings", "org_id", org]);
  });

  it("la fecha del encabezado sigue a la versión publicada y el día de disponibilidad al borrador", async () => {
    tables.meetings = {
      ...parallel,
      status: "published",
      published_revision_id: published,
    };
    tables.meeting_revisions = [
      { id: draft, title: "Borrador", local_date: "2026-12-06" },
      { id: published, title: "Publicada", local_date: "2026-11-29" },
    ];
    const outcome = await loadPersonasNav(id);
    expect(outcome).toMatchObject({
      kind: "loaded",
      data: {
        title: "Publicada",
        date: "2026-11-29",
        day: "2026-12-06",
        revisionId: draft,
      },
    });
  });

  it("los cambios sin publicar llegan solo a quien edita la reunión", async () => {
    tables.meetings = {
      ...parallel,
      status: "published",
      published_revision_id: published,
    };
    tables.meeting_revisions = [
      {
        id: draft,
        title: "Borrador",
        local_date: "2026-12-06",
        start_local_time: "10:30:00",
      },
      { id: published, title: "Publicada", local_date: "2026-11-29" },
    ];
    expect(personasData(await loadPersonasNav(id)).draft).toBeUndefined();
    rpcs.can_edit_meetings = true;
    expect(personasData(await loadPersonasNav(id)).draft).toEqual({
      id: draft,
      date: "2026-12-06",
      time: "10:30",
    });
    tables.meetings = { ...parallel, status: "draft" };
    expect(personasData(await loadPersonasNav(id)).draft).toBeUndefined();
  });

  it("confirmar a terceros no exige permiso de asignar", async () => {
    const outcome = await loadPersonasNav(id);
    expect(outcome).toMatchObject({
      kind: "loaded",
      data: { canStaff: false, canConfirm: true },
    });
    expect(hasPersonasScreen(personasData(outcome))).toBe(true);
  });

  it("solo con respuestas propias o sin acceso a ellas no hay gestión de confirmaciones", async () => {
    rpcs.get_meeting_confirmations = snapshot(myPerson);
    expect(await loadPersonasNav(id)).toMatchObject({
      kind: "loaded",
      data: { canConfirm: false },
    });
    rpcs.get_meeting_confirmations = Object.assign(new Error("Forbidden"), {
      code: "42501",
    });
    const outcome = await loadPersonasNav(id);
    expect(outcome).toMatchObject({
      kind: "loaded",
      data: { canConfirm: false },
    });
    expect(hasPersonasScreen(personasData(outcome))).toBe(false);
  });

  it("quien asigna sigue entrando sin respuestas de terceros", async () => {
    rpcs.can_staff_meeting = true;
    rpcs.get_meeting_confirmations = Object.assign(new Error("Forbidden"), {
      code: "42501",
    });
    const outcome = await loadPersonasNav(id);
    expect(hasPersonasScreen(personasData(outcome))).toBe(true);
  });

  it.each([null, { ...parallel, org_id: otherOrg }])(
    "una reunión inexistente, de otra iglesia u oculta por RLS es «no encontrada» (%j)",
    async (data) => {
      tables.meetings = data;
      rpcs.get_meeting_staffing = Object.assign(new Error("Forbidden"), {
        code: "42501",
      });
      const spy = vi.fn();
      const client = (await access()).client;
      access.mockResolvedValue({
        state: "approved",
        orgId: org,
        user: { id: me },
        client: {
          from: client.from,
          rpc: (...args: unknown[]) => {
            spy(...args);
            return (client.rpc as (...a: unknown[]) => unknown)(...args);
          },
        },
      });
      expect(await loadPersonasNav(id)).toEqual({ kind: "not-found" });
      // A hidden row asks the staffing guard and nothing else.
      expect(spy.mock.calls.map((call) => call[0])).toEqual(
        data === null ? ["get_meeting_staffing"] : [],
      );
    },
  );

  it("no consulta la base para un id inválido", async () => {
    expect(await loadPersonasNav("no-es-un-uuid")).toEqual({
      kind: "not-found",
    });
    expect(access).not.toHaveBeenCalled();
  });

  it.each([
    ["una falla al leer las respuestas", "get_meeting_confirmations"],
    ["una falla al leer un permiso", "can_staff_meeting"],
  ])("%s es «No se pudo cargar», no falta de permiso", async (_n, rpc) => {
    rpcs[rpc] = new Error("timeout");
    expect(await loadPersonasNav(id)).toEqual({ kind: "failure" });
  });

  it("una falla al leer el perfil propio es una falla, no «sin respuestas de terceros»", async () => {
    tables.profiles = new Error("timeout");
    const outcome = await loadPersonasNav(id);
    expect(outcome).toEqual({ kind: "failure" });
  });

  // A team grant to assign does not include reading the meeting: the staffing
  // RPC is what authorizes this person, as it did for the old «Puestos» screen.
  describe("without permission to read the meeting row", () => {
    const board = {
      meetingId: id,
      title: "Reunión ficticia",
      version: 1,
      closed: false,
      teams: [],
    };
    const answer = (staffing: unknown) => {
      delete tables.meetings;
      rpcs.get_meeting_staffing = staffing;
      rpcs.get_meeting_confirmations = Object.assign(new Error("Forbidden"), {
        code: "42501",
      });
    };

    it("opens with staffing only when the database authorizes it", async () => {
      answer(board);
      expect(await loadPersonasNav(id)).toEqual({
        kind: "loaded",
        data: {
          title: "Reunión ficticia",
          date: "",
          status: "draft",
          published: false,
          canPlan: false,
          canEdit: false,
          canShare: false,
          canStaff: true,
          teams: [],
          canConfirm: false,
          revisionId: null,
          day: null,
          staffingOnly: true,
        },
      });
    });

    it("stays not found when the database forbids the staffing", async () => {
      answer(Object.assign(new Error("Forbidden"), { code: "42501" }));
      expect(await loadPersonasNav(id)).toEqual({ kind: "not-found" });
    });

    it("reports a failure instead of hiding it as not found", async () => {
      answer(new Error("boom"));
      expect((await loadPersonasNav(id)).kind).toBe("failure");
    });
  });
});
