import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { navCrumbs, type NavItem } from "@/lib/nav";

const css = readFileSync("src/app/globals.css", "utf8");
const desktop = css.slice(css.indexOf("/* Desktop Puestos 08/12/2026"));
const shell = String.raw`\.shell:not\(\[data-preview="mobile"\]\) `;
const rule = (selector: string, declaration: string) =>
  expect(desktop).toMatch(
    new RegExp(`${shell}${selector} \\{[^}]*${declaration}`),
  );

it("the coverage tabs name themselves in the breadcrumb", () => {
  const items = [
    {
      key: "calendario",
      href: "/calendario",
      label: "Calendario",
      alsoPaths: ["/cobertura"],
    },
  ] as unknown as NavItem[];
  expect(navCrumbs(items, "/cobertura").at(-1)?.label).toBe("Puestos");
  expect(navCrumbs(items, "/cobertura/personas").at(-1)?.label).toBe(
    "Personas",
  );
});

it("«Para atender» rows span the list so the arrow reaches the edge", () => {
  rule(String.raw`\.coverage-overview \.tap-row > a`, "width: 100%;");
});

it("scrolling the matrix keeps the total label and the caption in view", () => {
  rule(String.raw`\.coverage-table-scroll tfoot th`, "position: sticky;");
  rule(String.raw`\.coverage-table-scroll caption > span`, "position: sticky;");
});

it("meeting columns are narrow enough to compare several", () => {
  rule(
    String.raw`\.coverage-table-scroll :is\(thead th, td\):not\(:first-child\)`,
    "min-width: 128px;",
  );
});

it("the caption counts meetings in plain words", () => {
  const view = readFileSync("src/components/coverage-matrix.tsx", "utf8");
  expect(view).not.toContain("reunión(es)");
});
