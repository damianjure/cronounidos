import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ActivityCapsule,
  ActivityDot,
  TeamTonesProvider,
} from "@/components/activity-capsule";
import { SameDayRow } from "@/components/inicio/day-card";
import { TeamAvatar } from "@/components/team-avatar";
import { TeamDot } from "@/components/team-dot";

// One colour per team, the same on every screen (owner, 28/12/2026).
const draw = (
  el: ReturnType<typeof h>,
  tones: Record<string, number> | null = { musica: 6, sonido: 1 },
) =>
  renderToStaticMarkup(h(TeamTonesProvider, { tones, children: el } as never));
const toneOf = (html: string) => html.match(/data-team="([^"]*)"/)?.[1];

describe("a team's colour", () => {
  it("is the church's own, the same in the dot, the photo and the capsule", () => {
    expect(toneOf(draw(h(TeamDot, { team: "Música" })))).toBe("6");
    expect(
      toneOf(draw(h(TeamAvatar, { team: "Música", initials: "AF" }))),
    ).toBe("6");
    expect(
      toneOf(draw(h(ActivityDot, { name: "Apertura", teams: ["Música"] }))),
    ).toBe("6");
    expect(
      toneOf(
        draw(
          h(ActivityCapsule, {
            name: "Apertura",
            teams: ["Música"],
            seconds: 600,
          } as never),
        ),
      ),
    ).toBe("6");
  });
  it("is grey for a team without one, never another team's", () => {
    expect(toneOf(draw(h(TeamDot, { team: "Cocina" })))).toBe("none");
    expect(toneOf(draw(h(TeamDot, { team: null })))).toBe("none");
  });
  it("falls back to the usual names when it could not be read", () => {
    expect(toneOf(draw(h(TeamDot, { team: "Música" }), null))).toBe("2");
  });
  it("marks the reader's own post and stays out of what is read aloud", () => {
    const html = draw(h(TeamDot, { team: "Música", mine: true }));
    expect(html).toContain('data-mine="true"');
    expect(html).toContain('aria-hidden="true"');
  });
});

describe("another meeting of the same day", () => {
  const meeting = {
    id: "m2",
    title: "Ensayo ficticio",
    startsAt: "2099-01-04T22:00:00Z",
    turnStartsAt: null,
    date: "2099-01-04",
    post: "Cámara · Multimedia",
  };
  it("takes one line with its time, post and answer, and opens the answer", () => {
    const html = renderToStaticMarkup(
      h(SameDayRow, {
        meeting: { ...meeting, pending: true, status: "pending" },
      }),
    ).replaceAll("&amp;", "&");
    expect(html).toContain(">19:00</time>");
    expect(html.replace(/<[^>]+>/g, "")).toContain(
      "Ensayo ficticioCámara · Multimedia · Pendiente",
    );
    expect(html).toContain('href="/bandeja?tab=responder&meeting=m2"');
  });
  it("opens the meeting once it was answered", () => {
    const html = renderToStaticMarkup(
      h(SameDayRow, {
        meeting: { ...meeting, pending: false, status: "confirmed" },
      }),
    );
    expect(html).toContain('href="/cronograma/m2/ver?volver=inicio"');
  });
});

it("«¿Cerrar sin guardar?»: keeping the work is the main button", () => {
  const dialog = readFileSync("src/components/ui/confirm-dialog.tsx", "utf8");
  expect(dialog).toMatch(
    /<AlertDialog\.Cancel asChild>\s*<Button variant=\{options\?\.discards \? "default" : "outline"\}>/,
  );
  // Every place that asks it says so.
  for (const file of [
    "src/components/account-sheet.tsx",
    "src/components/side-form.tsx",
    "src/components/songs/song-sheet.tsx",
    "src/components/ui/use-guarded-stack.ts",
    "src/components/meeting/sheet-host.tsx",
    "src/components/editor/use-unsaved-changes.ts",
    "src/components/editor/use-new-meeting-back.ts",
  ])
    expect(readFileSync(file, "utf8"), file).toContain("discards: true");
});
