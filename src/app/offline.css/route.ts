import { readFileSync } from "node:fs";
import { join } from "node:path";

// Public build-time CSS: no session, network or duplicated token values.
export const dynamic = "force-static";
export function GET() {
  const tokens = readFileSync(
    join(process.cwd(), "src/app/tokens.css"),
    "utf8",
  );
  const layout = readFileSync(
    join(process.cwd(), "src/app/offline.css/layout.css"),
    "utf8",
  );
  return new Response(`${tokens}\n${layout}`, {
    headers: { "Content-Type": "text/css; charset=utf-8" },
  });
}
