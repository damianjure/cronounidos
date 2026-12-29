import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// UX by role, stage 3 (boards M–P): the member answers on Inicio.
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  redirect: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({
  revalidatePath: m.revalidate,
  refresh: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  redirect: m.redirect,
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

import { respondAvailability } from "@/app/(interno)/disponibilidad/actions";
import { AssignmentCard } from "@/components/inicio/assignment-card";
import { AvailabilityAsks } from "@/components/inicio/availability-asks";
import { pendingByTeam } from "@/lib/availability/requests";
import { dateChange, ownTurn } from "@/lib/home-turn";
import { respondAssignments } from "@/lib/confirmation-actions";
import type { ConfirmationRow } from "@/lib/confirmations/model";
import type { ParticipationMeeting } from "@/lib/home-participation";

const id = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const MEETING = id(1);
const assignment: ParticipationMeeting = {
  id: MEETING,
  title: "Culto dominical",
  startsAt: "2099-12-27T13:00:00Z",
  date: "2099-12-27",
  pending: true,
  post: "Proyección · Multimedia",
  status: "pending",
};
const row = (over: Partial<ConfirmationRow> = {}, n = 2): ConfirmationRow => ({
  id: id(n),
  status: "pending",
  respondedAt: null,
  personId: id(9),
  personName: "Ana Ficticia",
  teamName: "Multimedia",
  roleName: "Proyección",
  activity: "Puesto de la reunión",
  history: [],
  ...over,
});
const card = (
  props: Partial<Parameters<typeof AssignmentCard>[0]> = {},
  turn = ownTurn(id(9), [row()], "waiting"),
) =>
  renderToStaticMarkup(
    h(AssignmentCard, {
      assignment,
      inline: turn.inline,
      turn,
      emphasis: { kicker: "Tu próxima reunión · en 7 días" },
      ...props,
    }),
  );

describe("M · the three answers on the card", () => {
  it("offers Confirmar, No puedo and Aún no lo sé, going back to Inicio", () => {
    const html = card();
    for (const label of ["Confirmar", "No puedo", "Aún no lo sé"])
      expect(html).toContain(`>${label}</button>`);
    expect(html).toContain('name="volver" value="inicio"');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).not.toContain(">Responder<");
    // One main action: only «Confirmar» is not an outline button.
    expect(html.match(/button-outline/g)).toHaveLength(2);
  });
  it("after «Aún no lo sé» says so and keeps Confirmar and No puedo", () => {
    const html = card(
      { assignment: { ...assignment, status: "unsure" } },
      ownTurn(id(9), [row({ status: "unsure" })], "waiting"),
    );
    expect(html).toContain("Aún no lo sé");
    expect(html).toContain("7 y 2 días antes");
    expect(html).toContain(">Confirmar</button>");
    expect(html).not.toContain(">Aún no lo sé</button>");
  });
  it("lists every post the answer covers, and never answers over a «no puedo»", () => {
    const turn = ownTurn(
      id(9),
      [
        row(),
        row({ roleName: "Sonido", teamName: "Música" }, 3),
        row({ status: "unavailable", roleName: "Cámara 1" }, 4),
      ],
      "waiting",
    );
    expect(turn.inline?.expected.map((r) => r.id)).toEqual([id(2), id(3)]);
    const html = card({}, turn);
    const posts = html
      .match(/<ul class="day-posts">[\s\S]*?<\/ul>/)![0]
      .split("</li>")
      .map((row) =>
        row.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, "|"),
      );
    const of = (post: string) => posts.find((row) => row.includes(post))!;
    expect(of("Proyección")).toMatch(/Multimedia.*Pendiente/);
    expect(of("Sonido")).toMatch(/Música.*Pendiente/);
    expect(of("Cámara 1")).toMatch(/Multimedia.*No puede/);
  });
  it("activities answered one by one stay in Responder, and the card says so", () => {
    const turn = ownTurn(
      id(9),
      [row(), row({ activity: "Bienvenida", roleName: "Voz" }, 3)],
      "waiting",
    );
    expect(turn.inline?.expected.map((r) => r.id)).toEqual([id(2)]);
    expect(card({}, turn)).toContain(
      `/bandeja?tab=responder&amp;meeting=${MEETING}#respuesta-${MEETING}`,
    );
  });
  it("without the rows it falls back to «Responder»", () => {
    const html = card({ inline: null, turn: undefined });
    expect(html).toContain(">Responder<");
  });
});

describe("N · once confirmed, what to prepare", () => {
  const turn = ownTurn(
    id(9),
    [
      row({
        status: "confirmed",
        note: "Traé el adaptador",
        noteBy: "Marcos",
      }),
    ],
    "confirmed",
  );
  it("shows the note, the program, the material and «Ya no puedo»", () => {
    const html = card(
      {
        assignment: { ...assignment, pending: false, status: "confirmed" },
        answered: true,
        links: [
          { key: "material", href: "/material/x", label: "Ver el material" },
        ],
      },
      turn,
    );
    expect(html).toContain("Traé el adaptador");
    expect(html).toContain("Marcos");
    expect(html).toContain("Confirmado");
    expect(html).toMatch(
      /href="\/cronograma\/[^"]+\/ver\?volver=inicio"[^>]*>Ver programa/,
    );
    expect(html).toContain(">Ver el material<");
    expect(html).toContain(">Ya no puedo</button>");
    expect(html).not.toContain(">Confirmar</button>");
  });
});

