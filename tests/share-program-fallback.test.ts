import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// COMP-7. No DOM test environment here, so the contract is pinned on the source.
const src = readFileSync(
  "src/components/share-program/share-program.tsx",
  "utf8",
);
it("the PDF goes with the meeting and the day", () => {
  const call = src.slice(src.indexOf("await navigator.share"));
  expect(call.slice(0, call.indexOf("});"))).toContain(
    "text: `${program.title} · ${publicWhen(program)}`",
  );
});
it("COMP-7: si compartir falla (no es cancelar), el PDF se descarga y se dice", () => {
  const block = src.slice(src.indexOf("await navigator.share"));
  expect(block).toMatch(
    /name === "AbortError"\) return;\s*\/\/[\s\S]*?download\(pdf\);/,
  );
  expect(block).toContain("se descargó el PDF para que lo envíes manualmente");
  // A user-cancelled share is not an error and downloads nothing.
  expect(block.indexOf('"AbortError") return;')).toBeLessThan(
    block.indexOf("download(pdf);"),
  );
});
