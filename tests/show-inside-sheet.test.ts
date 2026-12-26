import { expect, it } from "vitest";
import { showInsideSheet } from "@/components/ui/show-inside-sheet";

/** A stand-in for <dialog>: it records the order in which dialogs open. */
function dialog(name: string, order: string[], sheet: unknown, open = false) {
  const fake = {
    open,
    parentElement: { closest: () => sheet },
    showModal: () => {
      fake.open = true;
      order.push(name);
    },
  };
  return fake as unknown as HTMLDialogElement;
}

// A modal dialog inside a closed one is not drawn, but it still blocks the page.
it("opens the closed sheet around a dialog before the dialog", () => {
  const order: string[] = [];
  const sheet = dialog("sheet", order, null);
  showInsideSheet(dialog("answer", order, sheet));
  expect(order).toEqual(["sheet", "answer"]);
});

it("leaves an open sheet alone and never opens the same dialog twice", () => {
  const order: string[] = [];
  const answer = dialog("answer", order, dialog("sheet", order, null, true));
  showInsideSheet(answer);
  showInsideSheet(answer);
  expect(order).toEqual(["answer"]);
});

it("works outside a sheet, as in «Completá tus datos»", () => {
  const order: string[] = [];
  showInsideSheet(dialog("answer", order, null));
  expect(order).toEqual(["answer"]);
});
