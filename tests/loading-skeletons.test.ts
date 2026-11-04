import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Every page outside (interno) that reads data on the server needs its own
// loading state; (interno) already has one in its layout group.
const routes = [
  "src/app",
  "src/app/reuniones/[id]",
  "src/app/mas",
  "src/app/pendiente",
  "src/app/completar-perfil",
  "src/app/configuracion",
];

it.each(routes)("%s shows a skeleton while it loads", (route) => {
  const file = `${route}/loading.tsx`;
  expect(existsSync(file), file).toBe(true);
  expect(readFileSync(file, "utf8")).toContain("<PageSkeleton");
});
