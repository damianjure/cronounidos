import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decideMenuPlacement } from "@/lib/menu-placement";

const base = {
  triggerTop: 100,
  triggerBottom: 144,
  panelHeight: 200,
  viewportHeight: 700,
  topInset: 56,
  bottomInset: 57,
  gap: 8,
};

describe("decideMenuPlacement", () => {
  it("opens down when the panel fits above the bottom bar", () => {
    expect(decideMenuPlacement(base)).toBe("down");
  });

  it("opens up when it does not fit below but fits above", () => {
    expect(
      decideMenuPlacement({ ...base, triggerTop: 560, triggerBottom: 604 }),
    ).toBe("up");
  });

  it("counts the bottom bar as occupied space", () => {
    // 700 - 144 = 556 free to the viewport edge, but only 499 above the bar.
    expect(
      decideMenuPlacement({
        ...base,
        triggerBottom: 500,
        triggerTop: 456,
        panelHeight: 200,
      }),
    ).toBe("up");
  });

  it("picks the side with more room when neither fits", () => {
    expect(
      decideMenuPlacement({
        ...base,
        panelHeight: 900,
        triggerTop: 400,
        triggerBottom: 444,
      }),
    ).toBe("up");
    expect(
      decideMenuPlacement({
        ...base,
        panelHeight: 900,
        triggerTop: 100,
        triggerBottom: 144,
      }),
    ).toBe("down");
  });

  it("works with large text (taller panel)", () => {
    expect(
      decideMenuPlacement({
        ...base,
        panelHeight: 360,
        triggerTop: 500,
        triggerBottom: 544,
      }),
    ).toBe("up");
  });
});

describe("wiring", () => {
  const dismiss = readFileSync("src/components/menu-dismiss.tsx", "utf8");
  const css = readFileSync("src/app/globals.css", "utf8");

  it("MenuDismiss places overflow menus on toggle using the pure function", () => {
    expect(dismiss).toMatch(/from "@\/lib\/menu-placement"/);
    expect(dismiss).toMatch(/addEventListener\("toggle"[\s\S]*true\)/);
    expect(dismiss).toMatch(/decideMenuPlacement\(/);
    expect(dismiss).toMatch(/\.bottom-nav/);
    expect(dismiss).toMatch(/data-placement/);
  });

  it("CSS opens the panel upwards for data-placement=up", () => {
    expect(css).toMatch(
      /\.overflow-menu\[data-placement="up"\] > \.overflow-menu-panel\s*\{[^}]*bottom:\s*100%/,
    );
  });
});
