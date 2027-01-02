import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn(), from: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  notFound: () => {
    throw new Error("notFound");
  },
}));
import Calendar from "../src/app/(interno)/calendario/page";
import Coverage from "../src/app/(interno)/cobertura/page";

const NOTICE = "No se pudieron incluir los participantes";
const snapshot = { meetings: [], upcoming: [] };
type Result = { data: unknown; error: unknown };

function setup(participants: Result) {
  m.from.mockImplementation(() => {
    const q: Record<string, unknown> = {
      then: (resolve: (v: Result) => unknown) =>
        resolve({ data: [], error: null }),
    };
    for (const method of ["select", "eq", "in"]) q[method] = () => q;
    return q;
  });
  m.rpc.mockImplementation(async (name: string) => {
    if (name === "calendar_overview") return { data: snapshot, error: null };
    if (name === "coverage_matrix") return { data: [], error: null };
    if (name === "participant_coverage") return participants;
    return { data: false, error: null };
  });
}
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { email: "ana@example.invalid" },
    client: { from: m.from, rpc: m.rpc },
  });
});
const search = Promise.resolve({ month: "2029-10" });
const pages = {
  "/calendario": async () =>
    renderToStaticMarkup(await Calendar({ searchParams: search })),
  "/cobertura": async () =>
    renderToStaticMarkup(await Coverage({ searchParams: search })),
};

for (const [name, render] of Object.entries(pages)) {
  it(`${name} warns when participant_coverage fails`, async () => {
    setup({ data: null, error: { message: "boom", code: "XX000" } });
    expect(await render()).toContain(NOTICE);
  });
  it(`${name} stays quiet when participant_coverage is Forbidden`, async () => {
    setup({ data: null, error: { message: "Forbidden", code: "42501" } });
    expect(await render()).not.toContain(NOTICE);
  });
}
