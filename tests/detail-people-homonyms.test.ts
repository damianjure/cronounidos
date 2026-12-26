// S14 (26/12/2026): the people picker of an activity tells same names apart.
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ picker: vi.fn() }));
vi.mock("@/components/editor/responsible-picker", () => ({
  ResponsiblePicker: (props: unknown) => {
    m.picker(props);
    return null;
  },
  QuickPersonForm: () => null,
}));
import { DetailPeopleTab } from "@/components/editor/detail-people-tab";

it("adds the team to a repeated name, in the directory and in the team lists", () => {
  const row = (id: string, name: string) => ({
    id,
    name,
    detail: "",
    away: false,
  });
  renderToStaticMarkup(
    h(DetailPeopleTab, {
      active: { teamId: "", responsibles: [], guests: [] },
      catalog: {
        teams: [{ id: "t", name: "Alabanza" }],
        people: [
          { id: "1", name: "Juan Pérez", teams: ["t"] },
          { id: "2", name: "Juan Pérez" },
          { id: "3", name: "Ana", teams: ["t"] },
        ],
      },
      pickerData: {
        day: "2099-01-04",
        failed: false,
        teams: [
          {
            id: "t",
            unchecked: false,
            groups: [
              {
                title: "Equipo",
                people: [row("1", "Juan Pérez (vos)"), row("3", "Ana")],
              },
            ],
          },
        ],
      },
      snapshot: { metadata: { date: "2099-01-04" }, meetingId: "m" },
      teamPosts: {},
      unavailable: new Set(),
      team: "t",
    } as never),
  );
  const props = m.picker.mock.calls[0][0] as {
    people: { name: string }[];
    data: { teams: { groups: { people: { name: string }[] }[] }[] };
  };
  expect(props.people.map((p) => p.name)).toEqual([
    "Juan Pérez · Alabanza",
    "Juan Pérez",
    "Ana",
  ]);
  expect(props.data.teams[0].groups[0].people.map((p) => p.name)).toEqual([
    "Juan Pérez (vos) · Alabanza",
    "Ana",
  ]);
});
