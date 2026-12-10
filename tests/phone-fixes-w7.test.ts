import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";

vi.mock("@/components/ui/use-back-dismiss", () => ({
  useBackDismiss: () => ({ retire: () => Promise.resolve() }),
}));
import {
  OFFLINE_ANSWER_MESSAGE,
  sendAnswer,
} from "@/components/confirmations/answer-button";

const css = readFileSync("src/app/globals.css", "utf8");
const rule = (selector: string) =>
  css.match(
    new RegExp(`${selector.replace(/[.]/g, "\\.")}\\s*\\{([^}]*)\\}`),
  )?.[1] ?? "";

// S15a: «diciembre» must never be cut mid-word in the «Mi servicio» stats.
it("the service stats wrap between words, never inside one", () => {
  const dd = rule(".service-stats dd");
  expect(dd).not.toContain("overflow-wrap: anywhere");
  expect(dd).not.toMatch(/word-break:\s*(break-all|break-word)/);
  expect(dd).toContain("hyphens: manual");
});

// S15b: the password-update page controls reach 44 px.
it("the update-password page lifts its button and link to 44 px", () => {
  const page = readFileSync("src/app/actualizar-clave/page.tsx", "utf8");
  expect(page).toContain('className="update-page"');
  expect(css).toMatch(
    /\.update-page \.auth-show[^{]*\{[^}]*min-height:\s*44px/,
  );
  expect(css).toMatch(
    /\.update-page \.auth-help[^{]*\{[^}]*min-height:\s*44px/,
  );
});

// S16: offline, answering must not throw to the error boundary.
it("an offline failure is caught and says the answer was not saved", async () => {
  const submit = vi.fn();
  const message = await sendAnswer(
    () => Promise.reject(new Error("offline")),
    submit,
  );
  expect(message).toBe(
    "Sin conexión. Tu respuesta no se guardó; probá de nuevo.",
  );
  expect(OFFLINE_ANSWER_MESSAGE).toBe(message);
  expect(submit).not.toHaveBeenCalled();
});

it("a successful answer still retires the dialog and submits", async () => {
  const submit = vi.fn();
  const message = await sendAnswer(() => Promise.resolve(), submit);
  expect(message).toBeNull();
  expect(submit).toHaveBeenCalledTimes(1);
});

// Phone check 09/12/2026: offline, the dialog closes fine but the server action
// then fails and the whole page fell to «No pudimos cargar esta página».
// Offline, nothing is submitted and the message says the answer wasn't saved.
it("offline, the answer is not submitted and says it wasn't saved", async () => {
  const submit = vi.fn();
  const message = await sendAnswer(
    () => Promise.resolve(),
    submit,
    () => false,
  );
  expect(message).toBe(OFFLINE_ANSWER_MESSAGE);
  expect(submit).not.toHaveBeenCalled();
});
