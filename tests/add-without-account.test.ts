// Owner, 31/12/2026: someone without an account is added from a button that is
// always in sight, for this activity only or into the directory.
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { AddWithoutAccountForm } from "@/components/editor/add-without-account";
import { DetailPeopleTab } from "@/components/editor/detail-people-tab";

const form = (canCreatePerson: boolean) =>
  renderToStaticMarkup(
    h(AddWithoutAccountForm, {
      name: "Juan Ficticio",
      canCreatePerson,
      disabled: false,
      onGuest: () => true,
      onCreatePerson: async () => true,
      onClose: () => {},
    }),
  );

it("starts on «Solo esta vez» with the typed name and says nobody is told", () => {
  const html = form(true);
  expect(html).toContain('value="Juan Ficticio"');
  expect(html).toMatch(/checked=""[^>]*\/?>\s*<span><strong>Solo esta vez/);
  expect(html).toContain("Guardar en el directorio");
  expect(html).toContain("No le llega ningún aviso: avisale vos.");
});

it("offers the directory only to who can create people", () => {
  const html = form(false);
  expect(html).toContain("Queda solo en esta actividad.");
  expect(html).not.toContain("Guardar en el directorio");
});

const tab = (lines: { id: string; text: string }[], canCreatePerson = true) =>
  renderToStaticMarkup(
    h(DetailPeopleTab, {
      active: {
        teamId: "t",
        responsibles: [],
        guests: [{ name: "Ana Ficticia", role: "" }],
      },
      catalog: {
        teams: [{ id: "t", name: "Alabanza" }],
        roles: [],
        people: [],
      },
      pickerData: null,
      snapshot: { metadata: { date: "2099-01-04" }, meetingId: "m" },
      teamPosts: lines.length ? { t: { name: "Alabanza", lines } } : {},
      unavailable: new Set(),
      team: "t",
      converting: null,
      canCreatePerson,
    } as never),
  );
const BUTTON = "Sumar a alguien sin cuenta";

it("stays outside the closed fold when the team has its own posts", () => {
  const html = tab([{ id: "1", text: "Voz: falta" }]);
  const fold = html.slice(html.indexOf('class="conduct-picker"'));
  expect(html.split(BUTTON)).toHaveLength(2);
  expect(fold.indexOf(BUTTON)).toBeGreaterThan(fold.indexOf("</details>"));
});

it("shows it once without own posts, and the guest row offers the directory only with permission", () => {
  const html = tab([]);
  expect(html.split(BUTTON)).toHaveLength(2);
  expect(html).toContain("Solo esta actividad. Avisale vos.");
  expect(html).toContain(
    'aria-label="Guardar en el directorio a Ana Ficticia"',
  );
  expect(tab([], false)).not.toContain("Guardar en el directorio");
});
