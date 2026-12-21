import { beforeEach, expect, it, vi } from "vitest";
import { notFound } from "next/navigation";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import { PersonasParticipants } from "../src/components/meeting/personas-participants";
import { loadParticipantsBoard } from "../src/lib/staffing/participants-board";

const id = "10000000-0000-4000-8000-000000000001";

/** What the Personas page does with participants: load the board, draw it. */
async function Participants({ params }: { params: Promise<{ id: string }> }) {
  const { id: meetingId } = await params;
  const access = await m.access();
  const board = await loadParticipantsBoard(access, meetingId, async () => {
    const meeting = await access.client
      .from("meetings")
      .select("title,draft_revision_id,published_revision_id")
      .eq("id", meetingId)
      .maybeSingle();
    return {
      title: meeting.data?.title,
      revisionId:
        meeting.data?.draft_revision_id ?? meeting.data?.published_revision_id,
    };
  });
  if (!board) notFound();
  return createElement(PersonasParticipants, { id: meetingId, board });
}
const uid = (n: number) =>
  `20000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const row = (n: number, over: Record<string, unknown> = {}) => ({
  id: uid(n),
  blockKey: uid(900),
  kind: "person",
  label: `Persona ${n}`,
  function: "Oración",
  personId: uid(100 + n),
  personName: `Persona ${n}`,
  hasAccount: true,
  referentName: null,
  status: "pending",
  version: 1,
  canRemove: true,
  history: [],
  note: null,
  confirmedBy: null,
  canConfirm: true,
  ...over,
});
const chain = (data: unknown) => {
  const c: Record<string, unknown> = {};
  for (const k of ["select", "eq", "order"]) c[k] = () => c;
  c.maybeSingle = () => Promise.resolve({ data, error: null });
  c.then = (ok: (v: unknown) => unknown) =>
    Promise.resolve({ data: [], error: null }).then(ok);
  return c;
};
const render = async (rows: unknown[]) => {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      rpc: (name: string) =>
        Promise.resolve(
          name === "list_meeting_participants"
            ? { data: rows, error: null }
            : { data: [], error: null },
        ),
      from: () =>
        chain({
          title: "Encuentro DEMO",
          draft_revision_id: null,
          published_revision_id: null,
        }),
    },
  });
  return renderToStaticMarkup(
    await Participants({
      params: Promise.resolve({ id }),
    }),
  );
};
beforeEach(() => vi.resetAllMocks());

it("renders one row per participant with the answer in words", async () => {
  const html = await render([
    row(1, { status: "confirmed" }),
    row(2, { kind: "group", label: "Coro", personName: null }),
  ]);
  expect(html.match(/class="participant-row"/g)).toHaveLength(2);
  expect(html).toContain('aria-label="Persona 1"');
  expect(html).toContain('aria-label="Coro"');
  expect(html).toContain(">Confirmado<");
  expect(html).toContain(">Pendiente<");
});

// Owner 08/12/2026 (variant 2): the answers come first inside the open row
// and «Quitar» closes it, beside the folded note.
it("puts Confirmado and No puede before Quitar inside the row", async () => {
  const html = await render([row(1)]);
  const foot = html.indexOf('class="participant-foot"');
  expect(foot).toBeGreaterThan(-1);
  expect(html.indexOf(">Quitar<")).toBeGreaterThan(foot);
  expect(html.indexOf(">Confirmado<")).toBeLessThan(foot);
  expect(html).toContain(">No puede<");
});

it("offers no Quitar when the row cannot be removed", async () => {
  const html = await render([row(1, { canRemove: false })]);
  expect(html).not.toContain(">Quitar<");
});

it.each(["Forbidden", "permission denied"])(
  "denies the whole page before reading participant rows (%s)",
  async (message) => {
    const rpc = vi
      .fn()
      .mockResolvedValue({ data: null, error: { message, code: "42501" } });
    m.access.mockResolvedValue({
      state: "approved",
      orgId: "org",
      client: { rpc },
    });
    await expect(
      Participants({
        params: Promise.resolve({ id }),
      }),
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("list_meeting_groups", { p_org: "org" });
  },
);
it("does not disguise a groups transport failure as an empty page", async () => {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      rpc: vi.fn().mockResolvedValue({
        data: null,
        error: { message: "connection lost", code: "08006" },
      }),
    },
  });
  await expect(
    Participants({
      params: Promise.resolve({ id }),
    }),
  ).rejects.toThrow("No se pudieron verificar los permisos de participantes.");
});

it("places the availability exception reason before submitting", async () => {
  const html = await render([]);
  const reason = html.indexOf('name="unavailableReason"');
  expect(reason).toBeGreaterThan(-1);
  expect(reason).toBeLessThan(html.indexOf(">Agregar persona</button>"));
});

it("chooses Persona or Grupo once instead of two selects joined by «o»", async () => {
  const html = await render([]);
  expect(html).toContain('name="targetKind" checked="" value="person"');
  expect(html).toContain('name="targetKind" value="group"');
  expect(html).toContain('data-pill-picker="single"');
  expect(html).not.toContain('name="groupId"');
  expect(html).not.toContain("— o elegí un grupo —");
});

it("picks the person with the people search, never a long dropdown", async () => {
  const html = await render([]);
  expect(html).not.toContain('<select name="personId"');
  expect(html).toMatch(
    /data-pill-picker="single"[\s\S]*role="combobox"[^>]*required/,
  );
});

it("the person search is labeled like the other fields (14/600)", async () => {
  const html = await render([]);
  expect(html).toMatch(
    /data-pill-picker="single"><legend class="field-label">Persona<\/legend>/,
  );
  const css = (await import("node:fs")).readFileSync(
    "src/app/globals.css",
    "utf8",
  );
  expect(css).toMatch(
    /\.team-fieldset > legend\.field-label \{\s*font-size: var\(--text-sm\);\s*font-weight: var\(--weight-strong\);/,
  );
});
