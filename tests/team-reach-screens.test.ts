import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("react", async (original) => {
  const { hostHooks } = await import("./helpers/hook-host");
  return {
    ...(await original<typeof import("react")>()),
    ...hostHooks,
    useId: () => "alert",
    useActionState: () => [{ message: "" }, () => {}, false],
  };
});
vi.mock("@/components/submit-button", async () => ({
  SubmitButton: (await import("./helpers/hook-host")).stub("SubmitButton"),
}));
vi.mock("@/components/pick/pill-picker", async () => ({
  PillPicker: (await import("./helpers/hook-host")).stub("PillPicker"),
}));
vi.mock("@/components/editor/creation-notices", async () => ({
  WarningChoice: (await import("./helpers/hook-host")).stub("WarningChoice"),
}));
vi.mock("@/components/ui/button", async () => ({
  Button: (await import("./helpers/hook-host")).stub("Button"),
}));
vi.mock("@/components/form-feedback", () => ({
  useFormFeedback: () => ({ ref: null, attrs: () => ({}), error: () => null }),
}));
vi.mock("@/lib/rehearsal-actions", () => ({ createTeamRehearsal: vi.fn() }));
vi.mock("@/app/(interno)/pedidos/actions", () => ({ sendRequest: vi.fn() }));

import { NewRehearsalForm } from "@/components/editor/new-rehearsal-form";
import { RecipientFields } from "@/components/recipient-fields";
import { loadRequestSheetData } from "@/components/requests/new-request-form";
import { blockedText, markReach, sendableLabel } from "@/lib/team-reach";
import { fakeClient } from "./bandeja-leer-fake";
import { findAll, mount, open, textOf } from "./helpers/hook-host";

const USHERS = "20000000-0000-4000-8000-000000000001";
const SOUND = "20000000-0000-4000-8000-000000000002";
const DOOR = "20000000-0000-4000-8000-000000000003";
const teams = [
  { id: SOUND, name: "Sonido" },
  { id: DOOR, name: "Puerta" },
  { id: USHERS, name: "Ujieres" },
];
const row = (
  team_id: string,
  has_account: boolean,
  answers_requests: boolean,
  answers_invitations: boolean,
) => ({ team_id, has_account, answers_requests, answers_invitations });
const reach = {
  data: [
    row(SOUND, true, true, true),
    row(DOOR, true, true, false),
    row(USHERS, false, false, false),
  ],
};
const TEXT =
  "En Ujieres nadie tiene cuenta todavía: el pedido no le llegaría a nadie. Avisales por fuera de la app o elegí otro equipo.";

beforeEach(() => void vi.useFakeTimers());

describe("marking the teams", () => {
  const mark = (what: "requests" | "invitations", result: object = reach) =>
    markReach(
      fakeClient({}, { team_reach: result }).client,
      "org",
      Promise.resolve(teams),
      what,
    );

  it("a request needs anybody of the team; an invitation, its Responsable", async () => {
    expect((await mark("requests")).map(sendableLabel)).toEqual([
      "Sonido",
      "Puerta",
      "Ujieres · nadie con cuenta",
    ]);
    expect((await mark("invitations")).map(sendableLabel)).toEqual([
      "Sonido",
      "Puerta · nadie puede responder",
      "Ujieres · nadie con cuenta",
    ]);
  });

  it("a failed read marks nobody", async () => {
    expect(
      await mark("requests", { data: null, error: { message: "down" } }),
    ).toEqual(teams);
  });

  it("the «Nuevo pedido» sheet gets them marked, reading the teams once", async () => {
    const { client, calls } = fakeClient(
      { teams: { data: teams } },
      { team_reach: reach },
    );
    const data = await loadRequestSheetData(client, "org");
    expect(data.canSend).toBe(true);
    expect(data.teams.map((t) => t.blocked)).toEqual([
      undefined,
      undefined,
      "account",
    ]);
    expect(calls.filter((c) => c === "from:teams")).toHaveLength(1);
  });
});

describe("choosing who it is for", () => {
  const screen = () =>
    mount(() =>
      open(
        RecipientFields({
          name: "to",
          label: "Para",
          placeholder: "Elegí un equipo",
          submit: "Enviar pedido",
          options: [
            { value: "sonido", label: "Sonido", blocked: null },
            { value: "ujieres", label: "Ujieres", blocked: TEXT },
          ],
        }),
      ),
    );
  type Screen = ReturnType<typeof screen>;
  const select = (s: Screen) =>
    findAll(s.output, (n) => n.type === "select")[0];
  const choose = (s: Screen, value: string) =>
    (select(s).props.onChange as (e: object) => void)({ target: { value } });
  const alerts = (s: Screen) =>
    findAll(s.output, (n) => n.props.role === "alert").map(textOf);
  const off = (s: Screen) =>
    findAll(s.output, (n) => n.type === "SubmitButton")[0].props.disabled;

  it("nobody with an account: says why and turns «Enviar pedido» off", () => {
    const s = screen();
    expect(alerts(s)).toEqual([]);
    choose(s, "ujieres");
    expect(alerts(s)).toEqual([TEXT]);
    expect(select(s).props["aria-describedby"]).toBe("alert");
    expect(off(s)).toBe(true);
  });

  it("another team turns it back on", () => {
    const s = screen();
    choose(s, "ujieres");
    choose(s, "sonido");
    expect(alerts(s)).toEqual([]);
    expect(off(s)).toBe(false);
  });

  it("a draft that comes back is read too", async () => {
    const s = screen();
    const ref = select(s).props.ref as { current: unknown };
    ref.current = { value: "ujieres" };
    await s.settle();
    expect(off(s)).toBe(true);
  });
});

it("the text of the card, for a request and for an invitation", () => {
  const ushers = { id: USHERS, name: "Ujieres", blocked: "account" as const };
  expect(blockedText(ushers, "el pedido")).toBe(TEXT);
  expect(blockedText(ushers, "la invitación")).toBe(
    TEXT.replace("el pedido", "la invitación"),
  );
  expect(blockedText({ id: SOUND, name: "Sonido" }, "el pedido")).toBeNull();
});

it("«Reunión de mi equipo» cannot be created inviting a team nobody would answer from", () => {
  const s = mount(() =>
    open(
      NewRehearsalForm({
        teams: [{ id: "music", name: "Música" }],
        invitable: [
          { id: SOUND, name: "Sonido" },
          { id: USHERS, name: "Ujieres", blocked: "account" },
        ],
      }),
    ),
  );
  const picker = () => findAll(s.output, (n) => n.type === "PillPicker")[0];
  const off = () =>
    findAll(s.output, (n) => n.type === "Button")[0].props.disabled;
  const pick = (ids: string[]) =>
    (picker().props.onChange as (v: string[]) => void)(ids);
  expect(picker().props.options).toEqual([
    { id: SOUND, name: "Sonido" },
    { id: USHERS, name: "Ujieres · nadie con cuenta" },
  ]);
  pick([SOUND]);
  expect(off()).toBe(false);
  pick([SOUND, USHERS]);
  expect(textOf(s.output)).toContain(
    TEXT.replace("el pedido", "la invitación"),
  );
  expect(off()).toBe(true);
});
