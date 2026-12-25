import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  board: vi.fn(),
  ready: vi.fn(),
  missingTasks: vi.fn(async () => ({ missing: 0 })),
  coordination: vi.fn(),
}));
vi.mock("@/lib/staffing/board", () => ({ loadPositionsBoard: m.board }));
vi.mock("@/lib/staffing/coordination", () => ({
  loadCoordination: m.coordination,
}));
// «Usar una formación» has its own tests; this team has none.
vi.mock("@/lib/formations", async (original) => ({
  ...(await original<typeof import("@/lib/formations")>()),
  loadTeamFormations: async () => null,
}));
vi.mock("@/lib/team-ready", () => ({
  loadTeamReady: m.ready,
  loadMissingTasks: m.missingTasks,
}));
vi.mock("@/app/(interno)/mi-area/equipo/actions", () => ({
  markTeamReady: vi.fn(),
}));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({
      children,
      disabled,
    }: {
      children: import("react").ReactNode;
      disabled?: boolean;
    }) => React.createElement("button", { disabled }, children),
  };
});
// The sheet only mounts on tap: draw what it would hold.
vi.mock("@/components/editor/position-actions", async () => {
  const React = await import("react");
  return {
    PositionActions: (p: {
      assignLabel: string;
      assignSubtitle?: string;
      assign?: import("react").ReactNode;
    }) =>
      React.createElement(
        "div",
        null,
        React.createElement("button", null, p.assignLabel),
        p.assignSubtitle,
        p.assign,
      ),
  };
});
vi.mock("@/components/meeting/positions-assign", async () => {
  const React = await import("react");
  return {
    PositionAssign: (p: {
      position: { id: string };
      back?: string;
      backTeam?: string;
    }) =>
      React.createElement("form", {
        "data-position": p.position.id,
        "data-back": p.back,
        "data-team": p.backTeam,
      }),
  };
});
import { PositionsMissing } from "@/components/meeting/positions-missing";
import { teamBoard } from "@/lib/staffing/team-positions";

