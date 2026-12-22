import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  bottomInsetFromBars,
  decideMenuPlacement,
  horizontalShift,
} from "@/lib/menu-placement";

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

describe("bottomInsetFromBars", () => {
  it("takes the tallest fixed bar covering the bottom", () => {
    // bottom nav 64 px, editor action bar 120 px, viewport 800.
    expect(
      bottomInsetFromBars(800, [
        { top: 736, height: 64 },
        { top: 680, height: 120 },
      ]),
    ).toBe(120);
    expect(bottomInsetFromBars(800, [])).toBe(0);
    expect(bottomInsetFromBars(800, [{ top: 900, height: 64 }])).toBe(0);
  });
  it("ignores a bar hidden with display:none, whose rect is all zeros", () => {
    // Desktop: .bottom-nav is display:none; the editor action bar is visible.
    expect(
      bottomInsetFromBars(800, [
        { top: 0, height: 0 },
        { top: 680, height: 120 },
      ]),
    ).toBe(120);
    expect(bottomInsetFromBars(800, [{ top: 0, height: 0 }])).toBe(0);
  });
  it("lets a menu near the bottom of a desktop page still open downward", () => {
    const inset = bottomInsetFromBars(800, [{ top: 0, height: 0 }]);
    expect(
      decideMenuPlacement({
        triggerTop: 60,
        triggerBottom: 100,
        panelHeight: 200,
        viewportHeight: 800,
        topInset: 56,
        bottomInset: inset,
        gap: 8,
      }),
    ).toBe("down");
  });
  it("menu-dismiss measures the bottom bar and has a single toggle handler", () => {
    const source = readFileSync("src/components/menu-dismiss.tsx", "utf8");
    expect(source).toMatch(/BOTTOM_BARS = "\.bottom-nav"/);
    expect(source.match(/const onToggle/g)).toHaveLength(1);
    expect(source.indexOf("place(menu)")).toBeLessThan(
      source.indexOf('type: "menu-open"'),
    );
  });
});

// 03/12/2026: the «···» panel in Cronograma ran past a 360 px screen.
describe("horizontalShift", () => {
  const input = { viewportWidth: 360, margin: 8 };

  it("does not move a panel that fits", () => {
    expect(horizontalShift({ ...input, left: 100, right: 320 })).toBe(0);
  });

  it("pulls a panel cut on the right back inside", () => {
    expect(horizontalShift({ ...input, left: 191, right: 393 })).toBe(-41);
  });

  it("pushes a panel cut on the left back inside", () => {
    expect(horizontalShift({ ...input, left: -30, right: 172 })).toBe(38);
  });
});

// Same audit: two more things widened the page when opened.
describe("open disclosures stay inside the screen", () => {
  const css = readFileSync("src/app/globals.css", "utf8");

  it("lets a long button inside a disclosure wrap", () => {
    expect(css).toMatch(
      /details > form \.button \{[^}]*white-space: normal;[^}]*max-width: 100%;/,
    );
  });

  it("keeps the selects under «Avanzado» within their column", () => {
    expect(css).toMatch(
      /\.personas-advanced select \{[^}]*width: 100%;[^}]*min-width: 0;/,
    );
  });
});
