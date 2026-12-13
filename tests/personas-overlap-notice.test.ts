import { expect, it } from "vitest";
import { overlapNotice } from "@/lib/staffing/personas-messages";

const person = "00000000-0000-4000-8000-000000000003";
const overlap = {
  personId: person,
  personName: "Ana Ficticia",
  startsAt: "2026-12-20T13:30:00+00:00",
  justification: null,
  otherMeeting: {
    title: "Jóvenes",
    startsAt: "2026-12-20T13:00:00+00:00",
  },
};

it("names the other meeting and its time", () => {
  expect(overlapNotice([overlap], person)).toBe(
    "Cambios guardados. Ojo: Ana Ficticia también está en «Jóvenes» el 20/12/2026 10:00.",
  );
});
it("without access to the other meeting says only when", () => {
  expect(
    overlapNotice(
      [{ ...overlap, otherMeeting: { title: null, startsAt: null } }],
      person,
    ),
  ).toBe(
    "Cambios guardados. Ojo: Ana Ficticia también está en otra reunión el 20/12/2026 10:30.",
  );
});
it("is silent when there is nothing to warn about", () => {
  expect(overlapNotice([overlap], "otra")).toBeNull();
  expect(
    overlapNotice([{ ...overlap, otherMeeting: null }], person),
  ).toBeNull();
});
