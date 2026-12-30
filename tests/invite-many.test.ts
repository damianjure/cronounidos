import { expect, it } from "vitest";
import {
  invitees,
  namesList,
  sendSummary,
  sortInvitees,
} from "@/lib/invite-many";
import type { AddRow } from "@/lib/add-person";

const row = (id: string, more: Partial<AddRow> = {}): AddRow => ({
  id,
  person: id,
  user: null,
  name: `Persona ${id}`,
  note: "",
  account: false,
  inTeam: true,
  action: "invite",
  ...more,
});

it("lists only people of the team without an account and not invited yet", () => {
  const people = invitees(
    [
      row("mail"),
      row("link"),
      row("neither"),
      row("sent"),
      row("invited", { action: undefined }),
      row("account", { account: true }),
      row("outside", { inTeam: false, action: "add" }),
    ],
    {
      emails: new Map([["mail", "m@ejemplo.com"]]),
      linkable: new Set(["mail", "link"]),
      linked: new Set(["sent"]),
    },
  );
  expect(people.map((p) => p.id)).toEqual(["mail", "link", "neither"]);
  const sorted = sortInvitees(people);
  expect(sorted.byEmail.map((p) => p.id)).toEqual(["mail"]);
  expect(sorted.byLink.map((p) => p.id)).toEqual(["link"]);
  expect(sorted.needEmail.map((p) => p.id)).toEqual(["neither"]);
});

it("says what was sent, what is left to share and what failed", () => {
  const say = (sent: number, existing: number, failed: number, links: number) =>
    sendSummary({ sent, existing, failed, links });
  expect(say(4, 0, 0, 1)).toEqual({
    title: "Se enviaron 4 correos",
    details: ["Falta compartir 1 enlace."],
  });
  expect(say(1, 1, 2, 0)).toEqual({
    title: "Se envió 1 correo",
    details: [
      "1 persona ya tenía cuenta: ve el acceso cuando entre.",
      "2 personas quedaron sin invitar.",
    ],
  });
  expect(say(0, 0, 0, 3)).toEqual({
    title: "Falta compartir 3 enlaces",
    details: [],
  });
  expect(say(0, 0, 0, 0)).toEqual({
    title: "Enlaces compartidos",
    details: [],
  });
  expect(say(0, 0, 1, 0)).toEqual({
    title: "No se envió ningún correo",
    details: ["1 persona quedó sin invitar."],
  });
});

it("joins names the way they are said", () => {
  expect(namesList(["Ana"])).toBe("Ana");
  expect(namesList(["Ana", "Bruno"])).toBe("Ana y Bruno");
  expect(namesList(["Ana", "Bruno", "Inés"])).toBe("Ana, Bruno e Inés");
});
