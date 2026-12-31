import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { REORDER, toMs } from "../src/lib/motion";

// The times the owner chose on 31/12/2026 (DESIGN.md › Movimiento).
const tokens = readFileSync("src/app/tokens.css", "utf8");
const live = tokens.match(
  /:root:has\(\[data-force-dark\]\) \{([^}]*--duration-press[^}]*)\}/,
)![1];
const value = (css: string, name: string) =>
  css.match(new RegExp(`${name}: ([^;]+);`))?.[1];

it.each([
  ["--duration-press", "80ms"],
  ["--duration-tab", "100ms"],
  ["--duration-switch", "100ms"],
  ["--duration-chevron", "70ms"],
  ["--duration-row", "310ms"],
  ["--duration-reveal", "90ms"],
  ["--duration-saved", "200ms"],
  ["--duration-fade", "150ms"],
  ["--duration-fold-out", "100ms"],
  ["--duration-sheet", "540ms"],
  ["--duration-sheet-out", "150ms"],
  ["--duration-dialog", "520ms"],
  ["--duration-dialog-out", "220ms"],
  ["--duration-menu", "310ms"],
  ["--duration-menu-out", "150ms"],
  ["--duration-toast", "290ms"],
  ["--duration-toast-out", "230ms"],
  ["--duration-tour", "250ms"],
  ["--duration-tour-out", "100ms"],
  ["--duration-arrival", "220ms"],
  ["--duration-skeleton", "290ms"],
  ["--cycle-progress", "1.3s"],
  ["--cycle-skeleton", "1.4s"],
  ["--cycle-spin", "500ms"],
])("%s is %s", (name, time) => {
  expect(value(tokens, name)).toBe(time);
});

it("reordering makes room in 110 ms", () => {
  expect(REORDER.duration).toBe(110);
});

it("En vivo opens and closes its windows and menus at once", () => {
  for (const what of ["sheet", "dialog", "menu"])
    for (const end of ["", "-out"])
      expect(value(live, `--duration-${what}${end}`)).toBe("0ms");
  expect(value(live, "--duration-press")).toBe("140ms");
});

it("reads a time as written and as the build shortens it", () => {
  expect(["150ms", ".15s", "0.15s", " 1.3s", "0ms", ""].map(toMs)).toEqual([
    150, 150, 150, 1300, 0, 0,
  ]);
});

it("no style sheet writes a time of its own", () => {
  // The sign-in is a scene of its own, and prints nothing for others to reuse.
  const loose = readdirSync("src/app/styles")
    .filter((file) => file !== "20-login.css")
    .flatMap(
      (file) =>
        readFileSync(`src/app/styles/${file}`, "utf8")
          .replace(/\/\*[\s\S]*?\*\//g, "")
          .match(
            /(?:transition|animation)[^;{}]*?\s[\d.]*[1-9]\d*m?s\b[^;{}]*/g,
          )
          ?.map((rule) => `${file}: ${rule}`) ?? [],
    );
  expect(loose).toEqual([
    // The pauses of the loading marks, a stop for good, and Sonner's shadow.
    expect.stringContaining("skeleton-appear"),
    expect.stringContaining("animation-duration: 1ms"),
    expect.stringContaining("brand-next"),
    expect.stringContaining("--duration-toast"),
  ]);
});

it("every sheet and dialog leaves the same way", () => {
  for (const file of [
    "ui/detail-sheet",
    "account-sheet",
    "team-request-form",
    "invitaciones/qr-invitation",
    "editor/block-picker",
  ])
    expect(readFileSync(`src/components/${file}.tsx`, "utf8")).toContain(
      "useLeaving(dialog);",
    );
  expect(
    readFileSync("src/components/confirmations/answer-button.tsx", "utf8"),
  ).toContain("leave(dialog.current);");
  for (const file of ["confirm-dialog", "reason-dialog"])
    expect(readFileSync(`src/components/ui/${file}.tsx`, "utf8")).toContain(
      "leave(content.current);",
    );
});

it("a sheet leaves without the card of the guided tour, which never points at it", () => {
  expect(readFileSync("src/lib/motion.ts", "utf8")).toContain(
    '.querySelectorAll(".leaving, .driver-popover, .driver-overlay")',
  );
  expect(readFileSync("src/components/tour/use-tour.ts", "utf8")).toContain(
    '!node.closest(".leaving")',
  );
});
