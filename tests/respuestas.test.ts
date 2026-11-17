import { describe, expect, it } from "vitest";
import {
  confirmarPending,
  firstTabWithPending,
  isAnsweredCard,
  isPendingCard,
  parseTab,
  totalPending,
  type ConfirmMeeting,
} from "../src/lib/respuestas";

const row = (status: "pending" | "confirmed" | "unavailable") =>
  ({ status }) as ConfirmMeeting["own"][number];
const card = (
  ...statuses: ("pending" | "confirmed" | "unavailable")[]
): ConfirmMeeting => ({
  meetingId: "m",
  title: "Culto",
  date: "2099-01-01",
  own: statuses.map(row),
  managesOthers: false,
});

describe("Respuestas: tabs and counts", () => {
  it("accepts only the three tab names", () => {
    expect(parseTab("confirmar")).toBe("confirmar");
    expect(parseTab("disponibilidad")).toBe("disponibilidad");
    expect(parseTab("feedback")).toBe("feedback");
    expect(parseTab("otra")).toBeNull();
    expect(parseTab(undefined)).toBeNull();
  });
  it("opens on the first tab, in screen order, that has something pending", () => {
    expect(firstTabWithPending({ confirmar: 2, feedback: 1 })).toBe(
      "confirmar",
    );
    expect(firstTabWithPending({ confirmar: 0, disponibilidad: 1 })).toBe(
      "disponibilidad",
    );
    expect(firstTabWithPending({ feedback: 3 })).toBe("feedback");
  });
  it("has no first tab when nothing is pending or nothing could be read", () => {
    expect(firstTabWithPending({ confirmar: 0, feedback: 0 })).toBeNull();
    expect(firstTabWithPending({})).toBeNull();
  });
  it("adds up the three tabs for the bottom bar, an unknown one counting zero", () => {
    expect(totalPending({ confirmar: 2, disponibilidad: 1, feedback: 1 })).toBe(
      4,
    );
    expect(totalPending({ confirmar: 2 })).toBe(2);
  });
  it("counts a meeting once while any row waits, plus live proposals", () => {
    const meetings = [
      card("pending", "confirmed"),
      card("pending"),
      card("confirmed"),
      card("unavailable"),
    ];
    expect(isPendingCard(meetings[0])).toBe(true);
    expect(isAnsweredCard(meetings[2])).toBe(true);
    expect(isAnsweredCard(meetings[3])).toBe(true);
    expect(confirmarPending(meetings, [])).toBe(2);
    expect(
      confirmarPending(meetings, [{ id: "p" } as never, { id: "q" } as never]),
    ).toBe(4);
  });
  it("does not count a meeting where the viewer only answers for others", () => {
    expect(confirmarPending([{ ...card(), managesOthers: true }], [])).toBe(0);
    expect(isAnsweredCard({ ...card(), managesOthers: true })).toBe(false);
  });
});
