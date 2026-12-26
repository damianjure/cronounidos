import type { FormEvent } from "react";
import { expect, it, vi } from "vitest";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useRef: (current: unknown) => ({ current }),
}));
import { useDirtyForms } from "@/components/ui/use-dirty-forms";

/** `saving`: its submit is disabled. `failed`: the save answered with an alert. */
const form = (now: { saving?: boolean; failed?: boolean } = {}) => ({
  isConnected: true,
  now,
  querySelector(selector: string) {
    if (selector.includes(":disabled")) return this.now.saving ? {} : null;
    return this.now.failed ? {} : null;
  },
});
const on = (owner: object | null) =>
  ({ target: { closest: () => owner } }) as unknown as FormEvent;

it("counts a form from the first change until it is sent", () => {
  const forms = useDirtyForms();
  const a = form();
  expect(forms.unsaved()).toBe(false);
  forms.listeners.onInput(on(a));
  expect(forms.unsaved()).toBe(true);
  forms.listeners.onSubmit(on(a));
  expect(forms.unsaved()).toBe(false);
});

it("sending one form keeps the other pending", () => {
  const forms = useDirtyForms();
  const [a, b] = [form(), form()];
  forms.listeners.onInput(on(a));
  forms.listeners.onChange(on(b));
  forms.listeners.onSubmit(on(a));
  expect(forms.unsaved()).toBe(true);
});

it("ignores a loose field and a form that left the screen", () => {
  const typed = vi.fn();
  const forms = useDirtyForms(typed);
  forms.listeners.onInput(on(null));
  expect(typed).not.toHaveBeenCalled();
  const gone = form();
  forms.listeners.onInput(on(gone));
  expect(typed).toHaveBeenCalledTimes(1);
  gone.isConnected = false;
  expect(forms.unsaved()).toBe(false);
});

it("counts a form again when its save failed, without typing", () => {
  const forms = useDirtyForms();
  const a = form();
  forms.listeners.onInput(on(a));
  forms.listeners.onSubmit(on(a));
  a.now = { saving: true };
  expect(forms.unsaved()).toBe(false);
  a.now = { failed: true };
  expect(forms.unsaved()).toBe(true);
  // Sent again: nothing to ask while it saves, nor once it worked.
  forms.listeners.onSubmit(on(a));
  a.now = { saving: true, failed: true };
  expect(forms.unsaved()).toBe(false);
  a.now = {};
  expect(forms.unsaved()).toBe(false);
});

it("a refused send of a form nobody typed in does not count", () => {
  const forms = useDirtyForms();
  const a = form({ failed: true });
  forms.listeners.onSubmit(on(a));
  expect(forms.unsaved()).toBe(false);
});

it("forgets a failed form once the person chose to lose it", () => {
  const forms = useDirtyForms();
  const a = form({ failed: true });
  forms.listeners.onInput(on(a));
  forms.listeners.onSubmit(on(a));
  forms.clear();
  expect(forms.unsaved()).toBe(false);
});
