import { describe, expect, it } from "vitest";
import { MAIL_KINDS } from "@/lib/mail/kinds";
import { mailHtml } from "@/lib/notifications/mail-html";
import { mailGroups } from "@/lib/mail-preferences";

const origin = "https://crono.example.invalid";
const days = MAIL_KINDS.days;
const payload = {
  month: "2027-01-01",
  days: ["2027-01-03", "2027-01-06", "2027-01-10"],
  deadline: "2026-12-31",
};

describe("days", () => {
  it("is bulk mail", () => expect(days.class).toBe("bulk"));

  it("asks which days the person can serve, never which they cannot", () => {
    const r = days.render(payload, origin);
    expect(r.subject).toBe("¿Qué días de enero podés servir?");
    expect(r.page.title).toBe("¿Qué días de enero podés servir?");
    expect(r.page.subtitle).toBe("Marcalos antes del jueves 31 de diciembre");
    expect(r.page.action).toEqual({
      kind: "button",
      label: "Marcar mis días",
      href: `${origin}/mi-servicio?tab=disponibilidad`,
    });
    expect(r.page.footnote).toBe(
      "Si ya los marcaste, no hace falta hacer nada.",
    );
    expect(r.page.footer).toBe(
      "Llega una vez por mes, el día 20, y cuando tu Responsable lo pide.",
    );
    expect(r.text).toContain("REUNIONES DE ENERO");
    expect(r.text).toContain("Dom 3, Mié 6, Dom 10");
    expect(r.text).toContain(
      `Marcar mis días: ${origin}/mi-servicio?tab=disponibilidad`,
    );
    const everything = [r.subject, r.text, JSON.stringify(r.page)].join("\n");
    expect(everything).not.toMatch(/no pod[ée]s|no puedo|no podés/i);
  });

  it("lists the meetings as chips with the weekday and the day", () => {
    const html = mailHtml({
      ...days.render(payload, origin).page,
      origin,
      prefs: true,
    });
    expect(html).toContain("REUNIONES DE ENERO");
    for (const [wd, n] of [
      ["Dom", "3"],
      ["Mié", "6"],
      ["Dom", "10"],
    ])
      expect(html).toContain(
        `${wd}</span><br><strong style="font-size: 20px;">${n}</strong>`,
      );
    expect(html).toContain("Elegir qué avisos recibir");
  });

  it("says nothing of the deadline or the list when it has none", () => {
    const r = days.render({ month: "2027-03-01" }, origin);
    expect(r.subject).toBe("¿Qué días de marzo podés servir?");
    expect(r.page.subtitle).toBeUndefined();
    expect(r.text).not.toContain("REUNIONES DE");
    expect(r.text).not.toContain("Marcalos antes");
  });

  it("refuses a payload it does not know", () => {
    expect(() => days.render({ ...payload, extra: 1 }, origin)).toThrow();
    expect(() => days.render({ month: "enero" }, origin)).toThrow();
    expect(() => days.render({ ...payload, days: ["3"] }, origin)).toThrow();
  });
});

describe("mute option", () => {
  it("is listed so a person can switch it off", () => {
    const kinds = mailGroups([]).flatMap((g) => g.options.map((o) => o.kind));
    expect(kinds).toContain("days");
  });
});
