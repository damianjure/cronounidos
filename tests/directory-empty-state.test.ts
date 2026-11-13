import { expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/personas",
}));
import {
  DirectoryView,
  type DirectoryViewProps,
} from "../src/components/directory/directory-view";

const base: DirectoryViewProps = {
  storageScope: "org:user",
  people: [],
  teams: [],
  initialView: "personas",
  selectedTeam: null,
  canAdmin: false,
  pendingCount: null,
  addPerson: null,
  addTeam: null,
  generalRoles: null,
};
const render = (props: Partial<DirectoryViewProps>) =>
  renderToStaticMarkup(createElement(DirectoryView, { ...base, ...props }));

it("does not blame a permission when the directory is empty and the user can add people", () => {
  const html = render({
    addPerson: createElement("button", null, "Agregar persona"),
  });
  expect(html).toContain("Todavía no hay personas cargadas");
  expect(html).toContain("Agregar persona");
  expect(html).not.toContain(
    "Tu cuenta no puede ver personas de otros equipos",
  );
});
it("keeps the permission explanation for a user who cannot add people", () => {
  const html = render({});
  expect(html).toContain("Tu cuenta no puede ver personas de otros equipos");
  expect(html).not.toContain("Todavía no hay personas cargadas");
});
it("keeps the search hint when there are people but none match", () => {
  const html = render({
    people: [
      {
        id: "p1",
        name: "Ana Ficticia",
        active: true,
        teamIds: [],
        roles: [],
        account: null,
        actions: null,
      },
    ],
    addPerson: createElement("button", null, "Agregar persona"),
    initialView: "personas",
  });
  expect(html).not.toContain("Todavía no hay personas cargadas");
});
