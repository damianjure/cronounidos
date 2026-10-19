import { expect, it } from "vitest";
import manifest from "@/app/manifest";
import { readFileSync } from "node:fs";
it("la PWA conserva su identidad técnica y muestra Crono US", () => {
  expect(manifest()).toMatchObject({
    name: "Crono US",
    short_name: "Crono US",
    id: "/",
    start_url: "/",
    scope: "/",
  });
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  expect(layout).toContain('default: "Crono US"');
  expect(layout).not.toContain("Crono Unidos");
  expect(readFileSync("public/offline.html", "utf8")).toContain("Crono US");
});
