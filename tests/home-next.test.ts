import { describe, expect, it } from "vitest";
import { homeNextCard } from "../src/lib/home-next";

describe("home next meeting card", () => {
  it("says the meeting is in progress while live is running", () => {
    expect(
      homeNextCard({ status: "published", liveStatus: "running" }),
    ).toEqual({
      kicker: "Reunión en curso",
      state: "En curso",
      live: true,
    });
  });
  it("keeps the published label before the meeting starts", () => {
    expect(homeNextCard({ status: "published", liveStatus: null })).toEqual({
      kicker: "Próxima reunión",
      state: "Publicada",
      live: false,
    });
  });
  it("keeps the draft label for drafts", () => {
    expect(homeNextCard({ status: "draft", liveStatus: null }).state).toBe(
      "Borrador",
    );
  });
  it("does not report a finished live session as in progress", () => {
    expect(
      homeNextCard({ status: "published", liveStatus: "finished" }).live,
    ).toBe(false);
  });
});
