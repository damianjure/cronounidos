import { describe, expect, it } from "vitest";
import {
  addParticipantInput,
  cleanForm,
  confirmParticipantInput,
  participantCoverage,
} from "@/lib/program/participants";

const id = () => crypto.randomUUID();
describe("participant inputs", () => {
  it("needs a person with a function, or a group", () => {
    const base = { meetingId: id(), blockKey: id() };
    expect(
      addParticipantInput.safeParse({
        ...base,
        personId: id(),
        function: "Oración",
      }).success,
    ).toBe(true);
    expect(
      addParticipantInput.safeParse({ ...base, personId: id() }).success,
    ).toBe(false);
    expect(
      addParticipantInput.safeParse({ ...base, groupId: id() }).success,
    ).toBe(true);
    expect(
      addParticipantInput.safeParse({
        ...base,
        personId: id(),
        groupId: id(),
        function: "x",
      }).success,
    ).toBe(false);
    expect(addParticipantInput.safeParse(base).success).toBe(false);
  });
  it("confirmation notes are optional and bounded", () => {
    const base = {
      meetingId: id(),
      participantId: id(),
      status: "confirmed",
      expectedVersion: "1",
    };
    expect(confirmParticipantInput.parse(base).note).toBe("");
    expect(
      confirmParticipantInput.safeParse({ ...base, note: "x".repeat(201) })
        .success,
    ).toBe(false);
    expect(
      confirmParticipantInput.safeParse({ ...base, status: "maybe" }).success,
    ).toBe(false);
    expect(
      confirmParticipantInput.safeParse({ ...base, expectedVersion: undefined })
        .success,
    ).toBe(false);
    expect(
      confirmParticipantInput.safeParse({ ...base, expectedVersion: "0" })
        .success,
    ).toBe(false);
  });
  it("drops untouched form fields", () => {
    const f = new FormData();
    f.set("personId", "");
    f.set("function", "Cierre");
    expect(cleanForm(f)).toEqual({ function: "Cierre" });
  });
  it("counts one position per participant or group", () => {
    expect(
      participantCoverage([
        { status: "confirmed" },
        { status: "pending" },
        { status: "unavailable" },
      ]),
    ).toEqual({
      total: 3,
      confirmed: 1,
      pending: 1,
      unavailable: 1,
    });
  });
});
