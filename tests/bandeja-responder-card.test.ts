import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// «Responder», approved redesign of 22/12/2026: a turn fits one screen.
vi.mock("server-only", () => ({}));
vi.mock("@/lib/confirmation-actions", () => ({
  answerLiveReplacement: vi.fn(),
  respondAssignments: vi.fn(),
}));
vi.mock("@/app/(interno)/disponibilidad/actions", () => ({
  respondAvailability: vi.fn(),
}));
vi.mock("@/components/ui/use-back-dismiss", () => ({
  useBackDismiss: () => ({ retire: async () => undefined }),
}));
import {
  AvailabilityDays,
  AvailabilityRow,
} from "../src/components/respuestas/availability-row";
import { MeetingCard } from "../src/components/respuestas/confirm-tab";
import { readAppCss } from "./helpers/app-css";

type Status = "pending" | "confirmed" | "unavailable" | "unsure";
const id = (n: number) =>
  `64000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const row = (n: number, status: Status, over = {}) => ({
  id: id(n),
  personId: id(9),
  personName: "Tomás Ficticio",
  activity: "Puesto de la reunión",
  teamName: "Música",
  roleName: "Guitarra",
  status,
  respondedAt: null,
  note: null,
  history:
    status === "pending"
      ? []
      : [{ at: "2099-01-01T12:00:00Z", status, previousStatus: "pending" }],
  ...over,
});
const draw = (own: ReturnType<typeof row>[], note = false, over = {}) =>
  renderToStaticMarkup(
    createElement(MeetingCard, {
      meeting: {
        meetingId: id(1),
        title: "Ensayo a 7 días",
        date: "2099-12-25",
        managesOthers: false,
        own,
        ...over,
      } as never,
      ownPersonId: id(9),
      ownName: "Tomás Ficticio",
      note,
      lead: true,
    }),
  );
const days = [
  { team_id: id(5), team_name: "Música", date: "2099-01-10" },
  { team_id: id(5), team_name: "Música", date: "2099-01-13" },
].map((d) => ({
  ...d,
  answer: "pending" as const,
  auto_absence: false,
  responded_at: null,
  role_name: "Guitarra",
}));

describe("turn card", () => {
  it("says why it asks again when the day changed, once per meeting", () => {
    const moved = (own: ReturnType<typeof row>[], time: string | null) =>
      draw(own, false, { movedFrom: { date: "2099-12-20", time } });
    const text =
      "Cambió el día: antes era dom 20/12 · 11:00. ¿Podés igual?</p>";
    const html = moved([row(2, "pending")], "11:00");
    expect(html).toContain(text);
    expect(html.indexOf("Cambió el día")).toBeLessThan(
      html.indexOf(">Confirmar</button>"),
    );
    expect(
      moved(
        [row(2, "pending"), row(3, "pending", { activity: "Testimonio" })],
        "11:00",
      ).match(/Cambió el día/g),
    ).toHaveLength(1);
    // The notice did not carry the old time: only the day.
    expect(moved([row(2, "pending")], null)).toContain(
      "Cambió el día: antes era dom 20/12. ¿Podés igual?",
    );
    expect(draw([row(2, "pending")])).not.toContain("Cambió el día");
  });

  it("puts the title over one line with date, post and team", () => {
    const html = draw([row(2, "pending")]);
    expect(html).toContain("<h3>Ensayo a 7 días</h3>");
    expect(html).toContain(
      '<p class="muted">Vie 25/12 · Guitarra · Música</p>',
    );
    expect(html).not.toContain("<h4>");
  });

  it("keeps the state on its own line, under the header", () => {
    const html = draw([row(2, "unsure")]);
    expect(html).toContain("Dijiste «Aún no lo sé»</span></p>");
    expect(html.indexOf("Dijiste")).toBeGreaterThan(html.indexOf("</header>"));
    expect(draw([row(2, "pending")])).toContain("Pendiente");
  });

  it("shows the quote on the soft wash, never on the accent fill", () => {
    const html = draw([
      row(2, "pending", {
        note: "Confirmame antes del jueves.",
        noteBy: "Carla Ficticia",
        noteAt: "2099-12-18T15:00:00Z",
      }),
    ]);
    expect(html).toContain(
      '<p class="tarjeta-note">«Confirmame antes del jueves.»<small class="muted">Carla Ficticia, Responsable · 18 dic</small></p>',
    );
    const rule = readAppCss().match(/\.tarjeta-note \{[^}]*\}/)![0];
    expect(rule).toContain("background: var(--wash)");
    expect(rule).toContain("color: var(--text)");
    expect(rule).not.toContain("--primary-");
  });

  it("offers no «Deshacer» while the answer is «Aún no lo sé»", () => {
    for (const own of [
      [row(2, "unsure")],
      [row(2, "unsure"), row(3, "unsure", { activity: "Testimonio" })],
    ]) {
      const html = draw(own);
      expect(html).not.toContain("Deshacer");
      expect(html).not.toContain("Volver a pendiente");
      expect(html).toContain(">Confirmar</button>");
      expect(html).toContain(">No puedo</button>");
    }
  });

  it("offers «Deshacer» once there is an answer", () => {
    expect(draw([row(2, "confirmed")])).toContain("Deshacer");
    expect(draw([row(2, "unavailable")])).toContain("Deshacer");
  });

  it("keeps «Aún no lo sé» as a text button for who never answered", () => {
    const html = draw([row(2, "pending")]);
    expect(html).toMatch(
      /<button[^>]*class="button button-text"[^>]*>Aún no lo sé</,
    );
    expect(html).toContain("bandeja-turn");
  });

  it("with a meeting post and an activity, each one carries its own buttons under its name", () => {
    const html = draw([
      row(2, "confirmed"),
      row(3, "pending", { activity: "Prueba de sonido" }),
    ]);
    const [first, second, ...rest] = html
      .split("<h4>")
      .slice(1)
      .map((part) => part.split("</li>")[0]);
    expect(rest).toEqual([]);
    expect(first).toContain("Puesto de la reunión");
    expect(first).toContain("Estado actual: Confirmado");
    expect(first).toContain(id(2));
    expect(first).not.toContain(id(3));
    expect(second).toContain("Prueba de sonido");
    expect(second).toContain(">Confirmar</button>");
    expect(second).toContain(id(3));
    expect(second).not.toContain(id(2));
    // Nothing to answer is left outside the list, and one button is solid.
    expect(html.split("</ul>").at(-1)).not.toContain("<form");
    expect(html.match(/button-primary[^>]*>Confirmar</g)).toHaveLength(1);
  });

  it("says what follows in one paragraph", () => {
    const html = draw([row(2, "unsure")], true);
    expect(html.match(/respuestas-note/g)).toHaveLength(1);
    expect(html).toContain(
      "Te recordamos 7 y 2 días antes. Si no podés, tu puesto queda libre y Coordinación busca a otra persona.",
    );
  });
});

describe("«<Equipo> te pregunta» in Bandeja", () => {
  it("draws one compact row per date with «Puedo» and «No puedo»", () => {
    const html = renderToStaticMarkup(
      createElement(AvailabilityRow, {
        request: { ...days[0], days },
      }),
    );
    expect(html).toContain('<ul class="ask-days">');
    expect(html).toContain("<span>Sáb 10/01</span>");
    expect(html).toContain('aria-label="Puedo el Sáb 10/01"');
    expect(html).toContain('aria-label="No puedo el Sáb 10/01"');
    expect(html).toContain(">Puedo</button>");
    expect(html).not.toContain("¿Podés");
    expect(html.match(/name="date"/g)).toHaveLength(2);
    expect(html).not.toContain('name="volver"');
  });

  it("a single date is the same compact card", () => {
    const html = renderToStaticMarkup(
      createElement(AvailabilityRow, { request: days[0] }),
    );
    expect(html).toContain("Música te pregunta");
    expect(html.match(/<li/g)).toHaveLength(1);
  });

  it("leaves Inicio's card as it was", () => {
    const html = renderToStaticMarkup(
      createElement(AvailabilityDays, {
        group: { ...days[0], days },
        home: true,
      }),
    );
    expect(html).toContain("¿Podés el sáb 10/01?");
    expect(html).not.toContain("ask-days");
  });
});

describe("a post of a team the person left", () => {
  const AT = "2099-01-02T12:00:00Z";
  const left = (n: number) =>
    row(n, "unavailable", {
      respondedAt: AT,
      history: [
        { at: AT, event: "removed_from_team" },
        { at: AT, status: "unavailable", previousStatus: "pending" },
      ],
    });

  it("says so and offers no answer", () => {
    const html = draw([left(2)], true);
    expect(html).toContain("Ya no estás en el equipo");
    expect(html).not.toContain("<form");
    expect(html).not.toContain("No puedo");
    expect(html).not.toContain("Si no podés");
  });

  it("keeps the answer of the posts that are still theirs", () => {
    const html = draw([left(2), row(3, "pending")]);
    expect(html.match(/>Confirmar</g)).toHaveLength(1);
  });

  it("still lets change a «No puedo» of their own", () => {
    expect(draw([row(2, "unavailable")])).toContain("Confirmar");
  });
});
