import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const month = readFileSync(
  "src/components/calendar/calendar-month.tsx",
  "utf8",
);

it("the empty days' «+» does not prefetch «Nueva reunión» once per day", () => {
  const add = month.slice(
    month.indexOf('className="calendar-add"') - 40,
    month.indexOf("href={`/cronograma/nueva?date=${day}"),
  );
  expect(add).toContain("prefetch={false}");
});

it("the selected day's button still prefetches the one page it opens", () => {
  const button = month.slice(
    month.indexOf("href={`/cronograma/nueva?date=${selected}") - 120,
    month.indexOf("href={`/cronograma/nueva?date=${selected}"),
  );
  expect(button).not.toContain("prefetch={false}");
});
