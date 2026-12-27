import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// COMP-5. There is no DOM test environment in this repo, so the contract is
// pinned on the source: a failed «read» mark restores the message with a note,
// and a saved one loads the next waiting message.
const src = readFileSync("src/components/live-message-banner.tsx", "utf8");
it("COMP-5: «Entendido» revisa el error, restaura el mensaje y avisa", () => {
  expect(src).toMatch(
    /\.then\(\s*\(\{ error \}\) => !error,\s*\(\) => false,?\s*\)/,
  );
  expect(src).toMatch(
    /if \(!saved\) \{\s*setNotice\(current\);\s*setFailed\(true\);/,
  );
  expect(src).toContain("No se pudo marcar como leído");
});
it("COMP-5: tras guardar, carga el siguiente mensaje en espera", () => {
  expect(src).toContain("reload.current = load;");
  expect(src).toMatch(/await reload\.current\(\)\.catch/);
});
it("al marcar los avisos como leídos, el cartel se vuelve a consultar", () => {
  // The Bandeja tells its new number after «Marcar avisos leídos», and the path
  // does not change: without this the banner stayed until the next screen.
  expect(src).toContain("useBandejaCounts(pathname)?.unread");
  expect(src).toMatch(
    /if \(shown\) void reload\.current\(\)\.catch\(\(\) => \{\}\);\s*\}, \[unread, shown\]\);/,
  );
});
it("no muestra mensajes de una reunión que ya cerró, y lo revisa al cambiar de pantalla", () => {
  expect(src).toMatch(/from\("meeting_live_state"\)/);
  expect(src).toMatch(/\.eq\("status", "finished"\)/);
  expect(src).toContain("usePathname()");
});
