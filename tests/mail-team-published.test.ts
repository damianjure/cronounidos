import { describe, expect, it } from "vitest";
import { MAIL_KINDS } from "@/lib/mail/kinds";
import { mailGroups } from "@/lib/mail-preferences";
import { NOTICE_ROLE } from "@/lib/bandeja-lectura";
import {
  assignmentNoticeList,
  noticeKind,
  noticeLink,
  noticeText,
} from "@/lib/notifications/model";

// Avisos tanda 1 (S6-S9 of odd/tasks/avisos-tanda-1.md): «Se publicó una
// reunión con tu equipo», one notice and one mail per team and Responsable.
const origin = "https://crono.example.invalid";
const to = "laura@ejemplo.org";
const meetingId = "00000000-0000-4000-8000-000000000003";
const teamId = "00000000-0000-4000-8000-000000000004";

const base = {
  title: "Reunión general",
  date: "2026-12-27",
  time: "10:00",
  team: "Música",
  teamId,
  people: ["Ana", "Luis", "Marta", "Pedro"],
  peopleTotal: 4,
  open: ["Bajo"],
  openTotal: 1,
};
const notice = (extra: Record<string, unknown> = {}) =>
  assignmentNoticeList.parse([
    {
      id: "00000000-0000-4000-8000-000000000001",
      kind: "team_published",
      assignment_id: null,
      meeting_id: meetingId,
      payload_json: { ...base, ...extra },
      created_at: "2026-12-21T12:00:00+00:00",
      read_at: null,
    },
  ])[0];

describe("the notice", () => {
  it("is a notice kind that reads as information", () => {
    expect(noticeKind.options).toContain("team_published");
    expect(NOTICE_ROLE.team_published).toBe("lectura");
  });

  it("says who is placed and which place is open", () => {
    expect(noticeText(notice())).toEqual({
      title: "Se publicó Reunión general",
      detail:
        "dom 27/12 · 10:00 · Música · 4 personas · 1 lugar sin cubrir: Bajo",
    });
  });

  it("says the team is complete when nothing is open", () => {
    expect(noticeText(notice({ open: [], openTotal: 0 })).detail).toBe(
      "dom 27/12 · 10:00 · Música · 4 personas · equipo completo",
    );
  });

  it("handles one person, nobody, and several open places", () => {
    expect(
      noticeText(notice({ people: ["Ana"], peopleTotal: 1 })).detail,
    ).toContain("· 1 persona ·");
    expect(noticeText(notice({ people: [], peopleTotal: 0 })).detail).toContain(
      "· sin personas ·",
    );
    expect(
      noticeText(
        notice({ open: ["Bajo", "Guitarra", "Guitarra"], openTotal: 3 }),
      ).detail,
    ).toContain("3 lugares sin cubrir: Bajo y Guitarra ×2");
    expect(
      noticeText(notice({ open: ["A", "B", "C", "D", "E"], openTotal: 7 }))
        .detail,
    ).toContain("7 lugares sin cubrir: A, B, C, D, E y 2 más");
  });

  it("leaves the time out when the meeting has none", () => {
    expect(noticeText(notice({ time: undefined })).detail).toMatch(
      /^dom 27\/12 · Música/,
    );
  });

  it("says the team changed on a republish that changed people or places", () => {
    expect(
      noticeText(notice({ update: true, teamChanged: true })),
    ).toMatchObject({ title: "Cambió tu equipo en Reunión general" });
  });

  it("says the day or the hour changed when only that changed", () => {
    const day = noticeText(
      notice({ update: true, previousDate: "2026-12-20" }),
    );
    expect(day.title).toBe("Cambió el día de Reunión general");
    expect(day.detail).toContain(
      "Ahora dom 27/12 · 10:00 (antes dom 20/12 · 10:00)",
    );
    expect(
      noticeText(notice({ update: true, previousTime: "09:00" })).title,
    ).toBe("Cambió el horario de Reunión general");
  });

  it("opens the screen where a Responsable sees the places of the team", () => {
    expect(noticeLink("team_published", meetingId)).toEqual({
      href: `/cronograma/${meetingId}/personas`,
      label: "Ver los puestos",
    });
  });
});

