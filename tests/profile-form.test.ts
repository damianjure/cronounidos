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
      avatarUrl: null,
      googlePhoto: provider === "google",
    }),
  );

it("Google: required names precede optional fields and retain provider hints", () => {
  const html = render(
    {
      display_name: "Ana Pérez",
      first_name: "Ana",
      last_name: "Pérez",
      profile_completed_at: null,
    },
    "google",
  );
  expect(html.indexOf('name="firstName"')).toBeLessThan(
    html.indexOf('name="phone"'),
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
  expect(html).toContain("Opcional. Solo lo ve Admin");
});

it("Google: the photo block comes first, with the Google box ticked by default", () => {
  const html = render(
    {
      display_name: "Ana Pérez",
      first_name: "Ana",
      last_name: "Pérez",
      profile_completed_at: null,
    },
    "google",
  );
  expect(html.indexOf('name="photo"')).toBeLessThan(
    html.indexOf('name="phone"'),
  );
  expect(html).toMatch(/<input[^>]*name="useGooglePhoto"[^>]*checked/);
  expect(html).toContain("Usar mi foto de Google");
  expect(html).not.toContain("Quitar mi foto");
});

it("email: the photo is optional and comes first (Fase 7), with no Google box", () => {
  const html = render(
    { display_name: "Nueva cuenta", profile_completed_at: null },
    "email",
  );
  expect(html.indexOf('name="photo"')).toBeLessThan(
    html.indexOf('name="firstName"'),
  );
  expect(html).toContain("Foto (opcional)");
  expect(html).not.toContain("useGooglePhoto");
  const photo = html.match(/<input[^>]*name="photo"[^>]*>/)?.[0] ?? "";
  expect(photo).toContain('accept="image/jpeg,image/png,image/webp"');
  expect(photo).not.toContain("required");
});

it("asks for an optional birthday with a date input", () => {
  const html = render(
    { display_name: "Nueva cuenta", profile_completed_at: null },
    "email",
  );
  const input = html.match(/<input[^>]*name="birthDate"[^>]*>/)?.[0] ?? "";
  expect(input).toContain('type="date"');
  expect(input).not.toContain("required");
  expect(html).toContain("Fecha de cumpleaños");
});

it("mentions the account review only while the account is waiting for it", () => {
  const props = {
    email: null,
    prefill: profilePrefill(
      { display_name: "Ana Pérez", profile_completed_at: null },
      "email" as const,
    ),
    provider: "email" as const,
    avatarUrl: null,
    googlePhoto: false,
  };
  const approved = renderToStaticMarkup(createElement(ProfileForm, props));
  expect(approved).not.toContain("revisa tu cuenta");
  expect(approved).toContain("Solo lo ve Admin.");
  const waiting = renderToStaticMarkup(
    createElement(ProfileForm, { ...props, inReview: true }),
  );
  expect(waiting.match(/revisa tu cuenta/g)).toHaveLength(2);
});
