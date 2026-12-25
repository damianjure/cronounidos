import { expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// Texts approved on 25/12/2026 (docs/REVISION-TEXTOS-25-12.md).
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });

const source = files("src").map((file) => ({
  file,
  // Comments are not user-visible; JSX text wraps over lines.
  text: readFileSync(file, "utf8")
    .replace(/(?<![\w"'`])\/\*[\s\S]*?\*\/|(?<![:"'`])\/\/.*$/gm, "")
    .replace(/\s+/g, " "),
}));

const offenders = (pattern: RegExp, allowed: string[] = []) =>
  source
    .filter(({ text }) =>
      pattern.test(
        allowed.reduce((rest, phrase) => rest.replaceAll(phrase, ""), text),
      ),
    )
    .map(({ file }) => file);

it("una falla que se puede repetir dice «Reintentá.»", () => {
  expect(
    offenders(
      /prob[aá] de nuevo|intent[aá] de nuevo|volv[eé] a intentar|(?:prob|intent)[aá] nuevamente/i,
      [
        // Not a retry: it waits for the next day.
        "Probá de nuevo mañana si no hay novedades.",
      ],
    ),
  ).toEqual([]);
});

it("los carteles son los de la app, no los del navegador", () => {
  expect(offenders(/window\.confirm\(/)).toEqual([]);
});

it("perder lo escrito siempre pregunta «¿Cerrar sin guardar?»", () => {
  expect(
    offenders(
      /¿Seguir sin guardar\?|¿Salir sin|¿Salir de la reunión\?|¿Descartar los cambios|¿Querés descartarlos\?/,
      // Nothing closes there: another form of the same screen goes on.
      ['title: "¿Seguir sin guardar?"'],
    ),
  ).toEqual([]);
});

it("toda hoja que pregunta antes de cerrar dibuja su pregunta", () => {
  // Without `dialog` in the tree the question never shows and ✕ looks broken.
  const users = source.filter(
    ({ file, text }) =>
      /use(GuardedStack|EditSheet)(<[^>]*>)?\(/.test(text) &&
      !/use-(guarded-stack|edit-sheet)\.ts$/.test(file),
  );
  expect(users.length).toBeGreaterThanOrEqual(3);
  expect(
    users
      .filter(({ text }) => !/\{\w+\.dialog\}/.test(text))
      .map((u) => u.file),
  ).toEqual([]);
});
