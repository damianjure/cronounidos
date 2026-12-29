import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  assignmentNotice,
  assignmentNoticeList,
  canRespond,
  isPlannerNotice,
  noticeKind,
  noticeLink,
  noticeText,
} from "@/lib/notifications/model";
const payload = {
  title: "Reunión pública",
  date: "2099-10-25",
  time: "10:00",
  team: "Media",
  role: "Operador de stream",
};
const notice = (
  kind: string,
  extra: Record<string, string | number | boolean | string[]> = {},
) =>
  assignmentNoticeList.parse([
    {
      id: "00000000-0000-4000-8000-000000000001",
      kind,
      assignment_id: "00000000-0000-4000-8000-000000000002",
      meeting_id: "00000000-0000-4000-8000-000000000003",
      payload_json: { ...payload, ...extra },
      created_at: "2099-10-20T12:00:00+00:00",
      read_at: null,
    },
  ])[0];
it("assigned names the role, meeting, date and 24h time", () => {
  expect(noticeText(notice("assigned"))).toEqual({
    title: "Te asignaron como Operador de stream",
    detail: "Reunión pública · 25 de octubre de 2099 · 10:00 · Media",
  });
});
it("a role notice names its activity, so one person's notices differ", () => {
  const a = noticeText(notice("assigned", { activity: "Alabanza" }));
  const b = noticeText(notice("assigned", { activity: "Predicación" }));
  expect(a.title).toBe(b.title);
  expect(a.detail).toBe(
    "Actividad: Alabanza · Reunión pública · 25 de octubre de 2099 · 10:00 · Media",
  );
  expect(a.detail).not.toBe(b.detail);
  expect(
    noticeText(notice("removed", { activity: "Alabanza" })).detail,
  ).toContain("Actividad: Alabanza");
});
it("falls back to the activity, then to a generic assignment", () => {
  const byActivity = assignmentNoticeList.parse([
    {
      ...notice("assigned"),
      payload_json: {
        title: "R",
        date: "2099-10-25",
        time: "10:00",
        activity: "Bienvenida",
      },
    },
  ])[0];
  expect(noticeText(byActivity).title).toBe("Te asignaron en Bienvenida");
  const bare = assignmentNoticeList.parse([
    { ...notice("assigned"), payload_json: { title: "R", date: "2099-10-25" } },
  ])[0];
  expect(noticeText(bare)).toEqual({
    title: "Te asignaron en una reunión",
    detail: "R · 25 de octubre de 2099",
  });
});
it("removed, cancelled and schedule changes read as plain sentences", () => {
  expect(noticeText(notice("removed")).title).toBe(
    "Ya no tenés la asignación de Operador de stream",
  );
  expect(noticeText(notice("meeting_cancelled")).title).toBe(
    "Se canceló Reunión pública",
  );
  expect(
    noticeText(
      notice("schedule_changed", { time: "11:30", previousTime: "10:00" }),
    ),
  ).toEqual({
    title: "Cambió el horario de Reunión pública",
    detail:
      "Ahora 25 de octubre de 2099 · 11:30 (antes 25 de octubre de 2099 · 10:00) · Operador de stream",
  });
  expect(
    noticeText(
      notice("schedule_changed", {
        previousDate: "2099-10-24",
        previousTime: "10:00",
      }),
    ).detail,
  ).toContain("(antes 24 de octubre de 2099 · 10:00)");
});
it("schedule_changed says what changed in order, length and songs", () => {
  const text = noticeText(
    notice("schedule_changed", {
      activity: "Alabanza",
      blockOrder: 1,
      previousBlockOrder: 3,
      durationMin: 15,
      previousDurationMin: 10,
      songs: ["Canción A (A)", "Canción B"],
      previousSongs: ["Canción A (G)"],
    }),
  );
  expect(text.title).toBe("Cambió tu actividad Alabanza");
  expect(text.detail).toContain("Orden: pasa del puesto 3 al 1");
  expect(text.detail).toContain("Duración: de 10 a 15 min");
  expect(text.detail).toContain(
    "Canciones: ahora Canción A (A), Canción B (antes Canción A (G))",
  );
  // A pure time change keeps its historical wording.
  expect(
    noticeText(
      notice("schedule_changed", { time: "11:30", previousTime: "10:00" }),
    ).title,
  ).toBe("Cambió el horario de Reunión pública");
  // Songs removed entirely.
  expect(
    noticeText(notice("schedule_changed", { previousSongs: ["Canción A (G)"] }))
      .detail,
  ).toContain("Canciones: ahora sin canciones (antes Canción A (G))");
});
it("only assignments still offered can be answered from the notice", () => {
  expect(canRespond("assigned")).toBe(true);
  expect(canRespond("schedule_changed")).toBe(true);
  expect(canRespond("removed")).toBe(false);
  expect(canRespond("meeting_cancelled")).toBe(false);
});
it("rejects unknown kinds instead of rendering them", () => {
  expect(() => notice("something_else")).toThrow();
});
it("reminders invite an answer; planning notices name the person and point to Puestos", () => {
  expect(noticeText(notice("reminder_pending"))).toEqual({
    title: "Recordatorio: confirmá tu asignación como Operador de stream",
    detail: "Reunión pública · 25 de octubre de 2099 · 10:00 · Media",
  });
  expect(canRespond("reminder_pending")).toBe(true);
  expect(
    noticeText(
      notice("planner_unavailable_response", { person: "Ana Ficticia" }),
    ),
  ).toEqual({
    title: "Ana Ficticia respondió que no puede",
    detail:
      "Operador de stream · Reunión pública · 25 de octubre de 2099 · 10:00 · Media",
  });
  expect(
    noticeText(
      notice("planner_unavailable_response", {
        person: "Ana Ficticia",
        leftTeam: true,
      }),
    ).title,
  ).toBe("Ana Ficticia dejó el equipo");
  expect(
    noticeText(
      notice("planner_unavailability_conflict", { person: "Ana Ficticia" }),
    ).title,
  ).toBe("Ana Ficticia marcó que no está disponible ese día");
  expect(
    noticeText(
      notice("planner_unavailable_response", {
        person: "Ana Ficticia",
        reason: "Viajo ese día",
      }),
    ).detail,
  ).toContain("Motivo: Viajo ese día");
  // No reason written: no «Motivo» line at all (owner, 04/12/2026).
  expect(
    noticeText(
      notice("planner_unavailable_response", { person: "Ana Ficticia" }),
    ).detail,
  ).not.toContain("Motivo");
  expect(canRespond("planner_unavailable_response")).toBe(false);
  expect(isPlannerNotice("planner_unavailability_conflict")).toBe(true);
  expect(isPlannerNotice("assigned")).toBe(false);
});
it("the «Aún no lo sé» notice to planning names the person, the days left and points to Puestos", () => {
  expect(
    noticeText(
      notice("planner_unsure_pending", { person: "Ana Ficticia", daysLeft: 2 }),
    ),
  ).toEqual({
    title: "Ana Ficticia sigue sin saber si puede",
    detail:
      "Respondió «Aún no lo sé»; faltan 2 días · Operador de stream · Reunión pública · 25 de octubre de 2099 · 10:00 · Media",
  });
  expect(isPlannerNotice("planner_unsure_pending")).toBe(true);
  expect(canRespond("planner_unsure_pending")).toBe(false);
});
it("swap notices name who asked, who would cover, and the outcome", () => {
  expect(
    noticeText(
      notice("planner_swap_request", {
        person: "Ana Ficticia",
        proposedPerson: "Beto Ficticio",
      }),
    ),
  ).toEqual({
    title: "Ana Ficticia pidió un cambio con Beto Ficticio",
    detail:
      "Operador de stream · Reunión pública · 25 de octubre de 2099 · 10:00 · Media",
  });
  expect(isPlannerNotice("planner_swap_request")).toBe(true);
  expect(noticeText(notice("swap_rejected")).title).toBe(
    "Coordinación rechazó tu pedido de cambio",
  );
  expect(canRespond("swap_rejected")).toBe(false);
});
it("a live message shows its text and who it was for, without actions", () => {
  const n = notice("live_message", {
    message: "Subir al escenario",
    audience: "Música",
  });
  expect(noticeText(n)).toEqual({
    title: "Subir al escenario",
    detail: "Mensaje en vivo para Música · Reunión pública",
  });
  expect(canRespond(n.kind)).toBe(false);
  expect(isPlannerNotice(n.kind)).toBe(false);
});
it("the live banner shows the newest unread live message from the last 15 minutes", async () => {
  const { latestLiveMessage } = await import("@/lib/notifications/model");
  const at = (minutesAgo: number) =>
    new Date(
      Date.parse("2099-10-20T12:00:00Z") - minutesAgo * 60000,
    ).toISOString();
  const base = {
    assignment_id: null,
    meeting_id: "00000000-0000-4000-8000-000000000003",
    payload_json: { ...payload, message: "Cortar ya", audience: "Música" },
    read_at: null,
  };
  const list = assignmentNoticeList.parse([
    {
      ...base,
      id: "00000000-0000-4000-8000-000000000011",
      kind: "live_message",
      created_at: at(20),
    },
    {
      ...base,
      id: "00000000-0000-4000-8000-000000000012",
      kind: "live_message",
      created_at: at(2),
    },
    {
      ...base,
      id: "00000000-0000-4000-8000-000000000013",
      kind: "assigned",
      created_at: at(1),
    },
    {
      ...base,
      id: "00000000-0000-4000-8000-000000000014",
      kind: "live_message",
      created_at: at(5),
      read_at: at(4),
    },
  ]);
  const now = Date.parse("2099-10-20T12:00:00Z");
  expect(latestLiveMessage(list, now)?.id).toBe(
    "00000000-0000-4000-8000-000000000012",
  );
  expect(latestLiveMessage(list, now + 30 * 60000)).toBeNull();
  expect(latestLiveMessage([], now)).toBeNull();
});

