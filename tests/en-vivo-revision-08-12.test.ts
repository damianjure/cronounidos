// En vivo follow tab review 08/12/2026 (owner approved the wireframe, 6
// points): «En curso» in the heading, «Abrir el control» by permission, the
// «Sigue» line, the small «Empezó … · quedan …» line, the real start of the
// current block and «Empieza a las» before the start.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: () => {
    throw new Error("NEXT_REDIRECT");
  },
  useRouter: () => ({ refresh: vi.fn() }),
  unstable_rethrow: () => {},
}));
import { LiveFollow } from "@/components/live/live-follow";
import {
  MeetingHeading,
  meetingState,
} from "@/components/meeting/meeting-heading";
import { loadMeetingNav } from "@/lib/meeting-nav";
import { integranteView } from "@/lib/live/now-next";
import { liveSnapshot } from "@/lib/live/model";

const uid = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ID = uid(1);
const tz = "America/Argentina/Buenos_Aires";
const block = (
  n: number,
  name: string,
  status: string,
  planned: string,
  actual: string | null,
) => ({
  id: uid(n),
  name,
  durationSeconds: 600,
  plannedStart: planned,
  actualStart: actual,
  actualEnd: null,
  status,
});
// Planned 13:00Z (10:00 in Buenos Aires); really started at 13:01Z (10:01).
const running = (canOperate: boolean, blocks?: unknown[]) =>
  liveSnapshot.parse({
    meetingId: ID,
    title: "Domingo",
    revisionId: uid(2),
    timezone: tz,
    version: 3,
    canOperate,
    startedAt: "2099-11-01T13:01:00Z",
    closedAt: null,
    serverNow: "2099-11-01T13:05:00Z",
    status: "running",
    activeBlockId: uid(10),
    blocks: blocks ?? [
      block(
        10,
        "Prueba de sonido",
        "running",
        "2099-11-01T13:00:00Z",
        "2099-11-01T13:01:00Z",
      ),
      block(11, "Bienvenida", "pending", "2099-11-01T13:10:00Z", null),
      block(12, "Oración", "pending", "2099-11-01T13:20:00Z", null),
    ],
  });
const ready = (canOperate: boolean) =>
  liveSnapshot.parse({
    ...running(canOperate),
    status: "ready",
    activeBlockId: null,
    startedAt: null,
    blocks: [
      block(10, "Prueba de sonido", "pending", "2099-11-01T13:00:00Z", null),
      block(11, "Bienvenida", "pending", "2099-11-01T13:10:00Z", null),
    ],
  });
const mine = { blockIds: [], fullName: null };
const html = (snapshot: ReturnType<typeof running>) =>
  renderToStaticMarkup(
    createElement(LiveFollow, {
      meetingId: ID,
      view: integranteView(snapshot, mine),
      finished: false,
      closedAt: null,
      timezone: tz,
      songs: [],
      showSummary: false,
    }),
  );
const text = (markup: string) =>
  markup
    .replace(/<[^>]+>/g, "|")
    .replace(/\|+/g, "|")
    .replace(/&gt;/g, ">");

describe("1. the heading says «En curso» while the live runs", () => {
  const nav = {
    title: "Domingo",
    date: "2026-12-13",
    time: "10:00",
    status: "published",
    published: true,
  };
  it("says «En curso» when the live session is running", () => {
    expect(meetingState({ ...nav, liveRunning: true })).toEqual({
      label: "En curso",
      tone: "ok",
    });
    expect(
      renderToStaticMarkup(
        createElement(MeetingHeading, { nav: { ...nav, liveRunning: true } }),
      ),
    ).toContain("En curso");
  });
  it("keeps «Publicada» when no live session is running", () => {
    expect(meetingState(nav).label).toBe("Publicada");
    expect(meetingState({ ...nav, liveRunning: false }).label).toBe(
      "Publicada",
    );
    expect(
      renderToStaticMarkup(createElement(MeetingHeading, { nav })),
    ).toContain("Publicada");
  });
  it("keeps «Finalizada» even if a stale flag says it is running", () => {
    expect(
      meetingState({ ...nav, status: "finished", liveRunning: true }).label,
    ).toBe("Finalizada");
  });
  describe("loadMeetingNav reads the live state it already has a table for", () => {
    beforeEach(() => m.access.mockReset());
    const access = (live: { status: string } | null) => {
      const from = vi.fn((table: string) => {
        const data =
          table === "meeting_live_state"
            ? live
            : {
                org_id: uid(9),
                title: "Domingo",
                date: "2026-12-13",
                status: "published",
                published_revision_id: uid(3),
                start_local_time: "10:00:00",
              };
        const chain: Record<string, unknown> = {};
        chain.select = () => chain;
        chain.eq = () => chain;
        chain.maybeSingle = async () => ({ data, error: null });
        return chain;
      });
      return {
        state: "approved",
        orgId: uid(9),
        client: {
          from,
          rpc: vi.fn(async (name: string) => ({
            data: name === "team_note_editor_teams" ? [] : false,
            error: null,
          })),
        },
      };
    };
    it("running -> liveRunning", async () => {
      m.access.mockResolvedValue(access({ status: "running" }));
      const out = await loadMeetingNav(uid(21));
      expect(out.kind === "loaded" && out.data.liveRunning).toBe(true);
    });
    it("no live row or interrupted -> not running", async () => {
      m.access.mockResolvedValue(access(null));
      const none = await loadMeetingNav(uid(22));
      expect(none.kind === "loaded" && none.data.liveRunning).toBe(false);
      m.access.mockResolvedValue(access({ status: "interrupted" }));
      const stopped = await loadMeetingNav(uid(23));
      expect(stopped.kind === "loaded" && stopped.data.liveRunning).toBe(false);
    });
  });
});

