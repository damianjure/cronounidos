import { expect, it } from "vitest";
import { confirmHost } from "../src/components/ui/confirm-dialog";

const root = (dialogs: string[]) => ({
  querySelectorAll: () => dialogs as unknown as HTMLElement[],
});

it("shows the confirmation inside the topmost open sheet", () => {
  expect(confirmHost(root(["sheet", "nested"]))).toBe("nested");
});

it("keeps the body when no sheet is open", () => {
  expect(confirmHost(root([]))).toBeNull();
});
