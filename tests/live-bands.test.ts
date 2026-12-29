import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StageMessage } from "@/components/live/stage-message";
import { readAppCss } from "./helpers/app-css";
import { cssValue, resolveDesignTokens } from "./helpers/css-rules";

// En vivo and Escenario as bands of the team's colour (owner, 28/12/2026).
const css = readAppCss();
const tokens = readFileSync("src/app/tokens.css", "utf8");

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
const night = (name: string) =>
  tokens
    .slice(tokens.indexOf("\n.dark {"))
    .match(new RegExp(`--${name}: (#[0-9a-f]{6})`))![1]!;

describe("the bands of En vivo", () => {
  it("every team colour, and the grey of no team, reads white on it", () => {
    const solids = [
      ...tokens.matchAll(/--team-(?:\d|none)-solid: (#[0-9a-f]{6})/g),
    ];
    expect(solids.length).toBeGreaterThanOrEqual(9);
    for (const [rule, hex] of solids)
      expect(contrast(hex, "#ffffff"), rule).toBeGreaterThanOrEqual(4.5);
  });

  // Owner, 29/12/2026: only «Ahora» is filled, and nothing dazzles the room.
  // A band is dark unless it is named here, so a new one is born dark.
  const FILLED = ".live-band:is(.live-now, .follow-now, .follow-turn)";
  it("a band is dark, with its team's colour on the edge; «Ahora» is filled", () => {
    expect(cssValue(".live-band", "background")).toBe("var(--panel)");
    expect(cssValue(".live-band", "color")).toBe("var(--text)");
    expect(cssValue(".live-band", "box-shadow")).toBe("inset 8px 0 0 var(--k)");
    expect(cssValue(FILLED, "background")).toBe("var(--k-solid)");
    expect(cssValue(FILLED, "color")).toBe("var(--on-solid)");
    // Same weight as the rule that hands down the band's text color: it has to
    // come after it, or «Sigue · 10:20» loses the team's color.
    const tag = css.indexOf(
      ".live-stage .live-next > .live-tag, .live-stage .live-message > .live-tag { color: var(--k); }",
    );
    const inherit = css.indexOf(".main .live-band :is(h2, h3, p");
    expect(inherit).toBeGreaterThan(-1);
    expect(tag).toBeGreaterThan(inherit);
    // «Sigue» and «Después» never paint themselves back.
    expect(css).not.toMatch(
      /\.live-(?:next|line|after)(?![\w-])[^{},]*\{[^}]*background: (?:var\(--(?:k-solid|on-solid)\)|color-mix)/,
    );
  });

  it("what is not «Ahora» gives almost no light, and reads well", () => {
    for (const surface of ["panel", "bg", "wash"]) {
      expect(luminance(night(surface)), surface).toBeLessThan(0.06);
      expect(contrast(night("text"), night(surface)), surface).toBeGreaterThan(
        7,
      );
    }
  });

  it("the boxes inside a dark band are seen, one step darker", () => {
    const box = ".live-band:is(.live-next, .live-line) .live-file";
    expect(cssValue(box, "background")).toBe("var(--bg)");
    expect(cssValue(box, "border-color")).toBe("var(--control)");
  });

  // White, it was the brightest thing on the stage. The tokens change, not the
  // button, so its busy and disabled states follow.
  it("the main button of the live bar is dark in every state", () => {
    const bar = ".live-actionbar-dark";
    expect(cssValue(bar, "--primary-bg")).toBe("var(--wash)");
    expect(cssValue(bar, "--primary-text")).toBe("var(--text)");
    expect(cssValue(`${bar} .button-primary`, "border")).toBe(
      "1px solid var(--control)",
    );
    for (const file of ["live-action-bar", "live-console"]) {
      const source = readFileSync(`src/components/live/${file}.tsx`, "utf8");
      expect(source, file).toContain('"live-actionbar live-actionbar-dark"');
      expect(source, file).not.toContain('"live-actionbar"');
    }
  });

  // The setlist and a new meeting share the bar, on a light page: grey, their
  // main button looked switched off (found 29/12/2026).
  it("the same bar outside the live screens keeps the app's main button", () => {
    expect(cssValue(".live-actionbar", "--primary-bg")).toBeUndefined();
    expect(cssValue(".live-actionbar", "--primary-text")).toBeUndefined();
    expect(cssValue(".live-actionbar .button-primary", "border")).toBe(
      undefined,
    );
    for (const file of [
      "src/app/(interno)/repertorio/[id]/page.tsx",
      "src/components/editor/creation-check.tsx",
    ]) {
      const source = readFileSync(file, "utf8");
      expect(source, file).toContain("live-actionbar ");
      expect(source, file).not.toContain("live-actionbar-dark");
    }
  });

  it("the team's colour wins over the band's own default", () => {
    // Zero specificity: with a plain class every band would be grey.
    expect(css).toMatch(/:where\(\.live-band\) \{ --k:/);
    expect(css).not.toMatch(/\n\.live-band \{ --k:/);
  });

  it("shows the time left at 64 px or more on a 360 px phone", () => {
    const size = resolveDesignTokens(
      cssValue(".live-timer", "font-size") ?? "",
    );
    const [, min, vw] = size.match(/clamp\(([\d.]+)rem, ([\d.]+)vw/)!;
    expect(Math.max(Number(min) * 16, Number(vw) * 3.6)).toBeGreaterThanOrEqual(
      64,
    );
  });

  // Owner, 29/12/2026: the three things that were still white on the stage.
  const CLOCK = ".live-now[data-overtime] :is(.live-timer, .live-stage-timer)";
  const LATE =
    '.live-stage-status:is([data-state="late"], [data-state="over"], [data-state="overtime"])';
  it("over time or late, the mark is light red on black, on any team's colour", () => {
    for (const mark of [CLOCK, LATE]) {
      expect(cssValue(mark, "background"), mark).toBe("var(--bg)");
      expect(cssValue(mark, "color"), mark).toBe("var(--status-red)");
    }
    expect(contrast(night("status-red"), night("bg"))).toBeGreaterThan(7);
  });

  it("the message to the room is a dark band with its own yellow edge", () => {
    expect(cssValue(".live-message", "--k")).toBe("var(--status-yellow)");
    for (const property of ["background", "color", "box-shadow"])
      expect(cssValue(".live-message", property), property).toBeUndefined();
    // Its label takes the colour in the rule pinned above.
    expect(contrast(night("status-yellow"), night("panel"))).toBeGreaterThan(7);
  });

  it("nothing in the bands is filled with white but their small buttons", () => {
    const sheet = readFileSync("src/app/styles/22-live-bands.css", "utf8");
    const white = [...sheet.matchAll(/^\s*([^{}@/]+)\{([^}]*)\}/gm)]
      .filter(([, , body]) => /background: var\(--on-solid\)/.test(body!))
      .map(([, selector]) => selector!.trim());
    expect(white).toEqual([".live-band .button"]);
  });

  it("the numbers and letters use the rounded face", () => {
    expect(css).toMatch(
      /\.live-timer, \.live-stage-timer \{[^}]*font-family: var\(--font-live\)/,
    );
  });

  // Owner, 28/12/2026: on the stage «Sigue» is always seen whole.
  it("the stage never cuts what comes next, and a phone lying down shows it beside", () => {
    expect(css).toMatch(/\.live-stage > \* \{ flex-shrink: 0; \}/);
    for (const token of ["timer", "hero", "now"])
      expect(tokens).toMatch(
        new RegExp(`--text-live-stage-${token}: clamp\\([^;]*dvh`),
      );
    const lying = css
      .split("@media (orientation: landscape) and (max-height: 500px)")[1]!
      .split("\n}")[0]!;
    expect(lying).toMatch(/\.live-stage\[open\] \{ display: grid;/);
    expect(lying).toMatch(
      /\.live-band:not\(\.live-now, \.live-message\) \{ grid-column: 2;/,
    );
  });

  // Lying down «Sigue» covered it: the rule looked for a class it did not wear.
  it("lying down, the message to the room has a row of its own", () => {
    const lying = css.split(
      "@media (orientation: landscape) and (max-height: 500px)",
    )[1]!;
    expect(lying).toMatch(
      /\.live-stage > :is\(\.live-stage-top, \.live-message, \.live-stage-actions\) \{ grid-column: 1 \/ -1; \}/,
    );
    const bands = lying.indexOf(".live-stage > .live-band { grid-row: 3; }");
    const message = lying.indexOf(".live-stage > .live-message { grid-row: 2;");
    expect(bands).toBeGreaterThan(-1);
    // Same weight: the message has to come after.
    expect(message).toBeGreaterThan(bands);
    const html = renderToStaticMarkup(
      createElement(StageMessage, { body: "Ir cerrando" }),
    );
    expect(html).toContain('class="live-band live-message"');
    expect(html).not.toContain("data-long");
  });

  // Owner, 29/12/2026: two points smaller than it was, on every screen.
  it("the message to the room starts at 34 px, still bigger than what is on", () => {
    expect(resolveDesignTokens("var(--text-live-stage-message)")).toBe(
      "clamp(2.125rem, 8vw - 0.125rem, 5.375rem)",
    );
    const now = resolveDesignTokens("var(--text-live-stage-now)");
    expect(Number(now.match(/clamp\(([\d.]+)rem/)![1])).toBeLessThan(2.125);
  });

  // 80 letters are allowed: they pushed the next button off the screen.
  it("a long message leaves room, and the stage's bar never leaves the screen", () => {
    const html = renderToStaticMarkup(
      createElement(StageMessage, { body: "a".repeat(80) }),
    );
    expect(html).toContain('data-long="true"');
    expect(
      cssValue(
        ".live-stage .live-message[data-long] > .live-stage-message-text",
        "font-size",
      ),
    ).toBe("var(--text-xl)");
    expect(css).toMatch(
      /\.live-stage-actions \{ position: sticky; bottom: 0; [^}]*background: var\(--bg\)/,
    );
  });

  // Lying down, the live menu went past the screen and its first row was lost.
  it("a menu never grows past the screen", () => {
    expect(css).toMatch(
      /\.menu-content \{ max-height: var\(--radix-dropdown-menu-content-available-height\); overflow-y: auto;/,
    );
  });
});
