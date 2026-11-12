import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    fsModuleCache: false,
    include: ["tests/**/*.test.{ts,mjs}"],
    testTimeout: 30000,
    // Cada prueba de integración reaplica todas las migraciones en PGlite (186);
    // con las suites en paralelo y cobertura, 30 s ya no alcanzaba (cierre V2).
    hookTimeout: 120000,
    coverage: {
      provider: "v8",
      include: [
        "src/lib/**/*.ts",
        "src/app/api/**/*.ts",
        "src/app/auth/actions.ts",
      ],
      thresholds: { lines: 80, functions: 75, branches: 80, statements: 80 },
    },
  },
});
