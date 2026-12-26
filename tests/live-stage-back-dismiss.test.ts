import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  backDismissReducer,
  type BackDismissState,
} from "@/components/ui/use-back-dismiss";

// F7-12 / F9-12. No DOM test environment: the stage view reuses the dialog
// back-dismiss machine, pinned here by its transitions and on the source.
const src = [
  "src/components/live/live-console.tsx",
  "src/components/live/use-stage-view.ts",
  "src/components/live/live-stage-view.tsx",
]
  .map((file) => readFileSync(file, "utf8"))
  .join("\n");
const closed: BackDismissState = { open: false, entry: "none" };

describe("la vista escenario reusa useBackDismiss", () => {
  it("el fuente conecta el estado del escenario con el hook y su cierre", () => {
    expect(src).toContain(
      'import { useBackDismiss } from "@/components/ui/use-back-dismiss";',
    );
    expect(src).toMatch(/useBackDismiss\(\s*stage,\s*closeStage\s*\)/);
  });

  it("no maneja el historial por su cuenta ni reimplementa el reducer", () => {
    expect(src).not.toMatch(/history\.(back|pushState|replaceState)/);
    expect(src).not.toContain("popstate");
    expect(src).not.toContain("backDismissReducer");
  });

  it("salir de pantalla completa no cuenta como cierre", () => {
    expect(src).not.toContain("fullscreenchange");
  });
});

describe("transiciones de la vista escenario", () => {
  it("abrir empuja una entrada y el atrás la cierra sin salir de la pantalla", () => {
    const opened = backDismissReducer(closed, "open");
    expect(opened.effects).toEqual(["push"]);
    const popped = backDismissReducer(opened.state, "popstate");
    expect(popped.effects).toEqual(["dismiss"]);
    expect(popped.state).toEqual(closed);
  });

  it("cerrar con el botón propio retira la entrada: un solo back, sin huérfanas", () => {
    const opened = backDismissReducer(closed, "open").state;
    const out = backDismissReducer(opened, "close-cancel");
    expect(out.effects).toEqual(["back"]);
    // El popstate que provoca ese back no vuelve a descartar nada.
    expect(backDismissReducer(out.state, "popstate").effects).toEqual([]);
  });

  it("el escenario nunca confirma: no se marca consumida ni se usa replaceState", () => {
    expect(src).not.toContain("confirmed(");
  });
});
