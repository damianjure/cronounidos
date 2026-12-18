// Observation page: the activity is chosen from the program's list (the
// running one preselected) and a sent observation offers the way back to En vivo.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  nav: vi.fn(),
  live: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/components/meeting/meeting-nav", () => ({ MeetingNav: () => null }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/live-actions", () => ({ readLive: m.live }));
vi.mock("@/lib/meeting-nav", async (original) => ({
  ...(await original<typeof import("@/lib/meeting-nav")>()),
  loadMeetingNav: m.nav,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  unstable_rethrow: () => {},
}));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import Observation from "../src/app/(interno)/cronograma/[id]/observacion/page";

const id = "11111111-1111-4111-8111-111111111111";
const uid = (n: number) =>
  `61000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const nav = (over: Record<string, unknown> = {}) => ({
  kind: "loaded",
  data: {
    title: "Domingo de alabanza",
    date: "2026-12-20",
    time: "10:00",
    status: "published",
    published: true,
    canPlan: false,
    canEdit: false,
    canShare: false,
    canStaff: false,
    teams: [],
    liveRunning: false,
    ...over,
  },
});
const block = (n: number, name: string, kind = "activity") => ({
  id: uid(n),
  name,
  kind,
});
const snapshot = (status: string, active: string | null) => ({
  ok: true,
  snapshot: {
    status,
    activeBlockId: active,
    blocks: [
      block(1, "Bienvenida"),
      block(2, "Libre", "free"),
      block(3, "Alabanza"),
      block(4, "Predicación"),
    ],
  },
});
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: () => Promise.resolve({ data: [], error: null }) },
  });
  m.nav.mockResolvedValue(nav());
  m.live.mockResolvedValue(snapshot("ready", null));
});
const render = async (query: Record<string, string> = {}) =>
  renderToStaticMarkup(
    await Observation({
      params: Promise.resolve({ id }),
      searchParams: Promise.resolve(query),
    }),
  );
describe("1. «Actividad (opcional)» is a list of the program's activities", () => {
  const options = (html: string) =>
    [...html.matchAll(/<option([^>]*)>([^<]*)<\/option>/g)].map((o) => ({
      value: /value="([^"]*)"/.exec(o[1])?.[1],
      selected: o[1].includes("selected"),
      label: o[2],
    }));
  it("lists «Toda la reunión» first and every activity but free time", async () => {
    const html = await render();
    expect(html).toMatch(/<select[^>]*name="block"/);
    expect(options(html).map((o) => o.label)).toEqual([
      "Toda la reunión",
      "Bienvenida",
      "Alabanza",
      "Predicación",
    ]);
    expect(options(html)[0].value).toBe("");
    expect(options(html)[2].value).toBe("Alabanza");
    expect(html).not.toContain('name="block" maxLength');
  });
  it("preselects the running activity while the live is running", async () => {
    m.nav.mockResolvedValue(nav({ liveRunning: true }));
    m.live.mockResolvedValue(snapshot("running", uid(3)));
    const picked = options(await render()).filter((o) => o.selected);
    expect(picked.map((o) => o.label)).toEqual(["Alabanza"]);
  });
  it("preselects «Toda la reunión» when the live is not running", async () => {
    const picked = options(await render()).filter((o) => o.selected);
    expect(picked.map((o) => o.label)).toEqual(["Toda la reunión"]);
  });
  it("keeps the form with only «Toda la reunión» if the live cannot be read", async () => {
    m.live.mockResolvedValue({ ok: false, message: "x", denied: false });
    expect(options(await render()).map((o) => o.label)).toEqual([
      "Toda la reunión",
    ]);
  });
});

describe("2. after sending, there is a way back to En vivo", () => {
  it("says «Observación enviada.» followed by «Volver a En vivo ›»", async () => {
    const html = await render({ ok: "1" });
    expect(html).toContain("Observación enviada.");
    expect(html).toContain(`href="/cronograma/${id}/en-vivo"`);
    expect(html).toContain("Volver a En vivo ›");
  });
  it("shows no link without the confirmation", async () => {
    expect(await render()).not.toContain("Volver a En vivo");
  });
});
