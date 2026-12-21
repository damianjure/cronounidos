import { describe, expect, it } from "vitest";
import {
  isAnsweredCard,
  isPendingCard,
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

// The three tabs, their counts and their opening order went with /respuestas:
// the Bandeja counts one list (tests/bandeja-responder-lista.test.ts).
describe("Respuestas: which cards wait", () => {
  it("a meeting waits while any row waits; answered ones fold away", () => {
    const meetings = [
      card("pending", "confirmed"),
      card("pending"),
      card("confirmed"),
      card("unavailable"),
    ];
    expect(isPendingCard(meetings[0])).toBe(true);
    expect(isPendingCard(meetings[1])).toBe(true);
    expect(isAnsweredCard(meetings[2])).toBe(true);
    expect(isAnsweredCard(meetings[3])).toBe(true);
    expect(isPendingCard(meetings[2])).toBe(false);
  });
  it("a meeting where the viewer only answers for others is neither", () => {
    expect(isPendingCard({ ...card(), managesOthers: true })).toBe(false);
    expect(isAnsweredCard({ ...card(), managesOthers: true })).toBe(false);
  });
});