describe("task notices", () => {
  const notice = (
    kind:
      | "task_assigned"
      | "task_removed"
      | "task_reset"
      | "task_cancelled"
      | "task_reactivated"
      | "task_reminder"
      | "task_overdue"
      | "primary_function_changed"
      | "live_replacement_needed"
      | "rehearsal_team_withdrawn"
      | "replacement_needed"
      | "live_replacement_proposed"
      | "live_replacement_accepted"
      | "task_needs_responsible"
      | "task_responsible_offer"
      | "task_responsible_declined",
    reason?: string,
  ) =>
    assignmentNotice.parse({
      id: "11111111-1111-4111-8111-111111111111",
      kind,
      assignment_id: null,
      meeting_id: "22222222-2222-4222-8222-222222222222",
      payload_json: {
        title: "Domingo",
        date: "2026-11-01",
        team: "Multimedia",
        activity: "Letras",
        ...(reason ? { reason } : {}),
      },
      created_at: "2026-10-28T10:00:00Z",
      read_at: null,
    });
  it("says what happened to the task", () => {
    expect(noticeText(notice("task_assigned")).title).toBe(
      "Te asignaron la tarea «Letras»",
    );
    expect(noticeText(notice("task_removed")).title).toBe(
      "Ya no tenés la tarea «Letras»",
    );
    expect(noticeText(notice("task_reset")).title).toContain(
      "volvió a pendiente",
    );
  });
  it("tells when a task was cancelled (with the reason) or reactivated", () => {
    const cancelled = noticeText(notice("task_cancelled", "Ya no hace falta"));
    expect(cancelled.title).toBe("Se canceló la tarea «Letras»");
    expect(cancelled.detail).toContain("Motivo: Ya no hace falta");
    expect(noticeText(notice("task_reactivated")).title).toBe(
      "Se reactivó la tarea «Letras»",
    );
    expect(canRespond("task_cancelled")).toBe(false);
  });
  it("says when a task needs a responsible and about the proposal", () => {
    expect(noticeText(notice("task_needs_responsible")).title).toBe(
      "La tarea «Letras» necesita responsable",
    );
    expect(noticeText(notice("task_responsible_offer")).title).toBe(
      "Te propusieron encargarte de la tarea «Letras»",
    );
    expect(noticeText(notice("task_responsible_declined")).title).toContain(
      "no aceptó encargarse",
    );
  });
  it("groups reminders and says when tasks expired", () => {
    expect(noticeText(notice("task_reminder")).title).toBe(
      "Mañana vence una tarea",
    );
    expect(noticeText(notice("task_overdue")).title).toBe(
      "Se venció una tarea",
    );
    expect(canRespond("task_reminder")).toBe(false);
  });
  it("tells about a primary function change", () => {
    expect(noticeText(notice("primary_function_changed")).title).toContain(
      "función principal",
    );
    expect(canRespond("primary_function_changed")).toBe(false);
  });
  it("tells about a team withdrawn from a rehearsal", () => {
    expect(noticeText(notice("rehearsal_team_withdrawn")).title).toContain(
      "retirado",
    );
    expect(canRespond("rehearsal_team_withdrawn")).toBe(false);
    const declined = notice("rehearsal_team_withdrawn");
    declined.payload_json.declined = true;
    expect(noticeText(declined).title).toBe("Multimedia no va al ensayo");
  });
  it("tells about live replacement", () => {
    for (const k of [
      "live_replacement_needed",
      "live_replacement_proposed",
      "live_replacement_accepted",
    ] as const) {
      expect(noticeText(notice(k)).title).toContain("reempla");
      expect(canRespond(k)).toBe(false);
    }
  });
  it("is informational: no response buttons", () => {
    expect(canRespond("task_assigned")).toBe(false);
    expect(isPlannerNotice("task_reset")).toBe(false);
  });
});

