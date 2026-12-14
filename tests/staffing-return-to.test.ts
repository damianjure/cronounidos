import { expect, it } from "vitest";
import { staffingPage, withQuery } from "@/lib/staffing/return-to";

const team = "30000000-0000-4000-8000-000000000002";
const meeting = "30000000-0000-4000-8000-000000000001";
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
  return data;
};

it("returns to «Equipo» when the form was sent from there", async () => {
  const page = await staffingPage(
    form({ back: "equipo", backTeam: team }),
    meeting,
  );
  expect(page).toBe(`/mi-area?area=${team}&meeting=${meeting}`);
  expect(withQuery(page, "ok=1")).toBe(`${page}&ok=1`);
});
it("never builds the destination from an unchecked value", async () => {
  const page = await staffingPage(
    form({ back: "equipo", backTeam: "//evil.test" }),
    meeting,
  );
  expect(page).toBe(`/cronograma/${meeting}/personas`);
  expect(withQuery(page, "ok=1")).toBe(`${page}?ok=1`);
});
