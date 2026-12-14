import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: vi.fn() }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
}));

import { PersonasConfirmations } from "@/components/meeting/personas-confirmations";
import { PositionsOverlaps } from "@/components/meeting/positions-overlaps";
import { PositionsTeam } from "@/components/meeting/positions-team";
import type { PositionsBoard } from "@/lib/staffing/board";
import type { Overlap } from "@/lib/staffing/model";
import { replaceLinks } from "@/lib/staffing/replace-links";

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const meeting = uuid(9);
const ana = uuid(1);
type Setup = {
  closed?: boolean;
  assigned?: boolean;
  status?: string;
  lead?: object;
  overlaps?: Overlap[];
  blockPeople?: object[];
};
function board({
  closed = false,
  assigned = true,
  status = "confirmed",
  lead,
  overlaps = [],
  blockPeople = [],
}: Setup = {}) {
  const assignment = {
    id: uuid(30),
    personId: ana,
    personName: "Ana Ficticia",
    status,
    respondedAt: null,
    note: null,
  };
  return {
    view: {
      meetingId: meeting,
      title: "Culto",
      version: 1,
      closed,
      teams: [
        {
          id: uuid(8),
          name: "Técnica",
          configure: false,
          roles: [],
          people: [],
          positions: [
            {
              id: uuid(20),
              role: "Sonido",
              priority: "critical",
              index: 1,
              history: [],
              assignment: assigned ? assignment : null,
            },
          ],
        },
      ],
    },
    leadByTeam: new Map(lead ? [[uuid(8), lead]] : []),
    overlaps,
    blockPeople,
    assignGroups: () => [],
    nobodyAsked: () => false,
    unchecked: () => false,
  } as unknown as PositionsBoard;
}
const team = (b: PositionsBoard) =>
  renderToStaticMarkup(
    h(PositionsTeam, {
      id: meeting,
      board: b,
      teamId: uuid(8),
      back: "personas",
    }),
  );
const overlap: Overlap = {
  fingerprint: "a".repeat(32),
  personId: ana,
  personName: "Ana Ficticia",
  startsAt: "2027-01-10T13:00:00Z",
  endsAt: "2027-01-10T14:00:00Z",
  description: "Puesto de reunión / Puesto de reunión",
  canExcept: true,
  justification: null,
  otherMeeting: { title: "Ensayo general", startsAt: "2027-01-10T12:30:00Z" },
};
const crossed = (setup: Setup = {}, row: Overlap = overlap) =>
  renderToStaticMarkup(
    h(PositionsOverlaps, {
      id: meeting,
      board: board({ overlaps: [row], ...setup }),
      programHref: `/cronograma/${meeting}/ver`,
    }),
  );
const base = `/cronograma/${meeting}`;
const postLink = `href="${base}/personas?asignar=${uuid(30)}#puesto-${uuid(20)}"`;

it("F07: un puesto vacío dice su estado una sola vez, con la prioridad aparte", () => {
  for (const closed of [false, true]) {
    const html = team(board({ closed, assigned: false }));
    expect(html).not.toContain("Sin asignar");
    expect(html.match(/Vacante/g)).toHaveLength(1);
    expect(html).toContain('data-priority="critical"');
  }
});

it("V05: cerrada y sin responsable elegido no queda el grupo vacío", () => {
  const lead = { chosen: false, canSet: true, candidates: [] };
  expect(team(board({ closed: true, lead }))).not.toContain('role="group"');
  expect(team(board({ lead }))).toContain('role="group"');
  const chosen = { chosen: true, personName: "Ana" };
  expect(team(board({ closed: true, lead: chosen }))).toContain('role="group"');
});

it("F08: cada cruce lleva al puesto de esta reunión y nombra la otra", () => {
  const html = crossed();
  expect(html).toContain(postLink);
  expect(html).toContain("Reemplazar en Sonido #1");
  expect(html).toContain("Otra reunión: Ensayo general");
});

it("F08: reunión cerrada, el enlace solo muestra el puesto", () => {
  const html = crossed({ closed: true });
  expect(html).toContain("Ver Sonido #1");
  expect(html).not.toContain("Reemplazar en");
});

it("F08: si el rol no puede ver la otra reunión, no la nombra", () => {
  const hidden = { title: null, startsAt: null };
  expect(crossed({}, { ...overlap, otherMeeting: hidden })).toContain(
    "Otra reunión que no podés ver.",
  );
});

it("F08: un cruce de actividad lleva a los responsables; sin dato, al cronograma", () => {
  const block = {
    id: uuid(40),
    personId: ana,
    roleName: "Lectura",
    status: "confirmed",
  };
  const row = {
    ...overlap,
    description: "Actividad principal / Actividad principal",
  };
  const html = crossed({ blockPeople: [block] }, row);
  expect(html).toContain(
    `href="${base}/personas?actividad=${uuid(40)}#actividad-${uuid(40)}"`,
  );
  expect(html).not.toContain(postLink);
  expect(crossed({ assigned: false })).toContain(`href="${base}/ver"`);
});

const respond = (b: PositionsBoard | null) =>
  renderToStaticMarkup(
    h(PersonasConfirmations, {
      id: meeting,
      snapshot: {
        meetingId: meeting,
        title: "Culto",
        date: "2027-01-10",
        assignments: [
          {
            id: uuid(30),
            personId: ana,
            personName: "Ana Ficticia",
            teamName: "Técnica",
            roleName: "Sonido",
            activity: "Puesto de reunión",
            status: "unavailable",
            respondedAt: null,
            history: [],
          },
        ],
      } as never,
      proposals: [],
      showAll: true,
      hrefs: { pending: "#", all: "#" },
      replace: replaceLinks(meeting, b),
    }),
  );

it("F10: de una respuesta «No puedo» se va directo al reemplazo", () => {
  const html = respond(board({ status: "unavailable" }));
  expect(html).toContain(postLink);
  expect(html).toContain("Buscar reemplazo");
});

it("F10: sin permiso sobre los puestos o con la reunión cerrada no se ofrece", () => {
  expect(respond(null)).not.toContain("Buscar reemplazo");
  const closed = board({ status: "unavailable", closed: true });
  expect(respond(closed)).not.toContain("Buscar reemplazo");
});
