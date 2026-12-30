import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// Every "danger" button must sit inside a ConfirmForm (the dialog is held on
// the client and the form ships disabled until hydration), or in a form that
// asks by itself with a required confirm checkbox. New destructive buttons
// that skip both fail here.
const allowed: Record<string, string> = {
  "src/components/editor/cancel-meeting-form.tsx":
    "asks with its own reason dialog",
  "src/components/directory/delete-form.tsx":
    "deleteDirectoryItem is a two-step page with an explicit confirm button",
  // El botón peligroso no está en un form: pide con useConfirm (dialog modal)
  // antes de llamar a la acción, y el botón real es el del dialog (5.3).
  "src/components/calendar/calendar-subscription.tsx":
    "revoca y regenera tras useConfirm: pide confirmación modal, no por checkbox",
};

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

it("no danger button submits without asking", () => {
  const offenders: string[] = [];
  for (const file of files("src")) {
    if (file in allowed) continue;
    const text = readFileSync(file, "utf8");
    let at = text.indexOf('variant="danger"');
    while (at !== -1) {
      const open = Math.max(
        text.lastIndexOf("<form", at),
        text.lastIndexOf("<KeepForm", at),
        text.lastIndexOf("<ConfirmForm", at),
      );
      const isConfirm = text.startsWith("<ConfirmForm", open);
      const close = text.indexOf("</", at);
      const block = text.slice(open, text.indexOf(">", close));
      const hasCheckbox =
        /name="confirm"[\s\S]*required|required[\s\S]*name="confirm"/.test(
          block,
        );
      if (open === -1 || !(isConfirm || hasCheckbox))
        offenders.push(`${file}:${text.slice(0, at).split("\n").length}`);
      at = text.indexOf('variant="danger"', at + 1);
    }
  }
  expect(offenders).toEqual([]);
});
