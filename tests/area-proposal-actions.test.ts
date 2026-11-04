import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  calls: [] as { name: string; args: Record<string, unknown> }[],
  fail: false,
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
import {
  decideAreaProposal,
  proposeAreaTask,
} from "../src/app/(interno)/mi-area/actions";

const meeting = "30000000-0000-4000-8000-000000000001";
const team = "30000000-0000-4000-8000-000000000002";
const task = "30000000-0000-4000-8000-000000000003";
beforeEach(() => {
  m.calls.length = 0;
  m.fail = false;
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      rpc: (name: string, args: Record<string, unknown>) => {
        m.calls.push({ name, args });
        return Promise.resolve({
          data: null,
          error: m.fail ? { message: "Forbidden" } : null,
        });
      },
    },
  });
});
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};

it("accepts a proposal through the database function", async () => {
  await expect(
    decideAreaProposal(form({ meeting, team, task, decision: "accept" })),
  ).rejects.toThrow(/ok=propuesta-aceptada/);
  expect(m.calls).toEqual([
    { name: "accept_area_task_proposal", args: { p_task: task } },
  ]);
});

it("rejects a proposal through the database function", async () => {
  await expect(
    decideAreaProposal(form({ meeting, team, task, decision: "reject" })),
  ).rejects.toThrow(/ok=propuesta-rechazada/);
  expect(m.calls).toEqual([
    { name: "reject_area_task_proposal", args: { p_task: task } },
  ]);
});

it("ends as an error when the database refuses, and ignores an unknown decision", async () => {
  m.fail = true;
  await expect(
    decideAreaProposal(form({ meeting, team, task, decision: "accept" })),
  ).rejects.toThrow(/error=propuesta/);
  m.calls.length = 0;
  await expect(
    decideAreaProposal(form({ meeting, team, task, decision: "delete" })),
  ).rejects.toThrow(/error=datos/);
  expect(m.calls).toEqual([]);
});

it("proposes a task with the title, note and required flag", async () => {
  await expect(
    proposeAreaTask(
      form({
        meeting,
        team,
        title: " Preparar el video ",
        note: "",
        required: "on",
      }),
    ),
  ).rejects.toThrow(/ok=propuesta-enviada/);
  expect(m.calls).toEqual([
    {
      name: "propose_area_task",
      args: {
        p_meeting: meeting,
        p_team: team,
        p_title: "Preparar el video",
        p_note: null,
        p_required: true,
      },
    },
  ]);
});

it("refuses an empty title without touching the database", async () => {
  await expect(
    proposeAreaTask(form({ meeting, team, title: "  ", note: "" })),
  ).rejects.toThrow(/error=propuesta/);
  expect(m.calls).toEqual([]);
});
