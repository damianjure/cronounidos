import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { OFFLINE_SKEW_MS, OFFLINE_TTL_MS } from "@/lib/offline/model";

// COMP-14: the browser reader is plain JS and repeats the TTL and clock skew of
// the model; this keeps both copies from drifting apart.
const source = readFileSync("public/offline-reader.js", "utf8");
const constant = (name: string) => {
  const match = source.match(new RegExp(`var ${name} = ([0-9 *]+);`));
  if (!match) throw new Error(`${name} not found in offline-reader.js`);
  return Function(`return ${match[1]}`)() as number;
};
it("el lector offline usa el mismo TTL y desfase de reloj que el modelo", () => {
  expect(constant("TTL")).toBe(OFFLINE_TTL_MS);
  expect(constant("SKEW")).toBe(OFFLINE_SKEW_MS);
});
