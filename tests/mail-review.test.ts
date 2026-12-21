import { describe, expect, it } from "vitest";
import { MAIL_KINDS } from "@/lib/mail/kinds";
import { mailGroups } from "@/lib/mail-preferences";

// Avisos tanda 2 (S1-S3 of odd/tasks/avisos-tanda-2.md): «Un programa para
// revisar», one mail kind with two types: sent to review and returned.
const origin = "https://crono.example.invalid";
const to = "laura@ejemplo.org";
const meetingId = "00000000-0000-4000-8000-000000000003";
const base = { meetingId, title: "Reunión general", date: "2026-12-27" };
const kind = MAIL_KINDS.review;
const href = `${origin}/cronograma/${meetingId}`;

describe("the option", () => {
  it("is a switch of «Preguntas» that everybody sees", () => {
    for (const responsibleOf of [[], ["Música"]]) {
      const group = mailGroups(responsibleOf).find(
        (g) => g.title === "Preguntas",
      )!;
      expect(group.options).toContainEqual({
        kind: "review",
        label: "Un programa para revisar",
      });
    }
  });
});

describe("sent to review", () => {
  it("names the sender and opens the program", () => {
    const r = kind.render(
      { ...base, type: "pending", person: "Laura" },
      origin,
      to,
    );
    expect(r.subject).toBe("Hay un programa para revisar");
    expect(r.page.title).toBe("Hay un programa para revisar");
    expect(r.page.subtitle).toBe("Reunión general · Domingo 27 de diciembre");
    expect(r.text).toContain("Laura te lo mandó para que lo revises.");
    expect(r.text).toContain(`Revisar el programa: ${href}`);
    expect(r.text).toContain("Te llega porque podés publicar programas.");
    expect(r.page.action).toEqual({
      kind: "button",
      label: "Revisar el programa",
      href,
    });
    expect(r.page.footer).toBe("Te llega porque podés publicar programas.");
  });

  it("words it without a name", () => {
    const r = kind.render({ ...base, type: "pending" }, origin, to);
    expect(r.text).toContain("Te lo mandaron para que lo revises.");
    expect(r.text).not.toContain("undefined");
  });
});

describe("returned", () => {
  it("says there is a reason and the button opens the draft", () => {
    const r = kind.render(
      { ...base, type: "returned", person: "Marta" },
      origin,
      to,
    );
    expect(r.subject).toBe("Te devolvieron un programa");
    expect(r.page.title).toBe("Te devolvieron un programa");
    expect(r.page.subtitle).toBe("Reunión general · Domingo 27 de diciembre");
    expect(r.text).toContain(
      "Marta te dejó el motivo. Abrilo para leerlo y corregirlo.",
    );
    expect(r.text).toContain(`Ver el motivo: ${href}`);
    expect(r.page.action).toEqual({
      kind: "button",
      label: "Ver el motivo",
      href,
    });
    expect(r.page.footer).toBe("Te llega porque lo mandaste a revisar.");
  });

  it("words it without a name", () => {
    const r = kind.render({ ...base, type: "returned" }, origin, to);
    expect(r.text).toContain(
      "Te dejaron el motivo. Abrilo para leerlo y corregirlo.",
    );
  });
});

describe("the payload", () => {
  it("is notice mail", () => expect(kind.class).toBe("notice"));

  it("refuses a reason, a note or anything beyond names, titles and dates", () => {
    for (const type of ["pending", "returned"])
      for (const extra of [
        { reason: "Falta el sonido" },
        { note: "x" },
        { email: "a@b.org" },
      ])
        expect(() =>
          kind.render({ ...base, type, ...extra }, origin, to),
        ).toThrow();
  });

  it("refuses an unknown type or a bad id, date or title", () => {
    for (const bad of [
      { type: "other" },
      { type: "pending", meetingId: "x" },
      { type: "pending", date: "27/12" },
      { type: "pending", title: "" },
    ])
      expect(() => kind.render({ ...base, ...bad }, origin, to)).toThrow();
  });
});