it("accepts the review notices, which used to make the whole list fail to parse", () => {
  expect(notice("review_pending").kind).toBe("review_pending");
  expect(notice("review_returned").kind).toBe("review_returned");
});
it("review_pending says a draft waits and leads to the editor", () => {
  const n = notice("review_pending");
  expect(noticeText(n)).toEqual({
    title: "Hay un borrador esperando tu aprobación",
    detail: "Reunión pública · 25 de octubre de 2099 · 10:00 · Media",
  });
  expect(noticeLink("review_pending", n.meeting_id)).toEqual({
    href: `/cronograma/${n.meeting_id}`,
    label: "Abrir el editor",
  });
});
it("review_returned carries the reason and leads to the editor", () => {
  const n = notice("review_returned", { reason: "Falta el cierre" });
  expect(noticeText(n)).toEqual({
    title: "Te devolvieron el borrador",
    detail:
      "Reunión pública · 25 de octubre de 2099 · 10:00 · Media · Motivo: Falta el cierre",
  });
  expect(noticeLink("review_returned", n.meeting_id)?.href).toBe(
    `/cronograma/${n.meeting_id}`,
  );
});

it("review_published says the draft is out and opens the meeting", () => {
  const n = notice("review_published");
  expect(noticeText(n)).toEqual({
    title: "Se publicó tu borrador",
    detail: "Reunión pública · 25 de octubre de 2099 · 10:00 · Media",
  });
  expect(noticeLink("review_published", n.meeting_id)).toEqual({
    href: `/cronograma/${n.meeting_id}/ver`,
    label: "Ver reunión",
  });
  expect(canRespond("review_published")).toBe(false);
});

