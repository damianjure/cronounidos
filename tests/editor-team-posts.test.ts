import { expect, it } from "vitest";
import { postsLinkLabel, teamPostsView } from "../src/lib/editor/team-posts";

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
    configure: false,
    canAssign: true,
  });
});

it("is empty when the staffing could not be read", () => {
  expect(teamPostsView(null).size).toBe(0);
});

const base = () => ({
  name: "Música",
  lines: [{ id: "p1", vacant: true, text: "Guitarra · Falta" }],
  missing: 1,
  configure: false,
  canAssign: true,
});
const view = (over: Partial<ReturnType<typeof base>>) => ({
  ...base(),
  ...over,
});

it("carries what the database says the viewer may do with each team", () => {
  const team = (configure: boolean, canAssign?: boolean) =>
    teamPostsView({
      teams: [{ id: "t", name: "Música", configure, canAssign, positions: [] }],
    }).get("t");
  expect(team(true, false)).toMatchObject({
    configure: true,
    canAssign: false,
  });
  expect(team(false, true)).toMatchObject({
    configure: false,
    canAssign: true,
  });
  // A payload from before the field existed keeps the old behaviour.
  expect(team(false)).toMatchObject({ canAssign: true });
});

it("who can only ask for posts is told to ask, not to choose", () => {
  expect(postsLinkLabel(view({ configure: true, canAssign: false }))).toBe(
    "Pedir puestos",
  );
  expect(
    postsLinkLabel(
      view({ configure: true, canAssign: false, lines: [], missing: 0 }),
    ),
  ).toBe("Pedir puestos");
});

it("who can choose is sent to choose while someone is missing, then just to look", () => {
  expect(postsLinkLabel(view({}))).toBe("Elegir quién");
  expect(postsLinkLabel(view({ missing: 0 }))).toBe("Ver en Personas");
});

it("a team with no posts only offers the link to who can create them", () => {
  const empty = { lines: [], missing: 0 };
  expect(postsLinkLabel(view({ ...empty, configure: true }))).toBe(
    "Pedir puestos",
  );
  expect(postsLinkLabel(view({ ...empty }))).toBeNull();
});

it("gives no link to who can neither ask nor choose, so nobody lands on an empty screen", () => {
  expect(
    postsLinkLabel(view({ configure: false, canAssign: false })),
  ).toBeNull();
});
