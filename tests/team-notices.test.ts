import { describe, expect, it } from "vitest";
import { MAIL_KINDS } from "@/lib/mail/kinds";
import { NOTICE_ROLE } from "@/lib/bandeja-lectura";
import {
  assignmentNoticeList,
  noticeKind,
  noticeLink,
  noticeText,
} from "@/lib/notifications/model";

// Avisos tanda 3 (S3, S5, S6 of odd/tasks/avisos-tanda-3.md): «Faltan
// responder» two days before and «Se canceló» for the Responsable of a team.
// Fictitious data only.
const origin = "https://crono.example.invalid";
const to = "laura@ejemplo.org";
const meetingId = "00000000-0000-4000-8000-000000000003";
const teamId = "00000000-0000-4000-8000-000000000004";

const pending = {
  title: "Reunión general",
  date: "2026-12-27",
  time: "10:00",
  team: "Música",
  teamId,
  people: ["Ana", "Luis", "Marta"],
  peopleTotal: 3,
  daysLeft: 2,
};
const cancelled = {
  title: "Reunión general",
  date: "2026-12-27",
  time: "10:00",
  teams: ["Música", "Sonido"],
};
const notice = (kind: string, payload: Record<string, unknown>) =>
  assignmentNoticeList.parse([
    {
      id: "00000000-0000-4000-8000-000000000001",
      kind,
      assignment_id: null,
      meeting_id: meetingId,
      payload_json: payload,
      created_at: "2026-12-21T12:00:00+00:00",
      read_at: null,
    },
  ])[0];

describe("the notices", () => {
  it("are notice kinds that read as information", () => {
    expect(noticeKind.options).toContain("team_pending");
    expect(noticeKind.options).toContain("team_cancelled");
    expect(NOTICE_ROLE.team_pending).toBe("lectura");
    expect(NOTICE_ROLE.team_cancelled).toBe("lectura");
  });

  it("team_pending says how many are missing and who", () => {
    expect(noticeText(notice("team_pending", pending))).toEqual({
      title: "Faltan responder 3 personas de Música",
      detail: "Reunión general · dom 27/12 · 10:00 · Ana, Luis y Marta",
    });
  });

  it("team_pending handles one person, a cut list and no time", () => {
    expect(
      noticeText(
        notice("team_pending", { ...pending, people: ["Ana"], peopleTotal: 1 }),
      ),
    ).toEqual({
      title: "Falta responder 1 persona de Música",
      detail: "Reunión general · dom 27/12 · 10:00 · Ana",
    });
    expect(
      noticeText(
        notice("team_pending", {
          ...pending,
          people: ["Ana", "Luis", "Marta", "Pedro", "Sofía"],
          peopleTotal: 7,
        }),
      ).detail,
    ).toBe(
      "Reunión general · dom 27/12 · 10:00 · Ana, Luis, Marta, Pedro, Sofía y 2 más",
    );
    expect(
      noticeText(notice("team_pending", { ...pending, time: undefined }))
        .detail,
    ).toBe("Reunión general · dom 27/12 · Ana, Luis y Marta");
  });

  it("team_pending leads to the places of the meeting", () => {
    expect(noticeLink("team_pending", meetingId)).toEqual({
      href: `/cronograma/${meetingId}/personas`,
      label: "Ver los puestos",
    });
  });

  it("team_cancelled says which teams no longer have to get ready", () => {
    expect(noticeText(notice("team_cancelled", cancelled))).toEqual({
      title: "Se canceló Reunión general",
      detail: "dom 27/12 · 10:00 · Música y Sonido ya no tienen que prepararse",
    });
    expect(
      noticeText(notice("team_cancelled", { ...cancelled, teams: ["Música"] })),
    ).toEqual({
      title: "Se canceló Reunión general",
      detail: "dom 27/12 · 10:00 · Música ya no tiene que prepararse",
    });
    expect(
      noticeText(
        notice("team_cancelled", {
          ...cancelled,
          teams: ["Música", "Sonido", "Apoyo"],
        }),
      ).detail,
    ).toBe(
      "dom 27/12 · 10:00 · Música, Sonido y Apoyo ya no tienen que prepararse",
    );
  });
});

