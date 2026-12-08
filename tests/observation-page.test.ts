import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({ access: vi.fn(), status: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/components/load-state", () => ({
  renderLoadProblem: () => "No se pudo cargar",
}));
vi.mock("@/lib/live-actions", () => ({
  readLive: () => Promise.resolve({ ok: false, message: "", denied: false }),
}));
vi.mock("@/lib/meeting-nav", async (original) => ({
  ...(await original<typeof import("@/lib/meeting-nav")>()),
  loadMeetingNav: async () => {
    const r = m.status() as {
      data: { status: string } | null;
      error: unknown;
    };
    return r.error || !r.data
      ? { kind: "failure" }
      : {
          kind: "loaded",
          data: {
            title: "Domingo",
            date: "2026-12-20",
            time: "10:00",
            published: true,
            ...r.data,
          },
        };
  },
}));
vi.mock("@/components/meeting/meeting-nav", () => ({ MeetingNav: () => null }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  unstable_rethrow: () => {},
}));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import Observation from "../src/app/(interno)/cronograma/[id]/observacion/page";

const id = "11111111-1111-4111-8111-111111111111";
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      rpc: () => Promise.resolve({ data: [], error: null }),
    },
  });
});
const render = async () =>
  renderToStaticMarkup(
    await Observation({
      params: Promise.resolve({ id }),
      searchParams: Promise.resolve({}),
    }),
  );

it("R-19: a finished or cancelled meeting says so up front and offers no form", async () => {
  for (const status of ["finished", "cancelled"]) {
    m.status.mockReturnValue({ data: { status }, error: null });
    const html = await render();
    expect(html).toContain("Ya no se pueden enviar observaciones.");
    expect(html).not.toContain("Enviar observación</button>");
    expect(html).not.toContain('name="body"');
  }
});

it("R-19: an open meeting keeps the form", async () => {
  for (const status of ["draft", "published"]) {
    m.status.mockReturnValue({ data: { status }, error: null });
    const html = await render();
    expect(html).toContain("Enviar observación</button>");
    expect(html).not.toContain("ya está cerrada");
  }
});

it("R-19: if the status cannot be read the page says so (the database still decides on send)", async () => {
  m.status.mockReturnValue({ data: null, error: { message: "boom" } });
  const html = await render();
  expect(html).toContain("No se pudo cargar");
  expect(html).not.toContain("Enviar observación</button>");
});
