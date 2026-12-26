import { beforeEach, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  confirms: [] as { title: string; destructive?: boolean }[],
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: vi.fn() }));
vi.mock("@/components/confirm-form", () => ({
  ConfirmForm: (props: {
    confirm: { title: string; destructive?: boolean };
    children: ReactNode;
  }) => {
    m.confirms.push(props.confirm);
    return createElement("form", { "data-asks-first": "" }, props.children);
  },
}));
import { AvailabilityView } from "../src/components/respuestas/availability-view";

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const me = uuid(1);
const mine = uuid(2);
const other = uuid(3);
const blocked = uuid(10);
const free = uuid(11);

const assignment = (id: number, status: string) => ({
  id: uuid(id),
  status,
  respondedAt: null,
  personId: mine,
  personName: "Ana Ficticia",
  teamName: "Música",
  roleName: "Guitarra",
  activity: "Puesto de la reunión",
  history: [],
});

function setup({ status = "confirmed", days = true } = {}) {
  const meetings = [
    { id: blocked, title: "Culto bloqueado", date: "2099-12-06" },
    { id: free, title: "Culto libre", date: "2099-12-13" },
  ];
  const answers: Record<string, unknown> = {
    list_unavailability: days
      ? [
          {
            id: uuid(20),
            person_id: mine,
            starts_on: "2099-12-06",
            ends_on: "2099-12-06",
            note: null,
          },
        ]
      : [],
    confirmation_meetings: meetings,
  };
  m.rpc.mockImplementation(
    async (name: string, args?: { p_meeting?: string }) => {
      if (name === "get_meeting_confirmations") {
        const meeting = meetings.find((x) => x.id === args?.p_meeting)!;
        return {
          data: {
            meetingId: meeting.id,
            title: meeting.title,
            date: meeting.date,
            assignments: [assignment(30, status)],
          },
          error: null,
        };
      }
      return { data: answers[name] ?? [], error: null };
    },
  );
}
const client = {
  rpc: m.rpc,
  from: (table: string) => {
    const q: Record<string, unknown> = {
      maybeSingle: async () => ({
        data:
          table === "profiles"
            ? { person_id: mine, display_name: "Ana" }
            : { first_name: "Ana", last_name: "Ficticia" },
        error: null,
      }),
    };
    for (const k of ["select", "eq", "order"]) q[k] = () => q;
    return q;
  },
};
const render = async (persona?: string, saved = false) =>
  renderToStaticMarkup(
    await AvailabilityView({
      access: {
        state: "approved",
        orgId: uuid(4),
        user: { id: me },
        client,
      } as never,
      query: saved ? { persona, ok: "agregado", t: "1" } : { persona },
    }),
  );
beforeEach(() => {
  vi.resetAllMocks();
  m.confirms.length = 0;
});

it("says what is assigned on a blocked day and offers to decline it there", async () => {
  setup();
  const html = await render();
  expect(html).toContain("Culto bloqueado");
  expect(html).toContain("Guitarra");
  expect(html).toContain("Avisar que no puedo");
  // The existing decline action, staying on this page, with what it expects.
  expect(html).toContain('name="volver" value="aqui"');
  expect(html).toContain(`name="meetingId" value="${blocked}"`);
  expect(html).toContain(`name="personId" value="${mine}"`);
  expect(html).toContain(uuid(30));
  expect(html).not.toContain("Culto libre");
});
it("brings the notice into view right after saving a day", async () => {
  setup();
  expect(await render()).not.toContain("data-reveal");
  expect(await render(undefined, true)).toContain('data-reveal="1"');
  setup({ status: "unavailable" });
  expect(await render(undefined, true)).not.toContain("data-reveal");
});
it("shows the outcome instead of the button once declined", async () => {
  setup({ status: "unavailable" });
  const html = await render();
  expect(html).toContain("Ya avisaste que no podés.");
  expect(html).not.toContain("Avisar que no puedo");
});
it("says nothing without blocked days, or on someone else's days", async () => {
  setup({ days: false });
  expect(await render()).not.toContain("Avisar que no puedo");
  setup();
  expect(await render(other)).not.toContain("Avisar que no puedo");
});
it("asks before removing a blocked day", async () => {
  setup();
  const html = await render();
  expect(html).toContain("data-asks-first");
  expect(m.confirms).toEqual([
    expect.objectContaining({
      title: expect.stringContaining("¿Quitar"),
    }),
  ]);
  // A blocked day can be marked again: the button is not red (25/12/2026).
  expect(m.confirms[0].destructive).toBeFalsy();
});
