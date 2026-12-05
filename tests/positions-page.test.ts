import { Fragment, createElement, isValidElement, type ReactNode } from "react";
import { PositionActions } from "@/components/editor/position-actions";
import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { coverageProgress, type MatrixRow } from "@/lib/staffing/coverage";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/components/meeting/meeting-nav", async () => {
  const React = await import("react");
  return {
    MeetingNav: (p: { moment: string; sub?: string }) =>
      React.createElement("nav", {
        "data-moment": p.moment,
        "data-sub": p.sub,
      }),
  };
});
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import { PositionsLeaders } from "@/components/meeting/positions-leaders";
import { PositionsOverlaps } from "@/components/meeting/positions-overlaps";
import { PositionsReplacements } from "@/components/meeting/positions-replacements";
import { PositionsTeam } from "@/components/meeting/positions-team";
import { loadPositionsBoard } from "@/lib/staffing/board";

const id = "10000000-0000-4000-8000-000000000001";
const uid = (n: number) =>
  `20000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const person = (n: number) => ({ id: uid(100 + n), name: `Persona ${n}` });
const position = (
  n: number,
  role: string,
  priority: "critical" | "required" | "optional",
  status: "pending" | "confirmed" | "unavailable" | "unsure" | null,
  note: string | null = null,
) => ({
  id: uid(n),
  role,
  priority,
  index: 1,
  assignment: status
    ? {
        id: uid(200 + n),
        personId: person(n).id,
        personName: person(n).name,
        status,
        respondedAt: null,
        note,
      }
    : null,
  history: [],
});
const view = (positions: ReturnType<typeof position>[], closed = false) => ({
  meetingId: id,
  title: "Encuentro DEMO",
  version: 3,
  closed,
  teams: [
    {
      id: uid(900),
      name: "Música",
      configure: true,
      roles: [{ id: uid(901), name: "Guitarra" }],
      people: [person(1), person(2)],
      positions,
    },
  ],
});
const chain = (data: unknown) => {
  const c: Record<string, unknown> = {};
  for (const k of ["select", "eq", "in", "lte", "gte", "order"]) c[k] = () => c;
  c.maybeSingle = () => Promise.resolve({ data, error: null });
  c.then = (ok: (v: unknown) => unknown) =>
    Promise.resolve({ data: [], error: null }).then(ok);
  return c;
};
const block = (n: number, status: "pending" | "confirmed" | "unavailable") => ({
  id: uid(500 + n),
  personId: person(n).id,
  personName: person(n).name,
  teamId: uid(900),
  roleName: "Responsable",
  status,
});
const mount = (
  positions: ReturnType<typeof position>[],
  closed = false,
  blocks: ReturnType<typeof block>[] = [],
  leads: unknown[] = [],
) => {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      rpc: (name: string) =>
        Promise.resolve({
          error: null,
          data:
            name === "get_meeting_staffing"
              ? view(positions, closed)
              : name === "get_block_staffing"
                ? blocks
                : name === "participation_leads"
                  ? leads
                  : [],
        }),
      from: () =>
        chain({
          date: "2026-11-01",
          draft_revision_id: null,
          published_revision_id: null,
        }),
    },
  });
};
// «Puestos» se cerró el 05/12/2026: sus piezas viven en «Personas». Se prueban
// las mismas piezas, sin el marco de la pantalla.
const render = async () => {
  const access = await m.access();
  const board = await loadPositionsBoard(access, id, "2026-11-01");
  if (!board) throw new Error("no board");
  return renderToStaticMarkup(
    createElement(
      Fragment,
      null,
      createElement(PositionsReplacements, { id, board }),
      createElement(PositionsOverlaps, { id, board }),
      createElement(PositionsLeaders, { id, board }),
      ...board.view.teams.map((team) =>
        createElement(PositionsTeam, {
          key: team.id,
          id,
          board,
          teamId: team.id,
        }),
      ),
    ),
  );
};
beforeEach(() => vi.resetAllMocks());

it("keeps green behind every critical post being confirmed", () => {
  const row = (
    priority: MatrixRow["priority"],
    status: MatrixRow["status"],
  ): MatrixRow => ({
    meetingId: id,
    teamId: id,
    teamName: "T",
    roleId: id,
    roleName: "R",
    priority,
    status,
  });
  const nine = Array.from({ length: 9 }, () => row("required", "confirmed"));
  expect(coverageProgress([...nine, row("critical", "pending")])).toMatchObject(
    {
      confirmed: 9,
      total: 10,
      color: "yellow",
      criticalMissing: true,
    },
  );
  expect(coverageProgress(nine)).toMatchObject({
    color: "green",
    percent: 100,
  });
  expect(coverageProgress([row("optional", "confirmed")])).toMatchObject({
    total: 0,
    color: "gray",
  });
});

it("renders one card per post with who holds it and Reemplazar in view", async () => {
  mount([
    position(1, "Guitarra", "critical", "confirmed"),
    position(2, "Bajo", "required", null),
  ]);
  const html = await render();
  expect(html.match(/class="position-card"/g)).toHaveLength(2);
  expect(html).toContain('aria-label="Guitarra #1"');
  expect(html).toContain("Persona 1");
  expect(html).toContain("Vacante");
  expect(html).toContain(">Reemplazar</button>");
  expect(html).toContain(">Asignar</button>");
});

it("offers no change actions on a closed meeting", async () => {
  mount([position(1, "Guitarra", "required", "confirmed")], true);
  const html = await render();
  expect(html).not.toContain(">Reemplazar</button>");
  expect(html).not.toContain("se guardan en el borrador");
  expect(html).not.toContain("Se compara el borrador");
});

it("keeps the draft guidance on an open meeting", async () => {
  mount([position(1, "Guitarra", "required", "confirmed")]);
  const html = await render();
  expect(html).toContain("Se compara el borrador");
  expect(html).toContain("se guardan en el borrador");
  expect(html).not.toContain("solo lectura");
});

it("separates priority shapes from assignment status and hides action forms until opened", async () => {
  mount([
    position(1, "Guitarra", "critical", "pending"),
    position(2, "Bajo", "optional", "unavailable"),
  ]);
  const html = await render();
  expect(html).toContain('data-priority="critical"');
  expect(html).toContain('data-priority="optional"');
  expect(html).toContain('data-state="pending"');
  expect(html).toContain('data-state="unavailable"');
  expect(html).not.toContain('name="unavailableReason"');
  expect(html).not.toContain('name="expected"');
  expect(html).not.toContain("<summary>Ajustar puesto</summary>");
});

it("keeps concurrency guards and acknowledgment in the server-provided assignment sheet", async () => {
  const post = position(1, "Guitarra", "required", "confirmed");
  mount([post]);
  const board = await loadPositionsBoard(await m.access(), id, "2026-11-01");
  if (!board) throw new Error("no board");
  const tree = createElement(
    Fragment,
    null,
    ...board.view.teams.map((team) =>
      createElement(PositionsTeam, {
        key: team.id,
        id,
        board,
        teamId: team.id,
      }),
    ),
  );
  let slot: ReactNode;
  // Function components of the page are expanded so the walk reaches the cards.
  function visit(node: ReactNode) {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!isValidElement<{ children?: ReactNode; assign?: ReactNode }>(node))
      return;
    if (node.type === PositionActions) {
      slot = node.props.assign;
      return;
    }
    if (typeof node.type === "function")
      visit((node.type as (props: unknown) => ReactNode)(node.props));
    visit(node.props.children);
  }
  visit(tree);
  expect(slot).toBeTruthy();
  const html = renderToStaticMarkup(slot);
  expect(html).toContain(`name="positionId" value="${post.id}"`);
  expect(html).toContain(`name="expected" value="${post.assignment!.id}"`);
  expect(html).toContain('name="version" value="3"');
  expect(html).toContain('name="status" value="confirmed"');
  expect(html).toContain('name="respondedAt" value=""');
  expect(html).toContain('name="ack"');
  expect(html).toContain('name="unavailableReason"');
  expect(html).toContain('maxLength="300"');
});

// Acta L1565: the form said «requeridos» although the selector also offers
// Crítico and Opcional. It says what it does and explains the three levels.
it("names the add-positions form «Agregar puestos» and explains crítico, requerido and opcional", async () => {
  mount([position(1, "Guitarra", "required", "confirmed")]);
  const html = await render();
  expect(html).toContain("<summary>Agregar puestos</summary>");
  expect(html).not.toContain("Agregar puestos requeridos");
  expect(html).toContain(
    "Crítico: cuenta para la cobertura y el verde exige que esté confirmado.",
  );
  expect(html).toContain("Requerido: cuenta para la cobertura.");
  expect(html).toContain("Opcional: suma, pero no cuenta para la cobertura.");
});

it("lists the activity leads to confirm under their own anchor", async () => {
  mount([], false, [block(1, "pending"), block(2, "pending")]);
  expect(await render()).toContain('id="responsables-actividades"');
});

const missingLead = {
  teamId: uid(900),
  teamName: "Música",
  chosen: false,
  canSet: true,
  personId: null,
  personName: null,
  candidates: [],
};
it("R-10: an open meeting still asks for the missing lead; a finished one does not", async () => {
  mount([], false, [], [missingLead]);
  expect(await render()).toContain("Falta elegir responsable");
  mount([], true, [], [missingLead]);
  expect(await render()).not.toContain("Falta elegir responsable");
});

it("a person on «Aún no lo sé» reads «Aún no sabe», shows the note and offers to write it", async () => {
  mount([position(1, "Guitarra", "critical", "unsure", "Llegá a las 9:30")]);
  const html = await render();
  expect(html).toContain("Aún no sabe");
  expect(html).toContain("Nota: Llegá a las 9:30");
  expect(html).toContain("Cambiar la nota");
  expect(html).toContain('name="back" value="puestos"');
  // Assigning also takes an optional note.
  expect(html).toContain("Nota para la persona (opcional)");
});
