// Observation page review 08/12/2026 (owner approved, 5 points): the shared
// meeting heading, the help text inside the card, the activity as a list, the
// way back to En vivo and the closed-meeting messages.
import { readFileSync } from "node:fs";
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
const page = () =>
  readFileSync(
    "src/app/(interno)/cronograma/[id]/observacion/page.tsx",
    "utf8",
  );

describe("1. the heading is the one of the other meeting tabs", () => {
  it("names the meeting in the h1 with date, time and state", async () => {
    const html = await render();
    expect(html).toMatch(/<h1>Domingo de alabanza<\/h1>/);
    expect(html).toContain("10:00");
    expect(html).toContain("Publicada");
    expect(html).not.toMatch(/<h1>[^<]*Enviar una observación/);
  });
  it("«Enviar una observación» is the title of the form card", async () => {
    expect(await render()).toMatch(
      /<form[^>]*>(?:(?!<\/form>).)*<h2>Enviar una observación<\/h2>/s,
    );
  });
});

describe("2. the help text sits inside the card under its title", () => {
  it("says the short copy, after the title and before the fields", async () => {
    const html = await render();
    const text = "Le llega a Coordinación y Admin. No tiene respuesta.";
    expect(html).toContain(text);
    const form = html.slice(html.indexOf("<form"), html.indexOf("</form>"));
    expect(form.indexOf("<h2>")).toBeLessThan(form.indexOf(text));
    expect(form.indexOf(text)).toBeLessThan(form.indexOf("<label"));
    expect(html).not.toContain("No es el feedback posterior");
    expect(html).not.toContain("no cambia el borrador");
  });
});

describe("3. «Actividad (opcional)» is a list of the program's activities", () => {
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

describe("4. after sending, there is a way back to En vivo", () => {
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

describe("5. a closed meeting says why, without help text or form", () => {
  it.each([
    [
      "finished",
      "Esta reunión ya terminó. Ya no se pueden enviar observaciones.",
    ],
    [
      "cancelled",
      "Esta reunión se canceló. Ya no se pueden enviar observaciones.",
    ],
  ])("%s", async (status, message) => {
    m.nav.mockResolvedValue(nav({ status }));
    const html = await render();
    expect(html).toContain(message);
    expect(html).not.toContain("Le llega a Coordinación y Admin");
    expect(html).not.toContain('name="body"');
    expect(html).not.toContain("<form");
  });
  it("keeps the server-side error copy consistent", () => {
    expect(page()).toContain("Esta reunión ya no recibe observaciones.");
    expect(page()).not.toContain("La reunión ya está cerrada o cancelada");
  });
});