describe("2. the link depends on the permission to operate", () => {
  it("«Abrir el control ›» when the viewer can operate", () => {
    const out = html(running(true));
    expect(out).toContain(`href="/en-vivo/${ID}"`);
    expect(text(out)).toContain("Abrir el control ›");
    expect(out).not.toContain("Pantalla completa");
    expect(out).not.toContain("Abrir en vivo");
  });
  it("«Pantalla completa ›» otherwise, same href", () => {
    const out = html(running(false));
    expect(out).toContain(`href="/en-vivo/${ID}"`);
    expect(text(out)).toContain("Pantalla completa ›");
    expect(out).not.toContain("Abrir el control");
  });
});

describe("3. «Sigue» names the next block with its recalculated start", () => {
  it("running: «Sigue: Bienvenida · 10:11»", () => {
    expect(text(html(running(false)))).toContain("Sigue:| Bienvenida · 10:11");
  });
  it("before the start: «Primero: …» with the planned time", () => {
    expect(text(html(ready(true)))).toContain(
      "Primero:| Prueba de sonido · 10:00",
    );
  });
  it("before the start, a single block is «Primero» (ready, no active block)", () => {
    const single = liveSnapshot.parse({
      ...ready(true),
      blocks: [
        block(10, "Ensayo corto", "pending", "2099-11-01T13:00:00Z", null),
      ],
    });
    expect(text(html(single))).toContain("Primero:| Ensayo corto · 10:00");
  });
  it("before the start, an activeBlockId on the first block still gives «Primero»", () => {
    const active = liveSnapshot.parse({
      ...ready(true),
      activeBlockId: uid(10),
    });
    expect(text(html(active))).toContain("Primero:| Prueba de sonido · 10:00");
  });
  it("is left out when there is no next block", () => {
    const last = running(false, [
      block(
        10,
        "Prueba de sonido",
        "running",
        "2099-11-01T13:00:00Z",
        "2099-11-01T13:01:00Z",
      ),
    ]);
    expect(html(last)).not.toContain("Sigue");
    expect(html(last)).not.toContain("Primero");
  });
});

describe("4. «Empezó HH:MM · quedan N min» is one small muted line", () => {
  it("combines the real start and the minutes left", () => {
    const out = html(running(false));
    expect(text(out)).toContain("Empezó 10:01 · quedan 6 min");
    expect(out).toMatch(/<p class="follow-left muted">Empezó 10:01/);
  });
});

describe("5. the current block shows its real start in the program", () => {
  it("real 10:01 for the current one, recalculated times for the rest", () => {
    const view = integranteView(running(false), mine);
    const clock = (at: number) =>
      new Intl.DateTimeFormat("es-AR", {
        timeZone: tz,
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(at);
    expect(view.program.map((r) => [r.name, clock(r.at)])).toEqual([
      ["Prueba de sonido", "10:01"],
      ["Bienvenida", "10:11"],
      ["Oración", "10:21"],
    ]);
    const program = html(running(false)).split("follow-program")[1];
    expect(program).toContain("<time>10:01</time>");
    expect(program).not.toContain("<time>10:00</time>");
  });
});

describe("6. before the start the card says when it begins", () => {
  it("«Empieza a las 10:00» under «Todavía no empezó»", () => {
    const out = text(html(ready(true)));
    expect(out).toContain("Todavía no empezó");
    expect(out).toContain("Empieza a las 10:00");
  });
  it("is not drawn once the live runs", () => {
    expect(html(running(false))).not.toContain("Empieza a las");
  });
});
