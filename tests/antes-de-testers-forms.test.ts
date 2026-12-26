import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/app/(interno)/disponibilidad/actions", () => ({
  saveDayAnswers: vi.fn(),
}));
import { DayAnswers } from "@/components/availability/day-answers";
import { loadToldDays } from "@/lib/availability/told-days";

// React resets a form after its action and ticks a controlled box back to its
// first value: an inactive team was shown active and the next save revived it.
it.each([
  "src/components/directory/directory-form.tsx",
  "src/components/area/task-form.tsx",
])("%s keeps its box after saving", (file) => {
  expect(readFileSync(file, "utf8")).toMatch(
    /onReset=\{\(event\) => event\.preventDefault\(\)\}/,
  );
});

describe("Días que puedo after «Puedo» in Inicio", () => {
  const render = (answers = {}) =>
    renderToStaticMarkup(
      h(DayAnswers, {
        personId: "00000000-0000-4000-8000-0000000000b1",
        mine: true,
        embedded: true,
        from: "2026-12-20",
        last: "2027-12-21",
        days: ["2026-12-20", "2026-12-27"],
        answers,
        told: { "2026-12-27": "yes" },
        locked: [],
        trips: [],
        children: null,
      }),
    );

  it("says «puedo» on that day and has nothing to send", () => {
    const html = render();
    expect(html).toContain("27 de diciembre: puedo");
    expect(html).toContain("20 de diciembre: sin avisar");
    expect(html).toContain("Avisado");
  });

  it("a saved «no puedo» wins", () => {
    expect(render({ "2026-12-27": "no" })).toContain(
      "27 de diciembre: no puedo",
    );
  });

  it("reads both kinds of question, with «puedo» and «no puedo»", async () => {
    const request = {
      team_id: "00000000-0000-4000-8000-0000000000c1",
      team_name: "Sonido",
      auto_absence: false,
      responded_at: null,
    };
    const ask = {
      meeting_id: "00000000-0000-4000-8000-0000000000d1",
      new_items: null,
    };
    const rpc = async (name: string) => ({
      data:
        name === "list_my_asks"
          ? [
              { ...ask, date: "2027-01-03", answer: "confirmed" },
              { ...ask, date: "2027-01-10", answer: "pending" },
            ]
          : [
              { ...request, date: "2026-12-27", answer: "can" },
              { ...request, date: "2027-01-17", answer: "cannot" },
              { ...request, date: "2026-12-27", answer: "cannot" },
              {
                ...request,
                date: "2027-01-24",
                answer: "cannot",
                auto_absence: true,
              },
            ],
      error: null,
    });
    await expect(loadToldDays({ rpc } as never)).resolves.toEqual({
      // One team got «puedo»: that is enough for the day.
      "2026-12-27": "yes",
      "2027-01-03": "yes",
      "2027-01-17": "no",
      // 24/01 is an absence: the list already has it.
    });
  });
});
