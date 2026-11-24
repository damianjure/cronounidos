import { expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("@/app/completar-perfil/actions", () => ({ completeProfile: vi.fn() }));

// The form must keep sending exactly the same fields to the same action: the
// new layout only moves the photo and the account line.
it("the profile form fields are the same on first entry and in «Mi cuenta»", async () => {
  const actual = await vi.importActual<
    typeof import("../src/components/profile-form")
  >("../src/components/profile-form");
  const prefill = {
    values: { firstName: "", lastName: "", phone: "", birthDate: "" },
    fromProvider: [],
    order: ["firstName", "lastName", "phone", "birthDate"] as (
      "firstName" | "lastName" | "phone" | "birthDate"
    )[],
  };
  const props = {
    email: "lucia@ejemplo.org",
    prefill,
    provider: "email" as const,
    avatarUrl: null,
    googlePhoto: false,
  };
  const names = (html: string) =>
    [...html.matchAll(/<input[^>]*name="([^"]+)"/g)].map((x) => x[1]).sort();
  const first = names(renderToStaticMarkup(h(actual.ProfileForm, props)));
  const cuenta = names(
    renderToStaticMarkup(
      h(actual.ProfileForm, { ...props, returnTo: "cuenta" }),
    ),
  );
  expect(first).toEqual(cuenta.filter((n) => n !== "from"));
  const omitted = names(
    renderToStaticMarkup(
      h(actual.ProfileForm, { ...props, omitBirthDate: true }),
    ),
  );
  expect(omitted).toEqual(first.filter((n) => n !== "birthDate"));
  // The photo comes first, the account line last.
  const html = renderToStaticMarkup(h(actual.ProfileForm, props));
  expect(html.indexOf("photo-field")).toBeLessThan(
    html.indexOf('name="firstName"'),
  );
  expect(html.indexOf("Cuenta:")).toBeGreaterThan(html.indexOf('name="phone"'));
});