describe("the mail of team_pending", () => {
  const kind = MAIL_KINDS.team_pending;
  const payload = { ...pending, meetingId };
  delete (payload as Record<string, unknown>).daysLeft;

  it("is notice mail", () => expect(kind.class).toBe("notice"));

  it("has the subject with the meeting and the day, the names and the button", () => {
    const r = kind.render(payload, origin, to);
    expect(r.subject).toBe(
      "Faltan responder 3 de Música: Reunión general, domingo 27 de diciembre",
    );
    expect(r.page.title).toBe("Faltan responder 3 personas de Música");
    expect(r.page.subtitle).toBe("Reunión general · Domingo 27 de diciembre");
    expect(r.text).toContain("Faltan responder: Ana, Luis y Marta");
    expect(r.page.action).toEqual({
      kind: "button",
      label: "Ver los puestos",
      href: `${origin}/cronograma/${meetingId}/personas`,
    });
    expect(r.text).toContain(
      `Ver los puestos: ${origin}/cronograma/${meetingId}/personas`,
    );
    expect(r.text).toContain("Te llega porque sos Responsable de Música.");
    expect(r.page.footer).toBe("Te llega porque sos Responsable de Música.");
    expect(r.text).not.toMatch(/Coordinador/i);
  });

  it("singular, and names beyond the list", () => {
    expect(
      kind.render({ ...payload, people: ["Ana"], peopleTotal: 1 }, origin, to)
        .subject,
    ).toBe(
      "Falta responder 1 de Música: Reunión general, domingo 27 de diciembre",
    );
    const r = kind.render(
      { ...payload, people: ["Ana", "Luis"], peopleTotal: 5 },
      origin,
      to,
    );
    expect(r.subject).toBe(
      "Faltan responder 5 de Música: Reunión general, domingo 27 de diciembre",
    );
    expect(r.text).toContain("Faltan responder: Ana, Luis y 3 más");
  });

  it("tells a stand-in why they get it, without the word Coordinador", () => {
    const r = kind.render({ ...payload, standIn: true }, origin, to);
    expect(r.text).toContain(
      "Te llega porque Música no tiene Responsable disponible.",
    );
    expect(r.page.footer).toBe(
      "Te llega porque Música no tiene Responsable disponible.",
    );
    expect(r.text).not.toMatch(/Coordinador/i);
  });

  it("refuses a payload with anything beyond names, titles and dates", () => {
    for (const extra of [{ note: "x" }, { email: "a@b.org" }, { phone: "1" }])
      expect(() => kind.render({ ...payload, ...extra }, origin, to)).toThrow();
    expect(() =>
      kind.render({ ...payload, meetingId: "x" }, origin, to),
    ).toThrow();
    expect(() => kind.render({ ...payload, people: [] }, origin, to)).toThrow();
  });
});

describe("the mail of team_cancelled", () => {
  const kind = MAIL_KINDS.team_cancelled;
  const payload = { ...cancelled, meetingId };

  it("is notice mail", () => expect(kind.class).toBe("notice"));

  it("says it and that nothing has to be done", () => {
    const r = kind.render(payload, origin, to);
    expect(r.subject).toBe(
      "Se canceló: Reunión general, domingo 27 de diciembre",
    );
    expect(r.text).toContain("Música y Sonido ya no tienen que prepararse");
    expect(r.text).toContain("No hace falta que hagas nada.");
    expect(r.text).toContain(`Ver en tu Bandeja: ${origin}/bandeja?tab=leer`);
    expect(r.page.action).toEqual({
      kind: "link",
      label: "Ver en tu Bandeja",
      href: `${origin}/bandeja?tab=leer`,
    });
    expect(r.page.footer).toBe(
      "Te llega porque sos Responsable de Música y Sonido.",
    );
    expect(r.text).not.toMatch(/Coordinador/i);
  });

  it("singular", () => {
    const r = kind.render({ ...payload, teams: ["Música"] }, origin, to);
    expect(r.text).toContain("Música ya no tiene que prepararse");
    expect(r.page.footer).toBe("Te llega porque sos Responsable de Música.");
  });

  it("refuses a payload with anything beyond names, titles and dates", () => {
    for (const extra of [{ note: "x" }, { reason: "y" }, { email: "a@b.org" }])
      expect(() => kind.render({ ...payload, ...extra }, origin, to)).toThrow();
    expect(() => kind.render({ ...payload, teams: [] }, origin, to)).toThrow();
  });
});
