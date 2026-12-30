import { describe, expect, it } from "vitest";
import { MAIL_KINDS } from "@/lib/mail/kinds";
import { NOTICE_ROLE } from "@/lib/bandeja-lectura";
import {
  noticeKind,
  noticeLink,
  noticeText,
  parseNoticeList,
  type NoticeKind,
} from "@/lib/notifications/model";

// Ficha 3 (owner, 29/12/2026): what the answer says and where it leads.
// Fictitious data only.
const meetingId = "00000000-0000-4000-8000-000000000003";
const teamId = "00000000-0000-4000-8000-000000000004";
const rehearsal = {
  title: "Ensayo del jueves",
  date: "2026-12-31",
  time: "20:00",
  team: "Multimedia",
};
const sunday = { title: "Reunión general", date: "2026-12-27", time: "10:00" };
const task = { ...sunday, activity: "Subir el video", teamId };
const row = (
  kind: string,
  payload: Record<string, unknown>,
  meeting: string | null = meetingId,
) => {
  const [n] = parseNoticeList([
    {
      id: "00000000-0000-4000-8000-000000000001",
      kind,
      assignment_id: null,
      meeting_id: meeting,
      payload_json: payload,
      created_at: "2026-12-29T12:00:00+00:00",
      read_at: null,
    },
  ]);
  expect(n, `${kind} is a notice the app knows`).toBeDefined();
  return {
    ...noticeText(n),
    href: noticeLink(n.kind, n.meeting_id, null, n.payload_json)?.href ?? null,
  };
};
const seats = `/cronograma/${meetingId}/personas`;
const area = `/mi-area?area=${teamId}&meeting=${meetingId}`;

describe("the answer to who asked", () => {
  it("a team and a rehearsal", () => {
    expect(row("rehearsal_declined", rehearsal)).toEqual({
      title: "Multimedia no va al ensayo",
      detail:
        "Ensayo del jueves · jue 31/12 · 20:00 · Podés invitar a otro equipo",
      href: seats,
    });
    expect(row("rehearsal_accepted", rehearsal)).toEqual({
      title: "Multimedia va al ensayo",
      detail: "Ensayo del jueves · jue 31/12 · 20:00",
      href: seats,
    });
  });

  it("a team that said no to the new day: only who invited is sent to invite", () => {
    const own = row("rehearsal_team_withdrawn", {
      ...rehearsal,
      declined: true,
      reinvite: true,
    });
    expect(own.title).toBe("Multimedia no va al ensayo");
    expect(own.detail).toMatch(/ · Podés invitar a otro equipo$/);
    expect(own.href).toBe(seats);
    const theirs = row("rehearsal_team_withdrawn", {
      ...rehearsal,
      declined: true,
    });
    expect(theirs.detail).not.toContain("Podés invitar");
    expect(theirs.href).toBeNull();
  });

  it("a person asked for another team", () => {
    const asked = {
      title: "",
      date: "2026-12-29",
      team: "Sonido",
      person: "Tomás Benítez",
      teamId,
    };
    expect(row("join_request_declined", asked, null)).toEqual({
      title: "Sonido no suma a Tomás Benítez",
      detail: "Podés pedir a otra persona o a otro equipo",
      href: `/mi-area/equipo?area=${teamId}&tab=personas`,
    });
    expect(row("join_request_accepted", asked, null)).toEqual({
      title: "Sonido suma a Tomás Benítez",
      detail: "Falta que la persona acepte",
      href: `/mi-area/equipo?area=${teamId}&tab=personas`,
    });
  });

  it("a replacement during the meeting", () => {
    expect(
      row("live_replacement_declined", {
        ...sunday,
        person: "Ana Demo",
        role: "Guitarra",
        team: "Música",
      }),
    ).toEqual({
      title: "Ana Demo no puede hacer el reemplazo en Guitarra",
      detail:
        "Reunión general · dom 27/12 · 10:00 · Podés proponer a otra persona",
      href: `${seats}?reemplazos=1#reemplazos`,
    });
  });

  it("a proposed task", () => {
    const detail = "Reunión general · dom 27/12 · 10:00";
    expect(
      row("task_responsible_accepted", { ...task, person: "Camila" }),
    ).toEqual({
      title: "Camila tomó «Subir el video»",
      detail,
      href: area,
    });
    expect(row("task_responsible_withdrawn", task)).toEqual({
      title: "Ya no hace falta que te encargues de «Subir el video»",
      detail,
      href: area,
    });
    expect(row("task_proposal_accepted", { ...task, team: "Música" })).toEqual({
      title: "Música aceptó la tarea «Subir el video»",
      detail,
      href: area,
    });
    expect(row("task_proposal_declined", { ...task, team: "Música" })).toEqual({
      title: "Música no aceptó la tarea «Subir el video»",
      detail,
      href: area,
    });
  });

  it("all of them only inform and none is mailed", () => {
    for (const kind of [
      "rehearsal_accepted",
      "rehearsal_declined",
      "join_request_accepted",
      "join_request_declined",
      "live_replacement_declined",
      "task_responsible_accepted",
      "task_responsible_withdrawn",
      "task_proposal_accepted",
      "task_proposal_declined",
    ]) {
      expect(noticeKind.options).toContain(kind);
      expect(NOTICE_ROLE[kind as NoticeKind]).toBe("lectura");
      expect(MAIL_KINDS).not.toHaveProperty(kind);
    }
  });
});
