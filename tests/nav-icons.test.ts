import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { navIcons } from "../src/components/nav-icons";

it("every navigation surface reads the same icon map", () => {
  expect(Object.keys(navIcons)).toHaveLength(18);
  for (const file of ["src/components/shell.tsx", "src/app/mas/page.tsx"]) {
    const source = readFileSync(file, "utf8");
    expect(source).toMatch(/navIcons as icons/);
    expect(source).not.toMatch(/const icons: Record/);
  }
});
