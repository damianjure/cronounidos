import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("@/app/auth/actions", () => ({ confirmLink: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
import ConfirmLink, { metadata } from "../src/app/confirmar-enlace/page";
import { CONFIRM_COPY, parseConfirmLink } from "../src/lib/confirm-link";

const render = async (params: Record<string, string>) =>
  renderToStaticMarkup(
    await ConfirmLink({ searchParams: Promise.resolve(params) }),
  );
beforeEach(() => vi.clearAllMocks());

it("accepts the four link types and only those", () => {
  for (const type of ["signup", "invite", "recovery", "email"])
    expect(parseConfirmLink("abcdef123456", type)).toEqual({
      tokenHash: "abcdef123456",
      type,
    });
  for (const type of ["magiclink", "", "RECOVERY", "recovery "])
    expect(parseConfirmLink("abcdef123456", type)).toBeNull();
  expect(parseConfirmLink(null, "recovery")).toBeNull();
  expect(parseConfirmLink("pkce_abc-DEF.123~xyz", "recovery")).not.toBeNull();
});
it("each type says what pressing the button does and where it leads", () => {
  expect(CONFIRM_COPY.invite.next).toBe("/actualizar-clave");
  expect(CONFIRM_COPY.recovery.next).toBe("/actualizar-clave");
  expect(CONFIRM_COPY.signup.next).toBe("/inicio");
  for (const c of Object.values(CONFIRM_COPY)) {
    expect(c.title.length).toBeGreaterThan(0);
    expect(c.button.length).toBeGreaterThan(0);
  }
});
it("the page shows a single button with hidden fields and uses nothing yet", async () => {
  const html = await render({
    token_hash: "fake-token-1234",
    type: "recovery",
  });
  expect(html).toContain("Elegí tu nueva contraseña");
  expect(html).toMatch(/<button[^>]*>Continuar<\/button>/);
  expect(html).toContain('name="token_hash"');
  expect(html).toContain('value="fake-token-1234"');
  expect(html).toContain('type="hidden"');
});
it("an invitation says so", async () => {
  const html = await render({ token_hash: "fake-token-1234", type: "invite" });
  expect(html).toContain("Aceptá tu invitación");
  expect(html).toContain("Aceptar invitación");
});
it("a missing or malformed link goes to «pedir otro»", async () => {
  await expect(render({})).rejects.toThrow("redirect:/ingresar?error=enlace");
  await expect(
    render({ token_hash: "fake-token-1234", type: "x" }),
  ).rejects.toThrow("redirect:/ingresar?error=enlace");
});
it("keeps the one-time address out of search engines and referrers", () => {
  expect(metadata.robots).toMatchObject({ index: false, follow: false });
  expect(metadata.referrer).toBe("no-referrer");
});
