import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// Guard: a <form action={...}> must not use a plain submit button, because a
// plain button shows nothing while sending and allows a double submit. Use
// SubmitButton (src/components/submit-button.tsx), or track `pending` yourself
// with useFormStatus / useActionState in the same file.

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

// Plain submit buttons: <button> / <Button> whose type is not "button"/"reset".
function plainSubmitButtons(formBody: string): string[] {
  // "=>" would end a tag match too early, so hide it first.
  const text = formBody.replace(/=>/g, "=_");
  const tags = text.match(/<(?:button|Button)(?=[\s>])[^>]*>/g) ?? [];
  return tags.filter((tag) => !/type=["'](?:button|reset)["']/.test(tag));
}

function formsWithPlainSubmit(source: string): number {
  let count = 0;
  // Only server-action forms; action={appPath(...)} is a plain GET form.
  const opening = /<form\b[^>]*?\baction=\{(?!appPath\()/g;
  for (let m = opening.exec(source); m; m = opening.exec(source)) {
    const end = source.indexOf("</form>", m.index);
    const body = source.slice(m.index, end === -1 ? undefined : end);
    if (plainSubmitButtons(body).length) count += 1;
  }
  return count;
}

// Files that handle the pending state themselves.
const OWN_PENDING_HANDLING = /useFormStatus|useActionState/;

it("every server-action form uses SubmitButton instead of a plain submit button", () => {
  const offenders = sourceFiles("src")
    .filter((file) => {
      const source = readFileSync(file, "utf8");
      if (OWN_PENDING_HANDLING.test(source)) return false;
      return formsWithPlainSubmit(source) > 0;
    })
    .sort();
  expect(offenders).toEqual([]);
});