describe("the mute switch", () => {
  it("is an option of «Como Responsable», not of everybody", () => {
    expect(mailGroups([]).flatMap((g) => g.options)).not.toContainEqual(
      expect.objectContaining({ kind: "team_published" }),
    );
    const group = mailGroups(["Música"]).at(-1)!;
    expect(group.title).toBe("Como Responsable de Música");
    expect(group.options).toContainEqual({
      kind: "team_published",
      label: "Se publicó una reunión con tu equipo",
    });
  });
});

describe("the mail", () => {
  const kind = MAIL_KINDS.team_published;
  const payload = { ...base, meetingId };

  it("is notice mail", () => expect(kind.class).toBe("notice"));

  it("lists who is placed and which places are open", () => {
    const r = kind.render(payload, origin, to);
    expect(r.subject).toBe("Se publicó Reunión general");
    expect(r.page.title).toBe("Se publicó Reunión general");
    expect(r.text).toContain("Domingo 27 de diciembre · 10:00");
    expect(r.text).toContain("Equipo: Música");
    expect(r.text).toContain("Quiénes quedaron: Ana, Luis, Marta y Pedro");
    expect(r.text).toContain("Sin cubrir: Bajo");
    expect(r.text).toContain(
      `Cubrir los lugares: ${origin}/cronograma/${meetingId}/personas`,
    );
    expect(r.page.action).toEqual({
      kind: "button",
      label: "Cubrir los lugares",
      href: `${origin}/cronograma/${meetingId}/personas`,
    });
    expect(r.text).not.toMatch(/Coordinador/i);
  });

  it("does not call a team with nobody and no place complete", () => {
    const empty = {
      people: [],
      peopleTotal: 0,
      open: [],
      openTotal: 0,
      update: true,
      teamChanged: true,
    };
    const r = kind.render({ ...payload, ...empty }, origin, to);
    expect(r.text).toContain("Quiénes quedaron: Nadie\nLugares: Ninguno\n");
    expect(r.page.preheader).toContain("sin personas ni puestos");
    const n = noticeText(notice(empty));
    expect(n.detail).toContain("sin personas ni puestos");
    expect(n.detail).not.toContain("completo");
  });

  it("does not count a repeated role as places left out of the list", () => {
    const r = kind.render(
      { ...payload, open: ["Bajo", "Guitarra", "Guitarra"], openTotal: 3 },
      origin,
      to,
    );
    expect(r.text).toContain("Sin cubrir: Bajo y Guitarra ×2\n");
  });

  it("says the team is complete and links to the places", () => {
    const r = kind.render({ ...payload, open: [], openTotal: 0 }, origin, to);
    expect(r.text).toContain("Lugares: equipo completo");
    expect(r.page.action).toMatchObject({ label: "Ver el equipo" });
  });

  it("counts people and places beyond the lists", () => {
    const r = kind.render(
      {
        ...payload,
        people: ["Ana", "Luis"],
        peopleTotal: 5,
        open: ["Bajo", "Guitarra"],
        openTotal: 3,
      },
      origin,
      to,
    );
    expect(r.text).toContain("Quiénes quedaron: Ana, Luis y 3 más");
    expect(r.text).toContain("Sin cubrir: Bajo, Guitarra y 1 más");
    expect(r.page.preheader).toContain("3 lugares sin cubrir");
  });

  it("words a republish as the notice does", () => {
    expect(
      kind.render({ ...payload, update: true, teamChanged: true }, origin, to)
        .subject,
    ).toBe("Cambió tu equipo en Reunión general");
    expect(
      kind.render(
        { ...payload, update: true, previousDate: "2026-12-20" },
        origin,
        to,
      ).subject,
    ).toBe("Cambió el día de Reunión general");
    expect(
      kind.render(
        { ...payload, update: true, previousTime: "09:00" },
        origin,
        to,
      ).subject,
    ).toBe("Cambió el horario de Reunión general");
  });

  it("refuses a payload with anything beyond names, titles and dates", () => {
    for (const extra of [{ note: "x" }, { email: "a@b.org" }, { phone: "1" }])
      expect(() => kind.render({ ...payload, ...extra }, origin, to)).toThrow();
    expect(() =>
      kind.render({ ...payload, meetingId: "x" }, origin, to),
    ).toThrow();
  });
});
