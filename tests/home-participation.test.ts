import { expect, it } from "vitest";
import { participationMeetings } from "../src/lib/home-participation";

const row = (
  meeting: string,
  status: "pending" | "confirmed" | "unavailable" | "unsure",
) =>
  ({
    assignment_id: crypto.randomUUID(),
    meeting_id: meeting,
    title: `Reunión ${meeting}`,
    starts_at: `2030-01-0${meeting}T13:00:00Z`,
    ends_at: `2030-01-0${meeting}T15:00:00Z`,
    team: null,
    role: null,
    activity: null,
    status,
  }) as never;
const dateOf = (value: string) => value.slice(0, 10);

it("la reunión ya respondida no encabeza «Por confirmar»", () => {
  const list = participationMeetings(
    [row("1", "confirmed"), row("2", "pending")],
    "2030-01-01",
    dateOf,
  );
  expect(list.map((m) => [m.id, m.pending])).toEqual([
    ["2", true],
    ["1", false],
  ]);
});
it("una reunión con una fila pendiente y otra respondida sigue pendiente", () => {
  const [first] = participationMeetings(
    [row("1", "unavailable"), row("1", "pending")],
    "2030-01-01",
    dateOf,
  );
  expect(first.pending).toBe(true);
});
it("sin nada pendiente ninguna reunión lo está, y se descartan las pasadas", () => {
  const list = participationMeetings(
    [row("1", "confirmed"), row("2", "unavailable")],
    "2030-01-02",
    dateOf,
  );
  expect(list.map((m) => m.id)).toEqual(["2"]);
  expect(list.every((m) => !m.pending)).toBe(true);
});
it("«Aún no lo sé» sigue contando como pendiente en «Por confirmar»", () => {
  const list = participationMeetings(
    [row("1", "confirmed"), row("2", "unsure")],
    "2030-01-01",
    dateOf,
  );
  expect(list.map((m) => [m.id, m.pending])).toEqual([
    ["2", true],
    ["1", false],
  ]);
});
