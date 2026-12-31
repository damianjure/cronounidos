import { it, expect, vi } from "vitest";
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
it("shares only title, day, time and the public link through wa.me", () => {
  const url = whatsappShareUrl({
    title: "Reunión & domingo",
    when: "Domingo 7 de octubre, 10:00",
    link: `https://unidos.example.invalid/reuniones/${id}`,
  });
  const parsed = new URL(url);
  expect(parsed.origin + parsed.pathname).toBe("https://wa.me/");
  expect(parsed.searchParams.get("text")).toBe(
    `Reunión & domingo · Domingo 7 de octubre, 10:00\nhttps://unidos.example.invalid/reuniones/${id}`,
  );
});
it("asks for a link through wa.me with only the account's display name", async () => {
  const { linkRequestWhatsappUrl } = await import("@/lib/share");
  const parsed = new URL(linkRequestWhatsappUrl("Ana & Ficticia"));
  expect(parsed.origin + parsed.pathname).toBe("https://wa.me/");
  expect(parsed.searchParams.get("text")).toBe(
    "Hola, soy Ana & Ficticia. Ya tengo cuenta en Crono US, pero todavía no está unida a mi nombre en la lista de personas. ¿Me ayudan? Así puedo marcar los días que puedo servir.",
  );
});
it("falls back to a generic greeting when the account has no display name", async () => {
  const { linkRequestWhatsappUrl } = await import("@/lib/share");
  const text = new URL(linkRequestWhatsappUrl("  ")).searchParams.get("text");
  expect(text).toMatch(/^Hola, tengo una cuenta en Crono US, pero todavía/);
});

// E16 T10: «Compartir» opens the native sheet from a user action; without it the
// link is copied. The text never promises delivery or reading.
it("shares the invitation link through the native sheet when it exists", async () => {
  const { shareInvitation } = await import("@/lib/share");
  const share = vi.fn().mockResolvedValue(undefined);
  const writeText = vi.fn();
  const r = await shareInvitation("https://x.invalid/unirse?t=abc", {
    share,
    clipboard: { writeText },
  });
  expect(r).toBe("shared");
  expect(share).toHaveBeenCalledWith({
    title: "Invitación a Crono US",
    // The link goes once: some apps would paste a separate url again.
    text: "¡Hola!\nTe invito a sumarte a un equipo en Crono US.\n\nEntrá con este enlace:\nhttps://x.invalid/unirse?t=abc",
  });
  expect(writeText).not.toHaveBeenCalled();
});
it("falls back to copying when there is no navigator.share, and says so when nothing works", async () => {
  const { shareInvitation } = await import("@/lib/share");
  const writeText = vi.fn().mockResolvedValue(undefined);
  expect(
    await shareInvitation("https://x.invalid/u", { clipboard: { writeText } }),
  ).toBe("copied");
  expect(writeText).toHaveBeenCalledWith("https://x.invalid/u");
  expect(await shareInvitation("https://x.invalid/u", {})).toBe("unavailable");
});
it("copies when the person cancels or the native sheet fails, except an explicit cancel", async () => {
  const { shareInvitation } = await import("@/lib/share");
  const writeText = vi.fn().mockResolvedValue(undefined);
  const abort = Object.assign(new Error("x"), { name: "AbortError" });
  expect(
    await shareInvitation("https://x.invalid/u", {
      share: vi.fn().mockRejectedValue(abort),
      clipboard: { writeText },
    }),
  ).toBe("cancelled");
  expect(writeText).not.toHaveBeenCalled();
  expect(
    await shareInvitation("https://x.invalid/u", {
      share: vi.fn().mockRejectedValue(new Error("boom")),
      clipboard: { writeText },
    }),
  ).toBe("copied");
});
it("the invitation text does not promise delivery, reading or WhatsApp", async () => {
  const { invitationShareText, SHARE_NOTE } = await import("@/lib/share");
  const text = invitationShareText("https://x.invalid/u");
  expect(text).toContain("https://x.invalid/u");
  expect(text).not.toMatch(/entreg|recib|le[ií]d/i);
  expect(SHARE_NOTE).toMatch(/no confirma/i);
});
it("a message for one person names them and the team, shared or copied whole", async () => {
  const { personInvitationText, shareInvitation } = await import("@/lib/share");
  const url = "https://x.invalid/u";
  const text = personInvitationText({
    name: "Fabián Mora",
    team: "Alabanza",
    url,
  });
  expect(text).toBe(
    `¡Hola, Fabián!\nTe invito a sumarte a *Alabanza* en Crono US.\n\nEntrá con este enlace. Es solo para vos y sirve una vez:\n${url}`,
  );
  const share = vi.fn().mockResolvedValue(undefined);
  await shareInvitation(url, { share }, text);
  // No separate url: some apps would paste the link twice.
  expect(share.mock.calls[0]![0]).toEqual({
    title: "Invitación a Crono US",
    text,
  });
  const writeText = vi.fn().mockResolvedValue(undefined);
  await shareInvitation(url, { clipboard: { writeText } }, text);
  expect(writeText).toHaveBeenCalledWith(text);
});
