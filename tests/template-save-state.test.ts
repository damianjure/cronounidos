import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { templateSaveState } from "@/lib/editor/template-save";

const PANEL = readFileSync("src/components/editor/detail-panel.tsx", "utf8");

describe("templateSaveState", () => {
  it("idle -> saving on the first tap, which starts the call", () => {
    expect(templateSaveState({ status: "idle" }, { type: "tap" })).toEqual({
      state: { status: "saving" },
      startCall: true,
    });
  });

  it("a second tap while saving does not start another call", () => {
    const next = templateSaveState({ status: "saving" }, { type: "tap" });
    expect(next.state).toEqual({ status: "saving" });
    expect(next.startCall).toBe(false);
  });

  it("saving -> saved or error keeps the message for the in-sheet notice", () => {
    expect(
      templateSaveState(
        { status: "saving" },
        { type: "done", ok: true, message: "Plantilla guardada" },
      ).state,
    ).toEqual({ status: "saved", message: "Plantilla guardada" });
    expect(
      templateSaveState(
        { status: "saving" },
        { type: "done", ok: false, message: "No se pudo guardar" },
      ).state,
    ).toEqual({ status: "error", message: "No se pudo guardar" });
  });

  it("after saved or error a new tap starts a new call", () => {
    for (const status of ["saved", "error"] as const) {
      const next = templateSaveState({ status, message: "x" }, { type: "tap" });
      expect(next).toEqual({ state: { status: "saving" }, startCall: true });
    }
  });

  it("a result that arrives without a call in flight changes nothing", () => {
    const next = templateSaveState(
      { status: "idle" },
      { type: "done", ok: true, message: "x" },
    );
    expect(next.state).toEqual({ status: "idle" });
  });

  it("reset (another block is selected) goes back to idle", () => {
    expect(
      templateSaveState({ status: "saved", message: "x" }, { type: "reset" })
        .state,
    ).toEqual({ status: "idle" });
  });
});

describe("detail panel: template notice", () => {
  it("shows the result inside the sheet with .notice and role=status", () => {
    expect(PANEL).toMatch(
      /"notice error" : "notice"[\s\S]{0,80}role="status"[\s\S]{0,40}templateState\.message/,
    );
    expect(PANEL).toContain("templateState.message");
  });

  it("drives the tap through templateSaveState and blocks it while saving", () => {
    expect(PANEL).toMatch(/templateSaveState\(/);
    expect(PANEL).toMatch(
      /disabled=\{busy \|\| templateState\.status === "saving"\}/,
    );
  });
});
