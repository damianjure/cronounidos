import { createElement } from "react";
import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/completar-perfil/actions", () => ({
  completeProfile: vi.fn(),
}));
import { ProfileForm } from "../src/components/profile-form";
import { profilePrefill } from "../src/lib/profile";

const render = (
  row: Parameters<typeof profilePrefill>[0],
  provider: "google" | "email",
) =>
  renderToStaticMarkup(
    createElement(ProfileForm, {
      email: "ana@example.invalid",
      prefill: profilePrefill(row, provider),
      provider,
    }),
  );

it("Google: asks first for what Google lacks and marks what it brought", () => {
  const html = render(
    {
      display_name: "Ana Pérez",
      first_name: "Ana",
      last_name: "Pérez",
      profile_completed_at: null,
    },
    "google",
  );
  expect(html.indexOf('name="phone"')).toBeLessThan(
    html.indexOf('name="firstName"'),
  );
  expect(html).toContain('value="Ana"');
  expect(html).toContain("Tomado de tu cuenta de Google.");
  expect(html).toContain("(de tu cuenta de Google)");
  expect(html).toContain("ana@example.invalid");
});

it("email: starts with empty required name fields and an optional phone", () => {
  const html = render(
    { display_name: "Nueva cuenta", profile_completed_at: null },
    "email",
  );
  expect(html.indexOf('name="firstName"')).toBeLessThan(
    html.indexOf('name="lastName"'),
  );
  expect(html).not.toContain("Tomado de tu cuenta de Google");
  const input = (name: string) =>
    html.match(new RegExp(`<input[^>]*name="${name}"[^>]*>`))?.[0] ?? "";
  expect(input("firstName")).toContain("required");
  expect(input("phone")).not.toContain("required");
  expect(html).toContain("Opcional. Solo lo ven los líderes");
});