it("availability_answered counts people and opens that team's days", () => {
  const n = (over: Record<string, unknown>) =>
    noticeText(
      notice("availability_answered", {
        date: "2099-12-27",
        team: "Música",
        days: 1,
        answered: 3,
        asked: 5,
        missing: 2,
        ...over,
      }),
    );
  expect(n({})).toEqual({
    title: "Respondieron 3 de 5",
    detail: "Música · dom 27/12",
  });
  expect(n({ answered: 1 }).title).toBe("Respondió 1 de 5");
  expect(n({ days: 4, missing: 1 }).detail).toBe(
    "Música · 4 días, desde el dom 27/12 · Falta 1 respuesta, contando cada día",
  );
  expect(n({ days: 4, missing: 0 }).detail).toBe(
    "Música · 4 días, desde el dom 27/12",
  );
  expect(
    noticeLink("availability_answered", null, null, { teamId: "t" })?.href,
  ).toBe("/mi-area/equipo?tab=disponibilidad&equipo=t");
  expect(canRespond("availability_answered")).toBe(false);
});

it("does not repeat a date already in a review notice meeting title", () => {
  for (const kind of ["review_pending", "review_returned"]) {
    const detail = noticeText(
      notice(kind, { title: "ENP · Domingo 25 de octubre" }),
    ).detail;
    expect(detail).toContain("ENP · 25 de octubre de 2099 · 10:00 · Media");
    expect(detail).not.toContain("Domingo 25 de octubre");
    expect(
      noticeText(notice(kind, { title: "ENP · 125 de octubre" })).detail,
    ).toContain("125 de octubre");
  }
});

it("E15: avisa que terminó la reunión, quién cerró y la actividad cortada por el cierre", () => {
  const closed = noticeText(
    notice("meeting_closed", { person: "Ana", activity: "Mensaje" }),
  );
  expect(closed.title).toBe("Terminó Reunión pública");
  expect(closed.detail).toBe(
    "Cerró Ana · «Mensaje» terminó por el cierre de la reunión",
  );
  expect(noticeText(notice("meeting_closed", { person: "Ana" })).detail).toBe(
    "Cerró Ana",
  );
});

it("E15: avisa que la jornada se interrumpió y que se reanudó", () => {
  const stopped = noticeText(notice("live_interrupted", { person: "Ana" }));
  expect(stopped.title).toBe("Se interrumpió Reunión pública");
  expect(stopped.detail).toBe("Lo confirmó Ana");
  const resumed = noticeText(notice("live_resumed", { person: "Ana" }));
  expect(resumed.title).toBe("Se reanudó Reunión pública");
  expect(resumed.detail).toBe("Lo reanudó Ana");
});

