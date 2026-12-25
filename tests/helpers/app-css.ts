import { readFileSync } from "node:fs";

const ENTRY = "src/app/globals.css";

/**
 * The whole stylesheet as one text: globals.css with the parts of
 * src/app/styles/ in place of their imports, in cascade order.
 */
export function readAppCss(): string {
  return readFileSync(ENTRY, "utf8").replace(
    /^@import "\.\/(styles\/[\w-]+\.css)";\n/gm,
    (_, part: string) => readFileSync(`src/app/${part}`, "utf8"),
  );
}
