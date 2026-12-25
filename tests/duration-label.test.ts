import { expect, it } from "vitest";
import { durationLabel } from "@/lib/reports";
import { readAppCss } from "./helpers/app-css";

it("an hour or more is said in hours, never «100 min»", () => {
  expect(durationLabel(0)).toBe("0 min");
  expect(durationLabel(-7)).toBe("7 min");
  expect(durationLabel(100)).toBe("1 h 40 min");
});

it("long spans read as hours and days instead of raw minutes", () => {
  expect(durationLabel(180)).toBe("3 h");
  expect(durationLabel(200)).toBe("3 h 20 min");
  expect(durationLabel(2880)).toBe("2 d");
  expect(durationLabel(7778)).toBe("5 d 9 h");
});

it("catalog rows keep version and field count on one line", () => {
  const css = readAppCss();
  expect(css).toMatch(/\.catalog-details > summary \{[^}]*flex-wrap: nowrap/);
  expect(css).toMatch(
    /\.catalog-details > summary > \.muted \{[^}]*white-space: nowrap/,
  );
});
