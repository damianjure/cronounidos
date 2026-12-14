import { createElement } from "react";
import { prerender } from "react-dom/static";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/confirmation-actions", () => ({
  respondAssignments: vi.fn(),
  answerLiveReplacement: vi.fn(),
  setAssignmentNote: vi.fn(),
}));
vi.mock("@/components/ui/use-back-dismiss", () => ({
  useBackDismiss: () => ({ retire: async () => undefined }),
}));

const { ConfirmTab } = await import("@/components/respuestas/confirm-tab");

// Respuestas (08/12/2026, like old issue 4 in Avisos): only the first pending
// meeting keeps a primary «Confirmar»; every other one is outlined.
const id = (i: number) =>
  `50000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
const row = (i: number, activity = "Puesto de la reunión") => ({
  id: id(100 + i),
  status: "pending" as const,
  respondedAt: null,
  personId: id(1),
  personName: "Alex Ejemplo",
  teamName: "Música",
  roleName: "Voz",
  activity,
  history: [],
});
const meeting = (i: number, date: string, own = [row(i)]) => ({
  meetingId: id(200 + i),
  title: `Reunión ${i}`,
  date,
  own,
  managesOthers: false,
});

const render = async (meetings: ReturnType<typeof meeting>[]) => {
  const { prelude } = await prerender(
    createElement(ConfirmTab, {
      meetings,
      proposals: [],
      ownPersonId: id(1),
      ownName: "Alex Ejemplo",
      failed: false,
    } as never),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
const confirmClasses = (html: string) =>
  [
    ...html.matchAll(
      /<button[^>]*class="([^"]*)"[^>]*>(?:<[^>]+>)*Confirmar</g,
    ),
  ].map((m) => m[1]);

describe("Respuestas: one primary «Confirmar»", () => {
  it("only the first pending meeting is primary", async () => {
    const classes = confirmClasses(
      await render([
        meeting(1, "2099-12-13"),
        meeting(2, "2099-12-20"),
        meeting(3, "2099-12-27"),
      ]),
    );
    expect(classes).toHaveLength(3);
    expect(classes[0]).toContain("button-primary");
    expect(classes.slice(1).every((c) => c.includes("button-outline"))).toBe(
      true,
    );
  });

  it("a card answered post by post has one primary, on its first post", async () => {
    const classes = confirmClasses(
      await render([
        meeting(1, "2099-12-13", [row(1, "Alabanza"), row(2, "Ofrendas")]),
      ]),
    );
    expect(classes).toHaveLength(2);
    expect(classes.filter((c) => c.includes("button-primary"))).toHaveLength(1);
    expect(classes[0]).toContain("button-primary");
  });
});
