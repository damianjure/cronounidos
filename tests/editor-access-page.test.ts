import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("404");
  }),
}));
import NewMeeting from "../src/app/(interno)/cronograma/nueva/page";

beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      rpc: vi.fn(async () => ({ data: false, error: null })),
    },
  });
});

it("answers the shared 404 when editorContext denies creation", async () => {
  await expect(
    NewMeeting({ searchParams: Promise.resolve({}) }),
  ).rejects.toThrow("404");
});

it("keeps an editor permission lookup failure as a technical error", async () => {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      rpc: vi.fn(async () => ({
        data: null,
        error: { message: "offline" },
      })),
    },
  });
  await expect(
    NewMeeting({ searchParams: Promise.resolve({}) }),
  ).rejects.toThrow("No se pudieron verificar los permisos.");
});
