import { expect, it } from "vitest";
import { playwrightArgs } from "../scripts/lib/e2e-runner-args.mjs";

it("passes the extra arguments (specs, -g, --project) to Playwright after the config", () => {
  expect(
    playwrightArgs("playwright.authenticated.config.ts", [
      "tests/e2e-auth/flows.spec.ts",
      "-g",
      "listado",
    ]),
  ).toEqual([
    "playwright",
    "test",
    "--config",
    "playwright.authenticated.config.ts",
    "tests/e2e-auth/flows.spec.ts",
    "-g",
    "listado",
  ]);
});
it("runs everything when no argument is given", () => {
  expect(playwrightArgs("cfg.ts", [])).toEqual([
    "playwright",
    "test",
    "--config",
    "cfg.ts",
  ]);
});
