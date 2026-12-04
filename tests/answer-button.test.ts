import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("@/components/ui/use-back-dismiss", () => ({
  useBackDismiss: () => ({ retire: () => Promise.resolve() }),
}));
import { AnswerButton } from "@/components/confirmations/answer-button";

// Owner, 04/12/2026: «Confirmar» and «No puedo» both ask in a modal before
// answering; it closes with the cross or by tapping outside.
const draw = (status: "confirmed" | "unavailable", label: string) =>
  renderToStaticMarkup(
    createElement(
      AnswerButton,
      { status } as Parameters<typeof AnswerButton>[0],
      label,
    ),
  );
const source = readFileSync(
  "src/components/confirmations/answer-button.tsx",
  "utf8",
);

it.each([
  ["confirmed", "Confirmar"],
  ["unavailable", "No puedo"],
] as const)(
  "%s: the visible button only opens the question",
  (status, label) => {
    const html = draw(status, label);
    expect(html).toMatch(
      new RegExp(`<button[^>]*type="button"[^>]*>${label}</button>`),
    );
    // The real submit is hidden and only the modal presses it.
    const submit = html.match(/<button type="submit"[^>]*>/)?.[0];
    expect(submit).toContain('class="answer-submit"');
    expect(submit).toContain('name="status"');
    expect(submit).toContain(`value="${status}"`);
    expect(html).not.toContain("<dialog");
    expect(html).not.toContain("Sí, confirmo");
  },
);

it("asks by name, answers with one button and closes with the cross", () => {
  expect(source).toContain("¿Confirmás que vas?");
  expect(source).toContain("¿Confirmás que no podés?");
  expect(source).toContain("Sí, confirmo");
  expect(source).toContain('aria-label="Cerrar"');
  expect(source).toContain("useBackDismiss");
  expect(source).not.toContain("Volver");
  const css = readFileSync("src/app/globals.css", "utf8");
  expect(css).toMatch(/\.answer-submit\s*\{[^}]*display: none/);
});

it("the notification card uses the modal and asks for no reason", () => {
  const src = readFileSync("src/components/notice-inbox.tsx", "utf8");
  const form = src.match(
    /<form\s+action=\{respondFromNotice\}[\s\S]*?<\/form>/,
  )?.[0];
  expect(form).toContain('status="confirmed"');
  expect(form).toContain('status="unavailable"');
  expect(form).not.toContain('name="reason"');
});

// Owner, 04/12/2026: confirmations show in the middle of the screen; only
// sheets (cards) come up from the bottom.
it("no confirmation dialog is moved to the bottom of a phone", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const rules = css.match(/(?<![\w-])\.confirm-dialog\s*\{[^}]*\}/g) ?? [];
  expect(rules.length).toBeGreaterThan(0);
  for (const rule of rules) {
    expect(rule).not.toMatch(/\bbottom:/);
    expect(rule).not.toContain("top: auto");
  }
});
