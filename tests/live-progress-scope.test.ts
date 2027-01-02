import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// «.live-progress» is absolute and fills its card. Only the live cards are
// positioned for it: anywhere else it shades the whole window (01/01/2027).
it("keeps the live progress shade inside the live components", () => {
  const users = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".tsx"))
    .filter((file) =>
      readFileSync(join("src", file), "utf8").includes("live-progress"),
    );
  expect(users.length).toBeGreaterThan(0);
  expect(
    users.filter((file) => !file.startsWith(join("components", "live"))),
  ).toEqual([]);
});
