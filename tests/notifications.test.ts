import { expect, it } from "vitest";
import {
  assignmentNoticeList,
  canRespond,
  isPlannerNotice,
  noticeText,
} from "@/lib/notifications/model";
const payload = {
  title: "Reunión pública",
  date: "2099-10-25",
  time: "10:00",
  team: "Media",
  role: "Operador de stream",
};
const notice = (kind: string, extra: Record<string, string> = {}) =>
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
      notice("planner_unavailability_conflict", { person: "Ana Ficticia" }),
    ).title,
  ).toBe("Ana Ficticia marcó que no está disponible ese día");
  expect(canRespond("planner_unavailable_response")).toBe(false);
  expect(isPlannerNotice("planner_unavailability_conflict")).toBe(true);
  expect(isPlannerNotice("assigned")).toBe(false);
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
    "Planificación rechazó tu pedido de cambio",
  );
  expect(canRespond("swap_rejected")).toBe(false);
});