const uid = (n: number) =>
  `30000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const meeting = uid(1);
const team = uid(2);
type Status = "pending" | "confirmed" | "unavailable" | "unsure";
type Priority = "critical" | "required" | "optional";
const post = (
  n: number,
  role: string,
  priority: Priority,
  status: Status | null,
  name = `Persona ${n}`,
) => ({
  id: uid(100 + n),
  role,
  priority,
  index: 1,
  assignment: status
    ? {
        id: uid(200 + n),
        personId: uid(300 + n),
        personName: name,
        status,
        respondedAt: null,
      }
    : null,
  history: [],
});
const view = (positions: ReturnType<typeof post>[], closed = false) => ({
  meetingId: meeting,
  title: "Domingo",
  version: 1,
  closed,
  teams: [
    {
      id: team,
      name: "Sonido",
      configure: false,
      roles: [],
      people: [],
      positions,
    },
    {
      id: uid(3),
      name: "Luces",
      configure: false,
      roles: [],
      people: [],
      positions: [post(9, "Luces", "critical", "confirmed")],
    },
  ],
});
const mixed = [
  post(1, "Consola", "critical", "confirmed", "Ana Ficticia"),
  post(2, "Monitores", "required", "pending", "Beto Ficticio"),
  post(3, "Escenario", "required", "unsure", "Carla Ficticia"),
  post(4, "Cámara", "required", null),
  post(5, "Asistente", "optional", null),
  post(6, "Micrófonos", "required", "unavailable", "Dani Ficticio"),
];
const done = [
  post(1, "Consola", "critical", "confirmed", "Ana Ficticia"),
  post(2, "Monitores", "required", "confirmed", "Beto Ficticio"),
];

describe("teamBoard", () => {
  it("separates what to solve, who has not answered and who confirmed", () => {
    const card = teamBoard(view(mixed), team)!;
    expect(card.unresolved.map((p) => p.role)).toEqual([
      "Cámara",
      "Asistente",
      "Micrófonos",
    ]);
    expect(card.waiting.map((p) => p.role)).toEqual(["Monitores", "Escenario"]);
    expect(card.confirmed.map((p) => p.role)).toEqual(["Consola"]);
  });
  it("uses the coverage count and colour: pending and optional do not count", () => {
    const { coverage } = teamBoard(view(mixed), team)!;
    expect([coverage.confirmed, coverage.total, coverage.color]).toEqual([
      1,
      5,
      "red",
    ]);
  });
  it("is null when the team has no posts or is not there", () => {
    expect(teamBoard(view([]), team)).toBeNull();
    expect(teamBoard(view(mixed), uid(99))).toBeNull();
  });
});

const loaded = (
  v: ReturnType<typeof view>,
  blockPeople: Record<string, unknown>[] = [],
) => ({
  view: v,
  blockPeople,
  day: "2099-11-01",
  startTime: "10:00",
  overlaps: [],
});
const draw = async (
  props: Partial<Parameters<typeof PositionsMissing>[0]> = {},
) => {
  m.coordination.mockResolvedValue(new Map());
  return renderToStaticMarkup(
    await PositionsMissing({
      access: {} as never,
      meeting: {
        id: meeting,
        title: "Culto dominical",
        date: "2099-11-01",
        status: "published",
      },
      teamId: team,
      responsible: true,
      picker: null,
      ...props,
    }),
  );
};

describe("PositionsMissing", () => {
  it("draws the three lists, with neutral progress and the real problems in red", async () => {
    m.board.mockResolvedValue(loaded(view(mixed)));
    const html = await draw();
    expect(html).toContain("Culto dominical");
    expect(html).toContain("Dom 01/11/2099 · 10:00</p>");
    expect(html).toContain("<strong>1 de 5 confirmó</strong>");
    expect(html).toContain("Faltan 2 respuestas");
    expect(html).toMatch(
      /role="progressbar"[^>]*aria-valuemax="5"[^>]*aria-valuenow="1"/,
    );
    expect(html).toMatch(
      /class="st st-wrap" data-tone="bad"[^>]*>3 puestos por resolver</,
    );
    expect(html).toMatch(
      /Por resolver[\s\S]*Falta responder[\s\S]*· 2[\s\S]*Confirmados/,
    );
    // Whoever has not answered can be replaced here too.
    const waiting = html.split("Falta responder")[1].split("Confirmados")[0];
    expect(waiting.match(/>Reemplazar</g)).toHaveLength(2);
    expect(html).toContain("Dani Ficticio no puede");
    expect(html).toContain("Sin asignar");
    expect(html).not.toContain("Persona 9");
    expect(html).not.toContain("Marcar equipo listo");
  });
  it("names the waiting state once: only «Aún no lo sé» adds a pill", async () => {
    m.board.mockResolvedValue(loaded(view(mixed)));
    const html = await draw();
    expect(html.match(/Dijo «Aún no lo sé»/g)).toHaveLength(1);
    expect(html).not.toMatch(
      /Pendiente|Aún no sabe|sin respuesta|espera respuesta|Esperando respuesta/,
    );
  });
  it("answers that are only missing are not drawn as a problem", async () => {
    m.board.mockResolvedValue(
      loaded(view([post(2, "Guitarra", "required", "pending", "Beto")])),
    );
    const html = await draw();
    expect(html).toContain("<strong>0 de 1 confirmó</strong>");
    expect(html).toContain("Falta 1 respuesta");
    expect(html).not.toContain('data-coverage="red"');
    expect(html).not.toContain('class="st"');
  });
  it("an uncovered optional post alone is not a red problem", async () => {
    m.board.mockResolvedValue(
      loaded(view([...done, post(5, "Asistente", "optional", null)])),
    );
    const html = await draw();
    expect(html).toContain("1 puesto por resolver");
    expect(html).not.toContain('data-coverage="red"');
  });
  it("«Cambiar» is an outline button that opens the same picker", async () => {
    m.board.mockResolvedValue(loaded(view(mixed)));
    const html = await draw({ picker: "PICKER" });
    expect(html).toMatch(
      /<details class="team-change"><summary class="button button-outline">Cambiar<\/summary>PICKER<\/details>/,
    );
  });
  it("assigns on this screen: each open post carries the form that returns here", async () => {
    m.board.mockResolvedValue(loaded(view(mixed)));
    const html = await draw();
    expect(html).toContain(
      `data-position="${uid(104)}" data-back="equipo" data-team="${team}"`,
    );
    expect(html).toContain(">Asignar<");
    expect(html).toContain(">Reemplazar<");
    expect(html).not.toContain("/personas#puesto-");
  });
  it("with a closed meeting offers no assignment", async () => {
    m.board.mockResolvedValue(loaded(view(mixed, true)));
    const html = await draw();
    expect(html).not.toContain("<button");
  });
  it("all covered: only «Marcar equipo listo» is left", async () => {
    m.board.mockResolvedValue(loaded(view(done)));
    m.ready.mockResolvedValue([{ teamId: team, state: "building" }]);
    const html = await draw();
    expect(html).toContain("<strong>2 de 2 confirmaron</strong>");
    expect(html).not.toContain("respuesta");
    expect(html).not.toContain("Por resolver");
    expect(html).not.toContain("Falta responder");
    expect(html).toContain("Marcar equipo listo");
    expect(html).toContain('name="back" value="equipo"');
  });
  it("with a necesaria task undone, the button waits and says why", async () => {
    m.board.mockResolvedValue(loaded(view(done)));
    m.ready.mockResolvedValue([{ teamId: team, state: "building" }]);
    m.missingTasks.mockResolvedValueOnce({ missing: 1 });
    const html = await draw();
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Marcar equipo listo/);
    expect(html).toContain(
      "Para marcar el equipo listo falta 1 tarea necesaria.",
    );
  });
  it("already ready, or not the Responsable: no button", async () => {
    m.board.mockResolvedValue(loaded(view(done)));
    m.ready.mockResolvedValue([{ teamId: team, state: "ready" }]);
    expect(await draw()).toContain("Equipo listo");
    expect(await draw()).not.toContain("Marcar equipo listo");
    expect(await draw({ responsible: false })).not.toContain(
      "Marcar equipo listo",
    );
  });
  it("says how the person just assigned stays", async () => {
    m.board.mockResolvedValue(loaded(view(mixed)));
    const html = await draw({ assigned: uid(102) });
    expect(html).toContain("Beto Ficticio quedó en Monitores");
    expect(html).toContain("Falta que confirme.");
  });
  it("without permission shows the meeting and nothing about posts", async () => {
    m.board.mockResolvedValue(null);
    const html = await draw();
    expect(html).toContain("Culto dominical");
    expect(html).not.toMatch(/confirm|progressbar/);
  });
  it("a failed read is said, not hidden", async () => {
    m.board.mockRejectedValue(new Error("timeout"));
    expect(await draw()).toContain("No se pudieron cargar los puestos");
  });
  it("a team with no posts in the meeting says so", async () => {
    m.board.mockResolvedValue(loaded(view([])));
    expect(await draw()).toContain("Sin puestos en esta reunión");
  });
  // A person can be in charge of a part of the programme without a post: their
  // «no puedo» was only said in a notice.
  const leader = (n: number, status: Status, teamId = team) => ({
    id: uid(400 + n),
    personId: uid(500 + n),
    personName: `Elena Ficticia ${n}`,
    teamId,
    roleName: "Anuncios",
    status,
  });
  it("lists who cannot take a part of the programme, only of this team", async () => {
    m.board.mockResolvedValue(
      loaded(view(done), [
        leader(1, "unavailable"),
        leader(2, "confirmed"),
        leader(3, "unavailable", uid(3)),
      ]),
    );
    const html = await draw();
    expect(html).toContain("Por resolver");
    expect(html).toContain("Anuncios");
    expect(html).toContain("Elena Ficticia 1 no puede");
    expect(html).not.toContain("Elena Ficticia 2");
    expect(html).not.toContain("Elena Ficticia 3");
    expect(html).toContain("1 parte del programa por resolver");
    expect(html).toContain(
      `/cronograma/${meeting}/personas?actividad=${leader(1, "unavailable").id}#respuestas`,
    );
    // Not ready to be marked while somebody is missing.
    expect(html).not.toContain("Marcar equipo listo");
  });
  it("lists them too when the team has no posts", async () => {
    m.board.mockResolvedValue(loaded(view([]), [leader(1, "unavailable")]));
    expect(await draw()).toContain("Elena Ficticia 1 no puede");
  });
});