describe("notice kinds emitted by the database", () => {
  const dir = join(process.cwd(), "supabase/migrations");
  const sql = readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => readFileSync(join(dir, f), "utf8"))
    .join("\n");
  const created =
    /create type public\.assignment_notice_kind as enum\s*\(([^)]*)\)/i.exec(
      sql,
    );
  const dbKinds = new Set([
    ...[...(created?.[1] ?? "").matchAll(/'([a-z_]+)'/g)].map((m) => m[1]),
    ...[
      ...sql.matchAll(
        /alter type public\.assignment_notice_kind add value (?:if not exists )?'([a-z_]+)'/gi,
      ),
    ].map((m) => m[1]),
  ]);

  it("knows every kind the database enum can hold (one unknown kind used to break the notices list)", () => {
    expect(dbKinds.size).toBeGreaterThan(40);
    const missing = [...dbKinds].filter(
      (k) => !(noticeKind.options as string[]).includes(k),
    );
    expect(missing).toEqual([]);
  });

  it.each([
    "feedback_mention",
    "meeting_observation",
    "lyrics_updated",
    "lyrics_review_pending",
  ])("describes %s with a title", (kind) => {
    const text = noticeText(notice(kind));
    expect(text?.title).toBeTruthy();
  });

  it("keeps parsing a list that mixes old and new kinds", () => {
    expect(notice("assigned").kind).toBe("assigned");
    expect(notice("feedback_mention").kind).toBe("feedback_mention");
  });

  it("links the new kinds and leaves the old links untouched", () => {
    expect(noticeLink("meeting_observation", "m1")?.href).toBe(
      "/cronograma/m1/observacion",
    );
    expect(noticeLink("feedback_mention", "m1")?.href).toBe(
      "/bandeja?tab=responder#feedback",
    );
    expect(noticeLink("material_new", "m1")?.href).toBe("/material/m1");
    expect(noticeLink("lyrics_updated", "m1")).toBeNull();
  });
});

it("the assignment notice carries the manager's note, and the «Aún no lo sé» reminder says so", () => {
  expect(
    noticeText(notice("assigned", { note: "Llegá a las 9:30" })).detail,
  ).toContain("Nota del encargado: Llegá a las 9:30");
  // The usual reminder keeps its wording.
  expect(noticeText(notice("reminder_pending")).title).toBe(
    "Recordatorio: confirmá tu asignación como Operador de stream",
  );
  const unsure = noticeText(
    notice("reminder_pending", {
      reminder: "unsure",
      stage: 2,
      daysLeft: 2,
      note: "Traé el trípode",
    }),
  );
  expect(unsure.title).toBe(
    "Recordatorio: todavía no confirmaste tu asignación como Operador de stream",
  );
  expect(unsure.detail).toContain("Respondiste «Aún no lo sé»; faltan 2 días");
  expect(unsure.detail).toContain("Nota del encargado: Traé el trípode");
  expect(
    noticeText(notice("reminder_pending", { reminder: "unsure", daysLeft: 1 }))
      .detail,
  ).toContain("falta 1 día");
  expect(canRespond("reminder_pending")).toBe(true);
});

it("no screen invents a reason when none was written", () => {
  for (const file of [
    "src/components/respuestas/confirm-tab.tsx",
    "src/components/bandeja/responder.tsx",
    "src/components/meeting/person-sheet.tsx",
    "src/lib/notifications/model.ts",
  ])
    expect(readFileSync(file, "utf8")).not.toContain("Sin motivo");
});
it("a planner notice about one post leads to that post's assignment sheet", () => {
  const meeting = "00000000-0000-4000-8000-000000000003";
  const assignment = "00000000-0000-4000-8000-000000000002";
  for (const kind of [
    "planner_unavailable_response",
    "planner_unavailability_conflict",
    "planner_unsure_pending",
  ] as const)
    expect(noticeLink(kind, meeting, assignment)).toEqual({
      href: `/cronograma/${meeting}/personas?asignar=${assignment}`,
      label: "Reemplazar",
    });
  // A swap is decided on the notice itself: its link stays as it was.
  expect(noticeLink("planner_swap_request", meeting, assignment)).toBeNull();
});

it("«pidió que revisen su cuenta» opens that person's account", () => {
  const user = "11111111-1111-4111-8111-111111111111";
  expect(
    noticeLink("account_review_requested", null, null, {
      requested_by: user,
    }),
  ).toEqual({ href: `/personas/${user}?cuenta=1`, label: "Ver la cuenta" });
  // Old notices without the account stay as they were: they only inform.
  expect(noticeLink("account_review_requested", null, null, {})).toBeNull();
  // The list keeps the account when it reads the notice from the database.
  expect(
    notice("account_review_requested", { requested_by: user }).payload_json
      .requested_by,
  ).toBe(user);
});
