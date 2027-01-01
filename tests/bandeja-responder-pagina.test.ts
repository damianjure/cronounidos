import { beforeEach, describe, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  load: vi.fn(),
  unread: vi.fn(),
  mark: vi.fn(),
}));
vi.mock("server-only", () => ({}));
// A failed read offers «Reintentar», which refreshes through the router.
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/bandeja-load", async (original) => ({
  ...(await original<typeof import("@/lib/bandeja-load")>()),
  loadBandeja: m.load,
}));
// The page counts the unread from the read it hands to Leer.
vi.mock("@/lib/bandeja-lectura", () => ({
  loadLeerData: m.unread,
  unreadCount: (count: number | null) => count,
}));
vi.mock("@/components/requests/mark-notices-read", () => ({
  markRequestNoticesRead: m.mark,
}));
vi.mock("@/components/bandeja/leer", () => ({
  BandejaLeer: () => "TAB-LEER",
}));
vi.mock("@/components/bandeja/enviado", () => ({
  BandejaEnviado: () => "TAB-ENVIADO",
  loadEnviado: async () => [],
}));
vi.mock("@/components/bandeja/nuevo", () => ({
  BandejaNuevo: () => "BOTON-NUEVO",
  loadNuevo: async () => [],
}));
vi.mock("@/lib/confirmation-actions", () => ({
  respondAssignments: vi.fn(),
  answerLiveReplacement: vi.fn(),
  setAssignmentNote: vi.fn(),
}));
vi.mock("@/app/(interno)/pedidos/actions", () => ({
  answerRequest: vi.fn(),
  sendRequest: vi.fn(),
}));
vi.mock("@/app/(interno)/disponibilidad/actions", () => ({
  respondAvailability: vi.fn(),
  answerAsk: vi.fn(),
}));
vi.mock("@/components/ui/use-back-dismiss", () => ({
  useBackDismiss: () => ({ retire: async () => undefined }),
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

const id = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const row = (n: number, status: "pending" | "confirmed") => ({
  id: id(900 + n),
  status,
  respondedAt: null,
  personId: id(1),
  personName: "Alex Ejemplo",
  teamName: "Sonido",
  roleName: "FOH",
  activity: "Puesto de la reunión",
  history: [],
});
const card = (n: number, date: string, status: "pending" | "confirmed") => ({
  meetingId: id(n),
  title: `Reunión ${n}`,
  date,
  own: [row(n, status)],
  managesOthers: false,
});
const request = (n: number, date: string) => ({
  id: id(n),
  meetingId: id(300 + n),
  meetingTitle: "Culto",
  date,
  body: `¿Cuántos micrófonos ${n}?`,
  state: "pending" as const,
  answer: null,
  sender: null,
  to: "Sonido",
  answeredBy: null,
  canAnswer: true,
});
const base = () => ({
  ownPersonId: id(1),
  ownName: "Alex Ejemplo",
  meetings: [] as ReturnType<typeof card>[],
  answered: [] as ReturnType<typeof card>[],
  managesMeeting: null as string | null,
  proposals: [],
  availability: [] as unknown[],
  asks: [] as unknown[],
  offers: [],
  offersAccepted: 0,
  rehearsals: [],
  responsible: [],
  requests: [] as ReturnType<typeof request>[],
  availabilityAnswered: [] as unknown[],
  asksAnswered: [] as unknown[],
  feedback: [] as { id: string; title: string; dueAt: string }[],
  feedbackSent: [] as unknown[],
  swaps: [] as unknown[],
  reviews: [],
  returned: [],
  people: [],
  accounts: [],
  accountReviews: [],
  gaps: [],
  failed: [] as string[],
});
const render = async (params: Record<string, string> = {}) => {
  const { prelude } = await prerender(
    await Bandeja({ searchParams: Promise.resolve(params) }),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: { rpc: async () => ({ data: [], error: null }) },
  });
  m.unread.mockResolvedValue(2);
  m.mark.mockResolvedValue(undefined);
  m.load.mockResolvedValue(base());
});

describe("/bandeja", () => {
  it("opens on Responder with the tab header and its counts", async () => {
    m.load.mockResolvedValue({
      ...base(),
      requests: [request(10, "2099-03-10")],
    });
    const html = await render();
    expect(html).toContain("Bandeja");
    expect(html).toContain("/bandeja?tab=responder");
    expect(html).toContain("/bandeja?tab=leer");
    expect(html).toContain("/bandeja?tab=enviado");
    expect(html).toMatch(/aria-current="page"[^>]*>Responder/);
    expect(html).toContain("BOTON-NUEVO");
    expect(html).not.toContain("TAB-LEER");
    expect(html).toMatch(
      /Responder<span[^>]*><span[^>]*> esperan respuesta: <\/span>1/,
    );
    expect(html).toMatch(/Leer<span[^>]*><span[^>]*> sin leer: <\/span>2/);
  });

  it("asks which meetings changed day only where the cards are drawn", async () => {
    await render();
    expect(m.load.mock.lastCall![0].dateChanges).toBe(true);
    await render({ tab: "leer" });
    expect(m.load.mock.lastCall![0].dateChanges).toBe(false);
  });

  it("draws Leer and Enviado with T4b's components and an unknown tab opens Responder", async () => {
    expect(await render({ tab: "leer" })).toContain("TAB-LEER");
    expect(await render({ tab: "enviado" })).toContain("TAB-ENVIADO");
    const other = await render({ tab: "cualquiera" });
    expect(other).toMatch(/aria-current="page"[^>]*>Responder/);
  });

  it("orders by meeting date and gives every card a stable anchor", async () => {
    m.load.mockResolvedValue({
      ...base(),
      meetings: [card(1, "2099-03-17", "pending")],
      requests: [request(10, "2099-03-10")],
      availability: [
        {
          team_id: id(40),
          team_name: "Sonido",
          date: "2099-03-24",
          answer: "pending",
          auto_absence: false,
          responded_at: null,
          role_name: null,
        },
      ],
      feedback: [
        {
          id: id(50),
          title: "¿Cómo salió el dom 13?",
          dueAt: "2099-03-01T10:00:00Z",
        },
      ],
    });
    const html = await render();
    const order = [
      `id="bandeja-pedido-${id(10)}"`,
      `id="bandeja-turno-${id(1)}"`,
      `id="bandeja-disponibilidad-${id(40)}-2099-03-24"`,
      `id="bandeja-feedback-${id(50)}"`,
    ].map((a) => html.indexOf(a));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("only the first meeting to answer opens; the rest are one closed row each", async () => {
    m.load.mockResolvedValue({
      ...base(),
      meetings: [
        card(1, "2099-03-10", "pending"),
        {
          ...card(2, "2099-03-17", "pending"),
          movedFrom: { date: "2099-03-16", time: "10:00" },
        },
        card(3, "2099-03-24", "pending"),
      ],
    });
    const html = await render();
    const folds = html.match(/<details[^>]*class="fold-row"[^>]*>/g) ?? [];
    expect(folds).toHaveLength(2);
    expect(folds.some((f) => / open/.test(f))).toBe(false);
    expect(html).toMatch(
      /<summary><strong>Reunión 2<\/strong><small>[^<]*cambió el día · 1 por contestar<\/small>/,
    );
    expect(html).toMatch(
      /<summary><strong>Reunión 3<\/strong><small>(?![^<]*cambió)[^<]*1 por contestar<\/small>/,
    );
    // The first one keeps its buttons in view; every card keeps its anchor.
    expect(html.indexOf("Confirmar")).toBeLessThan(html.indexOf("fold-row"));
    for (const n of [1, 2, 3])
      expect(html).toContain(`id="bandeja-turno-${id(n)}"`);
    // Arriving with a meeting opens that one.
    const opened = await render({ meeting: id(3) });
    expect(opened).toMatch(
      new RegExp(`<details[^>]*id="bandeja-turno-${id(3)}"[^>]*open`),
    );
  });

  it("answers a request in place with the form of /pedidos", async () => {
    m.load.mockResolvedValue({
      ...base(),
      requests: [request(10, "2099-03-10")],
    });
    const html = await render();
    expect(html).toContain("Escribí tu respuesta");
    expect(html).toContain(`name="requestId" value="${id(10)}"`);
    expect(html).toContain("¿Cuántos micrófonos 10?");
  });

  it("showing the requests marks their request_received notices read", async () => {
    m.load.mockResolvedValue({
      ...base(),
      requests: [request(10, "2099-03-10"), request(11, "2099-03-11")],
    });
    await render();
    expect(m.mark).toHaveBeenCalledTimes(1);
    expect(m.mark).toHaveBeenCalledWith(
      expect.anything(),
      [id(310), id(311)],
      ["request_received"],
    );
  });

  it("does not mark anything read on the other tabs or when the requests failed", async () => {
    m.load.mockResolvedValue({
      ...base(),
      requests: [request(10, "2099-03-10")],
    });
    await render({ tab: "leer" });
    m.load.mockResolvedValue({ ...base(), failed: ["pedidos"] });
    await render();
    expect(m.mark).not.toHaveBeenCalled();
  });

  it("folds what was answered at the bottom, with its answer buttons to change it", async () => {
    m.load.mockResolvedValue({
      ...base(),
      meetings: [card(1, "2099-03-17", "pending")],
      answered: [card(2, "2099-03-03", "confirmed")],
    });
    const html = await render();
    expect(html).toMatch(/<details[^>]*>\s*<summary>Ya contestaste · 1/);
    expect(html.indexOf("Ya contestaste")).toBeGreaterThan(
      html.indexOf(`bandeja-turno-${id(1)}`),
    );
    const fold = html.slice(html.indexOf("Ya contestaste"));
    expect(fold).toContain("Reunión 2");
    expect(fold).toMatch(/<button[^>]*>(<[^>]+>)*No puedo/);
    // The pending card is not inside the fold.
    expect(fold).not.toContain("Reunión 1");
  });

  it("keeps «Responder por otras personas» for who has it today", async () => {
    const html = await render();
    expect(html).not.toContain("Responder por otras personas");
    m.load.mockResolvedValue({ ...base(), managesMeeting: id(7) });
    expect(await render()).toContain(`href="/cronograma/${id(7)}/personas"`);
  });

  it("says «Estás al día» only when everything was read", async () => {
    expect(await render()).toContain("Estás al día");
    m.load.mockResolvedValue({ ...base(), failed: ["feedback"] });
    const html = await render();
    expect(html).not.toContain("Estás al día");
    expect(html).toContain("No pudimos cargar tu feedback.");
  });

  it("shows the rest when one part fails, without a number for Responder", async () => {
    m.load.mockResolvedValue({
      ...base(),
      requests: [request(10, "2099-03-10")],
      failed: ["turnos"],
    });
    const html = await render();
    expect(html).toContain("No pudimos cargar tus turnos");
    expect(html).toContain("¿Cuántos micrófonos 10?");
    expect(html).not.toMatch(/esperan respuesta: <\/span>/);
  });

  it("shows no number for Leer when its read failed", async () => {
    m.unread.mockResolvedValue(null);
    expect(await render()).not.toMatch(/sin leer: <\/span>/);
  });

  it("a person without permission gets no reviews, accounts or team requests on screen", async () => {
    const html = await render();
    expect(html).not.toContain("Borrador para aprobar");
    expect(html).not.toContain("Cuenta por aprobar");
    expect(html).not.toContain("pidió que revisen su cuenta");
    expect(html).not.toContain("Piden sumar a");
  });

  it("a request to review an account says who, their email and the date, and opens that account", async () => {
    m.load.mockResolvedValue({
      ...base(),
      accountReviews: [
        {
          userId: id(71),
          personId: null,
          name: "Ana Ríos",
          email: "ana@ejemplo.invalid",
          rejectedAt: "2099-12-29T15:00:00Z",
        },
        {
          userId: id(72),
          personId: id(73),
          name: "Beto Paz",
          email: null,
          rejectedAt: null,
        },
      ],
    });
    const html = await render();
    expect(html).toContain("Ana Ríos pidió que revisen su cuenta");
    expect(html).toContain("ana@ejemplo.invalid · No aprobada el 29/12");
    expect(html).toContain(`href="/personas/${id(71)}?cuenta=1"`);
    // A real suspension keeps its word, and opens the person's ficha.
    expect(html).toContain("Beto Paz pidió que revisen su cuenta");
    expect(html).toContain("Cuenta suspendida");
    expect(html).toContain(`href="/personas/${id(73)}"`);
  });

  it("draws reviews, accounts and team requests for who the loader gave them to", async () => {
    m.load.mockResolvedValue({
      ...base(),
      reviews: [
        {
          meetingId: id(60),
          title: "Jóvenes",
          date: "2099-03-20",
          submittedAt: "2099-01-01T00:00:00Z",
          submittedBy: "Tomás",
          stale: false,
        },
      ],
      accounts: [
        { userId: id(61), personId: null, name: "Lucía", email: null },
      ],
      people: [
        { id: id(62), teamId: id(63), teamName: "Sonido", personName: "Nico" },
        {
          id: id(67),
          teamId: id(63),
          teamName: "Sonido",
          personName: "Eva",
          invitationRetry: true,
        },
      ],
      gaps: [
        {
          meetingId: id(64),
          teamId: id(65),
          teamName: "Monitores",
          title: "Culto",
          date: "2099-03-05",
          names: ["Diego"],
          left: ["Ana", "Beto"],
        },
        {
          meetingId: id(66),
          teamId: id(65),
          teamName: "Monitores",
          title: "Borrador",
          date: "2099-03-06",
          names: [],
          posts: ["Bajo", "Batería"],
        },
      ],
    });
    const html = await render();
    expect(html).toContain("Borrador para aprobar · lo envió Tomás");
    expect(html).toContain(`href="/cronograma/${id(60)}"`);
    expect(html).toContain("Lucía quiere entrar");
    expect(html).toContain("Piden sumar a Nico a Sonido");
    expect(html).toContain("Falta invitar a Eva a Sonido");
    expect(html).toContain(`/mi-area/equipo?area=${id(63)}&amp;tab=personas`);
    expect(html).toContain("Diego no puede · Ana, Beto dejaron el equipo");
    expect(html).toContain(`href="/cronograma/${id(64)}/personas"`);
    expect(html).toContain("Sin cubrir: Bajo, Batería");
    expect(html).not.toContain("Batería no puede");
  });
});
