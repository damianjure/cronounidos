import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { assignmentMail } from "@/lib/notifications/assignment-email";
import { MAIL_KINDS } from "@/lib/mail/kinds";
import { outboxMail } from "@/lib/mail/outbox";

// One style for every mail (owner, 30/12/2026): Tinta, and a subject that says
// what happened, in which meeting and on which day.
const origin = "https://crono.example.invalid";
const id = "00000000-0000-4000-8000-000000000003";
const m = { meetingId: id, title: "Reunión general", date: "2027-01-03" };
const team = { ...m, teamId: id, team: "Alabanza" };
const lists = { people: ["Martín", "Sofía"], peopleTotal: 2 };
const published = { ...team, ...lists, open: [], openTotal: 0 };
const about = "Reunión general, domingo 3 de enero";

it.each([
  ["team_published", published, `Se publicó: ${about}`],
  [
    "team_published",
    { ...published, update: true, teamChanged: true },
    `Cambió tu equipo: ${about}`,
  ],
  [
    "team_published",
    { ...published, update: true, previousDate: "2027-01-10" },
    `Cambió el día: ${about}`,
  ],
  [
    "team_published",
    { ...published, update: true, time: "10:00", previousTime: "09:00" },
    `Cambió el horario: ${about}`,
  ],
  ["team_cancelled", { ...m, teams: ["Alabanza"] }, `Se canceló: ${about}`],
  [
    "team_pending",
    { ...team, ...lists },
    `Faltan responder 2 de Alabanza: ${about}`,
  ],
  [
    "team_pending",
    { ...team, people: ["Martín"], peopleTotal: 1 },
    `Falta responder 1 de Alabanza: ${about}`,
  ],
  ["review", { ...m, type: "pending" }, `Programa para revisar: ${about}`],
  [
    "review",
    { ...m, type: "returned" },
    `Te devolvieron un programa: ${about}`,
  ],
  [
    "request",
    { ...m, type: "lyrics", songs: 2 },
    `Letras para revisar: ${about}`,
  ],
  [
    "request",
    {
      ...m,
      type: "task",
      person: "Martín",
      activity: "Video de apertura",
      team: "Producción",
    },
    "Martín te ofrece una tarea: Video de apertura, domingo 3 de enero",
  ],
])(
  "the subject of %s names the meeting and the day: %#",
  (kind, p, subject) => {
    expect(MAIL_KINDS[kind]!.render(p, origin).subject).toBe(subject);
  },
);

it("words a changed time and a question without a stray comma", () => {
  const base = { ...m, time: "10:00", roles: ["Voz"] };
  expect(
    assignmentMail({ ...base, kind: "schedule_changed" }, origin).subject,
  ).toBe(`Cambió el horario: ${about}`);
  const asked = assignmentMail(
    { meetingId: id, date: m.date, roles: [], kind: "availability_asked" },
    origin,
  );
  expect(asked.subject).toBe("¿Podés el domingo 3 de enero?");
  expect(asked.text).toContain("¿Podés el domingo 3 de enero?");
});

it("uses one word, «puesto», for what a person covers", () => {
  const mails = [
    MAIL_KINDS.meeting_reminder!.render(
      { ...m, place: ["Voz"], hour: 18 },
      origin,
    ),
    MAIL_KINDS.assignment_no_answer!.render(
      { ...m, place: "Voz", days: 3 },
      origin,
    ),
    MAIL_KINDS.team_published!.render(
      { ...published, open: ["Bajo"], openTotal: 1 },
      origin,
    ),
    MAIL_KINDS.team_published!.render(published, origin),
    MAIL_KINDS.week!.render(
      {
        from: "2027-01-04",
        open: [{ meetingId: id, role: "Bajo", date: m.date }],
        openTotal: 2,
      },
      origin,
    ),
  ];
  for (const mail of mails) {
    expect(JSON.stringify(mail)).toMatch(/puesto/i);
    expect(JSON.stringify(mail)).not.toMatch(/lugar/i);
  }
});

it("says that what expired is an invitation", () => {
  const r = MAIL_KINDS.invitation_expired!.render(
    { person: "Martín", days: 30 },
    origin,
  );
  expect([r.subject, r.page.title]).toEqual([
    "Venció la invitación de Martín",
    "Venció la invitación de Martín",
  ]);
});

it("draws every mail in Tinta, a cancelled meeting included", () => {
  const cancelled = {
    ...m,
    roles: ["Voz"],
    kind: "meeting_cancelled" as const,
  };
  const mails = [
    assignmentMail(cancelled, origin).html,
    assignmentMail({ ...cancelled, kind: "assigned" }, origin).html,
    outboxMail(
      MAIL_KINDS.team_cancelled!,
      { ...m, teams: ["Alabanza"] },
      origin,
      "notice",
    ).html,
    ...[
      "invite",
      "confirmation",
      "recovery",
      "password_changed_notification",
    ].map((f) => readFileSync(`supabase/templates/${f}.html`, "utf8")),
  ];
  for (const html of mails) {
    expect(html).toMatch(/bgcolor="#1b1b1f"/);
    expect(html).not.toMatch(/#71435e|#24232b|#504953|#e2e6eb/i);
  }
});
