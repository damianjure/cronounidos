import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { liveMenu } from "@/lib/live/menu";
import { stageNextNote } from "@/lib/live/stage-note";

// Decision 09/12/2026 (opción 8): «Sigue» on the stage view shows the next
// activity's note, the same text behind «Ver indicación del bloque».
const menu = liveMenu({
  canLead: false,
  holdsControl: true,
  canRequestInterruption: false,
  canClose: false,
  running: true,
  allDone: false,
});

describe("stageNextNote", () => {
  it("returns the note of the next activity when it has one", () => {
    expect(stageNextNote(menu, { liveNote: "  Entran con micrófono  " })).toBe(
      "Entran con micrófono",
    );
  });
  it("returns nothing when the next activity has no note", () => {
    expect(stageNextNote(menu, { liveNote: null })).toBeNull();
    expect(stageNextNote(menu, { liveNote: "   " })).toBeNull();
    expect(stageNextNote(menu, null)).toBeNull();
  });
  it("returns nothing to a role that cannot open «Ver indicación del bloque»", () => {
    const noAccess = {
      ...menu,
      everyone: menu.everyone.filter((a) => a !== "note"),
    };
    expect(stageNextNote(noAccess, { liveNote: "Secreto" })).toBeNull();
  });
});

describe("stage view markup", () => {
  const src = readFileSync("src/components/live/live-console.tsx", "utf8");
  const stage = src.slice(src.indexOf("{stage && ("));
  it("shows the note inside the «Sigue» card only", () => {
    const next = stage.slice(stage.indexOf('className="live-card live-next"'));
    expect(next).toContain("live-stage-next-note");
    expect(next).toContain("stageNextNote(menu, next)");
  });
  it("leaves «Ahora» as it was (no note there)", () => {
    const now = stage.slice(
      stage.indexOf('className="live-card live-now"'),
      stage.indexOf('className="live-card live-next"'),
    );
    expect(now).not.toContain("liveNote");
    expect(now).not.toContain("stage-next-note");
    expect(now).toContain("live-stage-timer");
    expect(now).toContain("{heading}");
  });
});
