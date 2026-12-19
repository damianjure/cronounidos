import { expect, it } from "vitest";
import { teamPostsView } from "../src/lib/editor/team-posts";

const post = (
  id: string,
  role: string,
  index: number,
  assignment: { personName: string; status: string } | null,
  priority = "required",
) => ({ id, role, index, priority, assignment });

const staffing = {
  teams: [
    {
      id: "t1",
      name: "Música",
      positions: [
        post("p1", "Guitarra", 1, {
          personName: "Ana Ficticia",
          status: "confirmed",
        }),
        post("p2", "Guitarra", 2, null),
        post("p3", "Teclado", 1, {
          personName: "Beto Ficticio",
          status: "pending",
        }),
        post("p4", "Coros", 1, null, "optional"),
      ],
    },
    { id: "t2", name: "Sonido", positions: [] },
  ],
};

it("lists the posts of each team with who holds them, and what is missing", () => {
  const view = teamPostsView(staffing);
  expect(view.get("t1")?.name).toBe("Música");
  expect(view.get("t1")?.lines.map((l) => l.text)).toEqual([
    "Guitarra 1 · Ana Ficticia · Confirmado",
    "Guitarra 2 · Falta",
    "Teclado · Beto Ficticio · Pendiente",
    "Coros · Falta (opcional)",
  ]);
});

it("counts only the required vacant posts as missing", () => {
  expect(teamPostsView(staffing).get("t1")?.missing).toBe(1);
});

it("keeps a team with no posts, so the sheet can say so", () => {
  expect(teamPostsView(staffing).get("t2")).toEqual({
    name: "Sonido",
    lines: [],
    missing: 0,
  });
});

it("is empty when the staffing could not be read", () => {
  expect(teamPostsView(null).size).toBe(0);
});
