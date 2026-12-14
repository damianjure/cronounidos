import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
vi.mock("@/app/auth/actions", () => ({ signOut: vi.fn() }));
import { LogoutForm, LOGOUT_CONFIRM } from "../src/components/logout-form";

it("asks once, in the same words everywhere, before signing out", () => {
  expect(LOGOUT_CONFIRM).toEqual({
    title: "¿Cerrar sesión?",
    description:
      "Se borran los datos guardados en este dispositivo. Para volver, ingresás de nuevo.",
    confirmLabel: "Cerrar sesión",
    destructive: true,
  });
});

it("keeps the sign-out form and draws no dialog until the button is tapped", () => {
  const html = renderToStaticMarkup(
    createElement(
      LogoutForm,
      { className: "more-signout" } as ComponentProps<typeof LogoutForm>,
      "Salir",
    ),
  );
  expect(html).toContain("<form");
  expect(html).toContain("more-signout");
  expect(html).not.toContain("alertdialog");
});
