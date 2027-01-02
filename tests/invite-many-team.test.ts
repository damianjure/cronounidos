// Changing the team in «Invitar a varios»: the chosen one stays while its
// people load, and nobody of the previous team can be invited meanwhile.
import { expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { findAll, hostHooks, mount, open, textOf } from "./helpers/hook-host";

const m = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  ...(await import("./helpers/hook-host")).hostHooks,
  // The router keeps its transition open until the new page is here.
  useTransition: () => {
    const [pending, set] = hostHooks.useState(false) as [
      boolean,
      (next: boolean) => void,
    ];
    return [
      pending,
      (run: () => void) => {
        set(true);
        run();
      },
    ];
  },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: m.replace }),
}));
vi.mock("@/app/(interno)/mi-area/invitaciones-actions", () => ({
  createPersonLink: vi.fn(),
}));
vi.mock("@/app/(interno)/personas/invitaciones-actions", () => ({
  inviteProgramAccess: vi.fn(),
}));
vi.mock("@/components/loading-region", async () => ({
  LoadingRegion: (await import("./helpers/hook-host")).stub("LoadingRegion"),
}));
import { InviteManyForm } from "@/components/invitaciones/invite-many-form";

const TEAMS = [
  { id: "mm", name: "Multimedia" },
  { id: "mu", name: "Música" },
];
function form(people: object[]) {
  const host = mount(() =>
    (InviteManyForm as (props: object) => ReactElement)({
      team: TEAMS[0],
      teams: TEAMS,
      people,
      loaded: 0,
      back: "/personas",
    }),
  );
  const all = (type: string) =>
    findAll(open(host.output), (n) => n.type === type);
  return {
    select: () => all("select")[0],
    buttons: () => all("button"),
    loading: () => all("LoadingRegion"),
    text: () => textOf(open(host.output)),
  };
}
const choose = (s: ReturnType<typeof form>, value: string) =>
  (s.select().props.onChange as (e: object) => void)({ target: { value } });

it.each([
  ["with people", [{ id: "p", name: "Rocío", email: "r@example.test" }]],
  ["with nobody to invite", []],
])("%s, the chosen team stays and inviting waits", (_, people) => {
  const s = form(people);
  expect(s.select().props.value).toBe("mm");
  choose(s, "mu");
  expect(m.replace).toHaveBeenLastCalledWith("/personas/invitar?equipo=mu");
  expect(s.select().props.value).toBe("mu");
  expect(s.text()).toContain("Cargando Música…");
  expect(s.loading()).toHaveLength(1);
  expect(s.text()).not.toContain("Multimedia.");
  expect(s.text()).not.toContain("Rocío");
  expect(s.buttons().map((b) => [textOf(b), b.props.disabled])).toEqual([
    ["Invitar", true],
  ]);
  // A wrong choice can be corrected without waiting.
  expect(s.select().props.disabled).toBe(false);
});
