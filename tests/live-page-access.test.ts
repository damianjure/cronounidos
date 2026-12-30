import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({
  readLive: vi.fn(),
  nav: vi.fn(),
  canEdit: vi.fn(),
}));
vi.mock("@/lib/meeting-nav", () => ({
  loadPersonasNav: m.nav,
  hasPersonasScreen: (nav: { manages: boolean }) => nav.manages,
}));
vi.mock("@/components/live/live-console", () => ({
  LiveConsole: ({ answersHref }: { answersHref?: string }) =>
    String(answersHref),
}));
// The always-dark marker has its own test (live-always-dark.test.ts).
vi.mock("@/components/force-dark-theme", () => ({
  ForceDarkTheme: () => null,
}));
vi.mock("@/lib/editor/server", () => ({
  canEditMeetings: m.canEdit,
}));
vi.mock("@/lib/live-actions", () => ({
  readLive: m.readLive,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  notFound: vi.fn(() => {
    throw new Error("404");
  }),
}));
import LivePage from "../src/app/(interno)/en-vivo/[id]/page";

beforeEach(() => vi.resetAllMocks());

it("answers the shared 404 for a forbidden live meeting", async () => {
  m.readLive.mockResolvedValue({
    ok: false,
    message: "No tenés permiso para operar esta reunión.",
    denied: true,
  });
  await expect(
    LivePage({
      params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }),
    }),
  ).rejects.toThrow("404");
});

it("keeps unavailable published state distinct from permission denial", async () => {
  m.readLive.mockResolvedValue({
    ok: false,
    message:
      "No se pudo sincronizar la reunión. Revisá la conexión y reintentá. Si sigue, avisá a Admin.",
    denied: false,
    unavailable: true,
  });
  const html = renderToStaticMarkup(
    await LivePage({
      params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }),
    }),
  );
  expect(html).toContain("todavía es un borrador");
  expect(html).not.toContain("No tenés acceso a esto");
});

it.each([
  [true, `/cronograma/${"11111111-1111-4111-8111-111111111111"}"`],
  [false, `/cronograma/${"11111111-1111-4111-8111-111111111111"}/ver"`],
])(
  "sends the back link to the screen the person can open (edits: %s)",
  async (edits, href) => {
    m.canEdit.mockResolvedValue(edits);
    m.readLive.mockResolvedValue({
      ok: false,
      message: "No se pudo sincronizar la reunión.",
      denied: false,
    });
    const html = renderToStaticMarkup(
      await LivePage({
        params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }),
      }),
    );
    expect(html).toContain(`href="${href}`);
    // A failure says what failed and lets you retry: it never hints at access.
    expect(html).toContain("Volver a la reunión");
    expect(html).toContain("Reintentar</button>");
    expect(html).not.toContain("usuarios autorizados");
  },
);

it("keeps invalid live IDs as not found rather than access denied", async () => {
  await expect(
    LivePage({ params: Promise.resolve({ id: "not-a-uuid" }) }),
  ).rejects.toThrow("404");
  expect(m.readLive).not.toHaveBeenCalled();
});

const meetingId = "11111111-1111-4111-8111-111111111111";
const answersLink = async () =>
  renderToStaticMarkup(
    await LivePage({ params: Promise.resolve({ id: meetingId }) }),
  );

it.each([
  [true, `/cronograma/${meetingId}/personas`],
  [false, `/bandeja?tab=responder&amp;meeting=${meetingId}`],
])(
  "sends «Ver respuestas» where the person can open it (manages: %s)",
  async (manages, href) => {
    m.readLive.mockResolvedValue({
      ok: true,
      snapshot: { meetingId, confirmations: { pending: 1, unavailable: 0 } },
    });
    m.nav.mockResolvedValue({ kind: "loaded", data: { manages } });
    expect(await answersLink()).toBe(href);
  },
);
