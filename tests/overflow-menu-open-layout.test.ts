import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");

// Owner report: opening the ⋮ menu next to «Crear» in the /cronograma heading
// pushed it onto its own full-width row. The panel is absolutely positioned,
// so an open overflow menu must keep its normal flex size.
it("does not force an open overflow menu to a full-width row", () => {
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, sel]) =>
    /\[open\]/.test(sel),
  );
  const reset = (ctx: string) =>
    rules.some(
      ([, sel, body]) =>
        sel.includes(`${ctx} > details.overflow-menu[open]`) &&
        /flex-basis:\s*auto/.test(body),
    );
  expect(reset(".editor-toolbar")).toBe(true);
  expect(reset(".person-actions")).toBe(true);
});