describe("P · the date changed", () => {
  const notice = (payload: Record<string, string>) => ({
    payload_json: payload,
  });
  it("comes only from the published-plan notice of the current date", () => {
    const moved = notice({
      date: "2099-12-27",
      time: "10:00",
      previousDate: "2099-12-20",
      previousTime: "10:00",
    });
    expect(dateChange([moved], "2099-12-27")).toEqual({
      date: "2099-12-20",
      time: "10:00",
    });
    // A later hour-only change does not hide the move.
    expect(
      dateChange(
        [
          notice({
            date: "2099-12-27",
            time: "11:00",
            previousDate: "2099-12-27",
            previousTime: "10:00",
          }),
          moved,
        ],
        "2099-12-27",
      ),
    ).toEqual({ date: "2099-12-20", time: "10:00" });
    // Stale notice (moved again, not published yet or elsewhere): nothing.
    expect(dateChange([moved], "2100-01-03")).toBeNull();
    expect(
      dateChange([notice({ date: "2099-12-27" })], "2099-12-27"),
    ).toBeNull();
    expect(dateChange(null, "2099-12-27")).toBeNull();
  });
  it("shows before, now and why, and confirms the new day", () => {
    const html = card({ movedFrom: { date: "2099-12-20", time: "10:00" } });
    expect(html).toContain("Cambió la fecha");
    expect(html).toContain("Antes");
    expect(html).toContain("Antes · 10:00");
    expect(html).toContain("<s>Dom 20/12</s>");
    expect(html).toContain("Ahora");
    expect(html).toContain("27/12");
    expect(html).toContain("vale para un solo día");
    expect(html).toContain(">Confirmar el 27</button>");
  });
});

describe("O · «¿Podés el dom 27/12?»", () => {
  const ask = (n: number, over = {}) => ({
    team_id: id(n),
    team_name: "Multimedia",
    date: "2099-12-27",
    answer: "pending" as const,
    auto_absence: false,
    responded_at: null,
    ...over,
  });
  it("asks on Inicio and warns that «Puedo» may confirm a post", () => {
    const html = renderToStaticMarkup(
      h(AvailabilityAsks, { groups: pendingByTeam([ask(3)]) }),
    );
    expect(html).toContain("Multimedia te pregunta");
    expect(html).toMatch(/¿Podés el \S+ 27\/12\?/i);
    expect(html).toContain("queda confirmado");
    expect(html).toContain('value="can" name="response"');
    expect(html).toContain('value="cannot" name="response"');
    expect(html).toContain('name="volver" value="inicio"');
  });
  it("shows the groups it is given, one card per team", () => {
    const html = renderToStaticMarkup(
      h(AvailabilityAsks, {
        groups: pendingByTeam([ask(1), ask(1, { date: "2099-12-28" })]),
      }),
    );
    expect(html.match(/Multimedia te pregunta/g)).toHaveLength(1);
    expect(html.match(/¿Podés el/g)).toHaveLength(2);
  });
});

describe("saving from Inicio", () => {
  const form = (values: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(values)) f.set(k, v);
    return f;
  };
  beforeEach(() => {
    vi.resetAllMocks();
    m.access.mockResolvedValue({
      state: "approved",
      orgId: "org",
      user: { id: "user" },
      client: { rpc: m.rpc },
    });
    m.rpc.mockResolvedValue({ data: null, error: null });
    // The real redirect throws: nothing after it runs.
    m.redirect.mockImplementation(() => {
      throw new Error("redirect");
    });
  });
  const answer = () =>
    form({
      volver: "inicio",
      meetingId: MEETING,
      personId: id(9),
      status: "confirmed",
      expected: JSON.stringify([
        { id: id(2), status: "pending", respondedAt: null },
      ]),
    });

  it("a failed answer stays on Inicio and says so", async () => {
    m.rpc.mockResolvedValue({ error: { message: "boom" } });
    await expect(respondAssignments(answer())).rejects.toThrow();
    expect(m.redirect).toHaveBeenLastCalledWith("/inicio?fallo=guardar");
    m.rpc.mockResolvedValue({
      error: { code: "CU103", message: "Confirmation conflict" },
    });
    await expect(respondAssignments(answer())).rejects.toThrow();
    expect(m.redirect).toHaveBeenLastCalledWith("/inicio?fallo=conflicto");
  });

  const query = (volver?: string) =>
    form({
      teamId: id(3),
      date: "2099-12-27",
      response: "can",
      ...(volver ? { volver } : {}),
    });
  it("an availability answer returns where it was given", async () => {
    await expect(respondAvailability(query("inicio"))).rejects.toThrow();
    expect(m.rpc).toHaveBeenCalledWith("respond_availability", {
      p_team: id(3),
      p_date: "2099-12-27",
      p_response: "can",
    });
    expect(m.redirect).toHaveBeenLastCalledWith("/inicio?consulta=ok");
    m.rpc.mockResolvedValue({
      error: { code: "CU105", message: "Already assigned" },
    });
    await expect(respondAvailability(query("inicio"))).rejects.toThrow();
    expect(m.redirect).toHaveBeenLastCalledWith("/inicio?consulta=asignada");
    m.rpc.mockResolvedValue({ error: null });
    await expect(respondAvailability(query("//evil"))).rejects.toThrow();
    expect(m.redirect).toHaveBeenLastCalledWith(
      "/bandeja?tab=responder&ok=respuesta",
    );
  });
});
