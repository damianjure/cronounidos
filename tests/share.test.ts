import { it, expect } from "vitest";
import { publicAgendaUrl, whatsappShareUrl } from "@/lib/share";
const id = "10000000-0000-4000-8000-000000000001";
it("builds the public agenda link under the app base path", () => {
  expect(publicAgendaUrl("https://unidos.example.invalid", "/crono", id)).toBe(
    `https://unidos.example.invalid/crono/reuniones/${id}`,
  );
  expect(publicAgendaUrl("https://unidos.example.invalid", "", id)).toBe(
    `https://unidos.example.invalid/reuniones/${id}`,
  );
});
it("refuses ids that are not UUIDs so no other page can be shared", () => {
  expect(() => publicAgendaUrl("https://x.invalid", "", "../inicio")).toThrow();
});
it("shares only title, date and the public link through wa.me", () => {
  const url = whatsappShareUrl({
    title: "Reunión & domingo",
    date: "2029-10-07",
    link: `https://unidos.example.invalid/reuniones/${id}`,
  });
  const parsed = new URL(url);
  expect(parsed.origin + parsed.pathname).toBe("https://wa.me/");
  expect(parsed.searchParams.get("text")).toBe(
    `Reunión & domingo · 07/10/2029\nhttps://unidos.example.invalid/reuniones/${id}`,
  );
});
it("asks for a link through wa.me with only the account's display name", async () => {
  const { linkRequestWhatsappUrl } = await import("@/lib/share");
  const parsed = new URL(linkRequestWhatsappUrl("Ana & Ficticia"));
  expect(parsed.origin + parsed.pathname).toBe("https://wa.me/");
  expect(parsed.searchParams.get("text")).toBe(
    "Hola, soy Ana & Ficticia. Mi cuenta de Crono US todavía no está vinculada a mi persona del directorio. ¿Pueden vincularla para que pueda cargar mi disponibilidad?",
  );
});
it("falls back to a generic greeting when the account has no display name", async () => {
  const { linkRequestWhatsappUrl } = await import("@/lib/share");
  const text = new URL(linkRequestWhatsappUrl("  ")).searchParams.get("text");
  expect(text).toMatch(/^Hola, tengo una cuenta en Crono US/);
});
