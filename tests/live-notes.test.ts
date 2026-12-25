// Indications during the live: the general one, the reader's team's and the
// ones of each part stay on screen while the activity runs (DECISIONS,
// «Indicaciones por área»), and «Te toca» covers the activity in progress.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
import { LiveFollow } from "@/components/live/live-follow";
import { liveNotes, notesByTeam } from "@/lib/live/live-notes";
import { liveSnapshot } from "@/lib/live/model";
import { integranteView } from "@/lib/live/now-next";

const uid = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const tz = "America/Argentina/Buenos_Aires";
const part = (n: number, title: string, status: string, notes = {}) => ({
  id: uid(n),
  title,
  durationSeconds: 300,
  status,
  actualStart: null,
  actualEnd: null,
  personName: null,
  note: null,
  areaNotes: notes,
});
const block = (n: number, name: string, status: string, extra = {}) => ({
  id: uid(n),
  name,
  durationSeconds: 600,
  plannedStart: `2099-11-01T13:${n - 10}0:00Z`,
  actualStart: status === "running" ? "2099-11-01T13:00:00Z" : null,
  actualEnd: null,
  status,
  ...extra,
});
const people = (role: string) => [
  { name: "Luis Pérez", team: "Sonido", role },
  { name: null, team: "Sonido", role: "Monitores" },
];
const snapshot = () =>
  liveSnapshot.parse({
    meetingId: uid(1),
    title: "Domingo",
    revisionId: uid(2),
    timezone: tz,
    version: 3,
    canOperate: false,
    startedAt: "2099-11-01T13:00:00Z",
    closedAt: null,
    serverNow: "2099-11-01T13:05:00Z",
    status: "running",
    activeBlockId: uid(10),
    blocks: [
      block(10, "Predicación", "running", {
        liveNote: "Pasar a la oración sin cortar",
        areaIndications: [{ team: "Sonido", body: "Canal 5 abierto" }],
        people: people("Operador FOH"),
        parts: [
          part(20, "Lectura", "finished", { [uid(9)]: "Ya pasó" }),
          part(21, "Mensaje", "running", { [uid(9)]: "Headset" }),
          part(22, "Oración", "pending", { [uid(9)]: "Bajar ambientales" }),
        ],
      }),
      block(11, "Anuncios", "pending"),
      block(12, "Cierre", "pending", {
        liveNote: "Cerrar en punto",
        people: people("Asistente"),
      }),
    ],
  });
const html = (
  blockIds: string[],
  teamNames: Record<string, string> | null = null,
) =>
  renderToStaticMarkup(
    createElement(LiveFollow, {
      meetingId: uid(1),
      view: integranteView(
        snapshot(),
        { blockIds, fullName: "Luis Pérez" },
        undefined,
        teamNames,
      ),
      finished: false,
      closedAt: null,
      timezone: tz,
      songs: [],
      showSummary: false,
    }),
  );
const section = (markup: string, label: string) =>
  markup.match(
    new RegExp(`<section[^>]*aria-label="${label}"[\\s\\S]*?</section>`),
  )?.[0] ?? "";

describe("liveNotes", () => {
  it("gathers the general, the team's and the unfinished parts' notes", () => {
    expect(
      liveNotes(snapshot().blocks[0]).map((n) => [n.label, n.text]),
    ).toEqual([
      ["General", "Pasar a la oración sin cortar"],
      ["Sonido", "Canal 5 abierto"],
      ["Mensaje", "Headset"],
      ["Oración", "Bajar ambientales"],
    ]);
  });
  it("is empty for an activity without indications", () => {
    expect(liveNotes(snapshot().blocks[1])).toEqual([]);
  });
});

describe("En vivo tab", () => {
  it("keeps the indications on screen while the activity runs", () => {
    const now = section(html([]), "Ahora");
    for (const text of ["sin cortar", "Canal 5", "Headset", "ambientales"])
      expect(now).toContain(text);
    expect(now).not.toContain("Ya pasó");
  });
  it("says «te toca» with the role when the running activity is theirs", () => {
    const now = section(html([uid(10), uid(12)]), "Ahora");
    expect(now).toContain("Ahora · Te toca");
    expect(now).toContain("Operador FOH");
  });
  it("does not say it when the running activity is someone else's", () => {
    const now = section(html([uid(12)]), "Ahora");
    expect(now).not.toContain("Te toca");
    expect(now).not.toContain("Operador FOH");
  });
  it("still announces the next turn, with its own indications", () => {
    const turn = section(html([uid(10), uid(12)]), "Te toca");
    expect(turn).toContain("Cierre");
    expect(turn).toContain("Cerrar en punto");
  });
});

describe("who plans receives every team's indications", () => {
  const names = { [uid(9)]: "Multimedia" };

  it("gathers them under each team, saying the part", () => {
    const { shared, teams } = notesByTeam(snapshot().blocks[0], names);
    expect(shared.map((n) => n.label)).toEqual(["General"]);
    expect(
      teams.map((t) => [t.team, t.notes.map((n) => [n.part, n.text])]),
    ).toEqual([
      [
        "Multimedia",
        [
          ["Mensaje", "Headset"],
          ["Oración", "Bajar ambientales"],
        ],
      ],
      ["Sonido", [[null, "Canal 5 abierto"]]],
    ]);
  });
  it("joins a team's activity and part notes, and names an unknown team", () => {
    const of = (map: Record<string, string>) =>
      notesByTeam(snapshot().blocks[0], map).teams.map((t) => [
        t.team,
        t.notes.length,
      ]);
    expect(of({ [uid(9)]: "Sonido" })).toEqual([["Sonido", 3]]);
    expect(of({})).toEqual([
      ["Otro equipo", 2],
      ["Sonido", 1],
    ]);
  });
  it("folds them after the control, with the general one in sight", () => {
    const now = section(html([], names), "Ahora");
    const fold = now.indexOf("<details");
    expect(now).toContain("Indicaciones por equipo · 3");
    expect(now).not.toContain("<details open");
    expect(now.indexOf("sin cortar")).toBeLessThan(fold);
    expect(now.indexOf("/en-vivo/")).toBeLessThan(fold);
    expect(now.indexOf("Headset")).toBeGreaterThan(fold);
  });
  it("keeps them open for who serves, and with a single team", () => {
    expect(html([uid(10)])).not.toContain("Indicaciones por equipo");
    const one = section(html([], { [uid(9)]: "Sonido" }), "Ahora");
    expect(one).not.toContain("Indicaciones por equipo");
    expect(one).toContain("Headset");
  });
});

describe("full screen", () => {
  const src = readFileSync("src/components/live/live-console.tsx", "utf8");
  it("shows the running activity's notes to who does not operate", () => {
    const now = src.slice(0, src.indexOf('aria-label="Próxima actividad"'));
    expect(now).toContain("!snapshot.canOperate && <LiveNotes block={active}");
  });
  it("keeps the stage view note for operators only", () => {
    const stage = readFileSync(
      "src/components/live/live-stage-view.tsx",
      "utf8",
    );
    expect(stage).toMatch(
      /snapshot\.canOperate &&\s+stageNextNote\(menu, next\) &&/,
    );
  });
});
