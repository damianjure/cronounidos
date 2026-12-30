import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("react", async (original) => {
  const { hostHooks } = await import("./helpers/hook-host");
  return {
    ...(await original<typeof import("react")>()),
    ...hostHooks,
    useId: () => "email",
    useActionState: () => [{ message: "" }, () => {}, false],
  };
});
vi.mock("@/components/ui/button", async () => ({
  Button: (await import("./helpers/hook-host")).stub("Button"),
}));
vi.mock("@/components/confirm-form", async () => ({
  ConfirmForm: (await import("./helpers/hook-host")).stub("ConfirmForm"),
}));
vi.mock("@/components/form-feedback", () => ({
  useFormFeedback: () => ({ ref: null, attrs: () => ({}), error: () => null }),
}));
vi.mock("@/components/use-review-focus", () => ({
  useReviewFocus: () => ({ trigger: null, confirm: null }),
}));
vi.mock("@/app/(interno)/administracion/inline-actions", () => ({
  sendDirectoryRequest: vi.fn(),
  approveDirectoryRequest: vi.fn(),
  cancelDirectoryInvitation: vi.fn(),
  renewDirectoryInvitation: vi.fn(),
}));

import { DirectoryRequestControls } from "@/components/directory/access-forms";
import { findAll, mount, open, textOf } from "./helpers/hook-host";

/** What the person reads after «Revisar…», before confirming. */
function reviewed(status: string) {
  const screen = mount(() =>
    DirectoryRequestControls({
      id: "request",
      email: "ana@example.invalid",
      status,
      userKnown: true,
      summary: "Ana",
    }),
  );
  const [review] = findAll(
    open(screen.output),
    (n) => n.type === "Button" && textOf(n).startsWith("Revisar"),
  );
  (review.props.onClick as () => void)();
  return textOf(open(screen.output));
}
const MAIL = "Le va a llegar un correo para entrar.";

it("promises an email only when confirming sends one", () => {
  expect(reviewed("draft")).toContain(MAIL);
  const retry = reviewed("needs_review");
  expect(retry).toContain("Se registra el acceso sin enviar otro correo.");
  expect(retry).not.toContain(MAIL);
  expect(reviewed("pending")).not.toContain(MAIL);
});
