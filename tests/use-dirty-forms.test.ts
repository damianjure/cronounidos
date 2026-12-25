import type { FormEvent } from "react";
import { expect, it, vi } from "vitest";

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useRef: (current: unknown) => ({ current }),
}));
import { useDirtyForms } from "@/components/ui/use-dirty-forms";

const form = () => ({ isConnected: true });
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
