import { MissingCard } from "@/components/meeting/missing-rows";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/app/(interno)/mi-area/equipo/actions", () => ({
  markTeamReady: vi.fn(),
}));
vi.mock("@/lib/confirmation-actions", () => ({ respondAssignments: vi.fn() }));
vi.mock("@/components/submit-button", () => ({ SubmitButton: () => null }));
vi.mock("@/components/confirmations/answer-button", () => ({
  AnswerButton: () => null,
}));
import { AssignmentCard } from "@/components/inicio/assignment-card";
import { TeTocaCard } from "@/components/meeting/te-toca";
import { TeamReadyList } from "@/components/team/team-ready";
import { errorMessage, lockedText } from "@/lib/music/errors";
import { teamCoverage } from "@/lib/staffing/positions-summary";

const render = (element: ReturnType<typeof h>) =>
  renderToStaticMarkup(element).replaceAll("<!-- -->", "");

const assignment = {
  id: "50000000-0000-4000-8000-000000000001",
  title: "Domingo",
  date: "2099-12-20",
  startsAt: "2099-12-20T13:00:00Z", // 10:00 in Argentina
  status: "confirmed" as const,
  pending: false,
  post: "Guitarra",
};
const card = (draftTime?: string) =>
  render(
    h(TeTocaCard, {
      read: { kind: "own", assignment, inline: null },
      draftTime,
    }),
  );
const MOVED = "Hora publicada. En el borrador pasa a las 10:30.";

describe("«Te toca» in the editor", () => {
  it("says the draft moves the published time", () => {
    expect(card("10:30")).toContain(MOVED);
  });

  it("is one compact card: no date tile or meeting title, no material buttons", () => {
    const html = render(
      h(TeTocaCard, {
        read: { kind: "own", assignment, inline: null },
        contents: ["musica", "material"],
      } as never),
    );
    expect(html).toContain("Te toca Guitarra · ");
    expect(html).toContain("10:00");
    expect(html).not.toContain("date-tile");
    expect(html).not.toContain("Domingo");
    expect(html).not.toContain("Ver la música");
    expect(html).not.toContain("Ver el material");
  });

  it("says nothing when the draft keeps the time", () => {
    expect(card("10:00")).not.toContain("Hora publicada");
  });

  it("leaves Inicio's card as it was", () => {
    const html = render(h(AssignmentCard, { assignment, inline: null }));
    expect(html).toContain("10:00");
    expect(html).not.toContain("Hora publicada");
  });
});

describe("«Te toca» in the meeting", () => {
  const turnAt = "2099-12-20T14:30:00Z"; // 11:30 in Argentina
  it("says the time of the person's own activity, not the meeting's start", () => {
    const html = render(
      h(TeTocaCard, {
        read: {
          kind: "own",
          assignment: { ...assignment, turnStartsAt: turnAt },
          inline: null,
        },
      }),
    );
    expect(html).toContain("11:30");
    expect(html).not.toContain("10:00");
  });

  it("keeps the meeting's start when the post hangs from no activity", () => {
    expect(card()).toContain("10:00");
  });

  it("shows the manager's note for this person, nothing of anyone else", () => {
    const html = render(
      h(TeTocaCard, {
        read: {
          kind: "own",
          assignment,
          inline: null,
          turn: {
            inline: null,
            giveUp: null,
            posts: [],
            others: 0,
            notes: [
              { key: "n1", text: "Capo 2 en la segunda", by: "Rosa Ficticia" },
            ],
          },
        },
      }),
    );
    expect(html).toContain("Capo 2 en la segunda");
    expect(html).toContain("Rosa Ficticia");
  });
});

describe("«Equipo listo» with no meetings ahead", () => {
  it("speaks of meetings to come", () => {
    const html = render(h(TeamReadyList, { teamId: "t", meetings: [] }));
    expect(html).toContain("No hay reuniones por venir con este equipo.");
  });
});

describe("why a setlist is locked", () => {
  it.each([
    ["published", "Bloqueado: el vivo ya empezó"],
    ["finished", "Bloqueado: la reunión terminó."],
    ["cancelled", "Bloqueado: la reunión se canceló."],
  ])("%s", (status, expected) => {
    expect(lockedText(status)).toBe(expected);
  });

  it("gives the same reason in the save error, when the state is known", () => {
    expect(errorMessage("vivo", "finished")).toBe(
      "Bloqueado: la reunión terminó.",
    );
    expect(errorMessage("vivo", "cancelled")).toBe(
      "Bloqueado: la reunión se canceló.",
    );
    expect(errorMessage("vivo", "published")).toBe(
      "El vivo ya empezó: esto quedó bloqueado.",
    );
    expect(errorMessage("vivo")).toBe(
      "El vivo ya empezó: esto quedó bloqueado.",
    );
    expect(errorMessage("otra")).toBe("Revisá los datos e intentá de nuevo.");
  });
});

describe("teams of a meeting without posts", () => {
  const view = (closed = false) => ({
    meetingId: "m",
    title: "Domingo",
    version: 1,
    closed,
    teams: [
      {
        id: "t",
        name: "Música",
        configure: false,
        roles: [],
        people: [],
        positions: [],
      },
    ],
  });

  it("lists the viewer's own team only when asked to", () => {
    expect(teamCoverage(view(), "m")).toEqual([]);
    expect(teamCoverage(view(), "m", true).map((t) => t.name)).toEqual([
      "Música",
    ]);
    expect(teamCoverage(view(true), "m", true)).toEqual([]);
  });
});

describe("the editor's pending card", () => {
  const item = (key: string) => ({
    key,
    title: "Voz sin asignar",
    detail: "Música",
    href: "/cronograma",
  });
  const draw = (keys: string[]) =>
    render(h(MissingCard, { items: keys.map(item) as never }));

  it("agrees in number with what is missing", () => {
    expect(draw(["a"])).toContain("No impide publicar");
    expect(draw(["a", "b"])).toContain("No impiden publicar");
  });
});
