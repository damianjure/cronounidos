import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    fsModuleCache: false,
    include: ["tests/**/*.test.{ts,mjs}"],
    testTimeout: 30000,
    hookTimeout: 30000,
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
