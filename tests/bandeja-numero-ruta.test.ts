import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  load: vi.fn(),
  unread: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("@/lib/bandeja-load", () => ({ loadBandeja: m.load }));
vi.mock("@/lib/bandeja-lectura", () => ({ loadUnreadCount: m.unread }));
import { GET } from "../src/app/api/bandeja/route";
import { badgeState } from "@/components/bandeja/count-badge";

const approved = {
  state: "approved",
  orgId: "org",
  user: { id: "u" },
  client: {},
};
const load = (over = {}) => ({
  meetings: [],
  requests: [
    { id: "60000000-0000-4000-8000-000000000001", date: "2099-01-01" },
    { id: "60000000-0000-4000-8000-000000000002", date: "2099-01-02" },
  ],
  failed: [],
  ...over,
});
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue(approved);
  m.load.mockResolvedValue(load());
  m.unread.mockResolvedValue(3);
});

describe("GET /api/bandeja", () => {
  it("answers 401 without a session, never cached and without reading anything", async () => {
    m.access.mockResolvedValue({ state: "anonymous" });
    const response = await GET();
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(m.load).not.toHaveBeenCalled();
    expect(m.unread).not.toHaveBeenCalled();
  });

  it("returns the length of the list and the unread count, no-store", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ pending: 2, unread: 3 });
  });

  it("a failed part makes the number unknown, never zero or a partial count", async () => {
    m.load.mockResolvedValue(load({ failed: ["pedidos"] }));
    expect((await (await GET()).json()).pending).toBeNull();
    m.load.mockRejectedValue(new Error("down"));
    expect((await (await GET()).json()).pending).toBeNull();
  });

  it("a failed unread read is null, not zero", async () => {
    m.unread.mockRejectedValue(new Error("down"));
    expect(await (await GET()).json()).toEqual({ pending: 2, unread: null });
    m.unread.mockResolvedValue(null);
    expect((await (await GET()).json()).unread).toBeNull();
  });
});

describe("the badge", () => {
  it("shows the number, with a name that says what waits", () => {
    expect(badgeState({ pending: 4, unread: 0 })).toMatchObject({
      dot: false,
      text: "4",
      label: "Bandeja, 4 esperan respuesta",
    });
    expect(badgeState({ pending: 1, unread: null })?.label).toBe(
      "Bandeja, 1 espera respuesta",
    );
  });

  it("shows a dot when only something is unread", () => {
    expect(badgeState({ pending: 0, unread: 2 })).toMatchObject({ dot: true });
  });

  it("shows nothing when there is nothing or when a read failed", () => {
    expect(badgeState({ pending: 0, unread: 0 })).toBeNull();
    expect(badgeState({ pending: 0, unread: null })).toBeNull();
    expect(badgeState({ pending: null, unread: 5 })).toBeNull();
  });
});

describe("the number is never cached by the service worker", () => {
  it("sw.js only serves its own shell files and navigations", () => {
    const sw = readFileSync("public/sw.js", "utf8");
    expect(sw).toContain(
      "No API, authenticated document, RSC response or user data is ever cached",
    );
    expect(sw).not.toContain("/api/");
  });

  it("the badge reuses a reading for 30 s and refreshes on focus and visibility", () => {
    const source = readFileSync(
      "src/components/bandeja/count-badge.tsx",
      "utf8",
    );
    expect(source).toContain("30_000");
    expect(source).toContain('addEventListener("focus"');
    expect(source).toContain('addEventListener("visibilitychange"');
    expect(source).toContain('cache: "no-store"');
  });
});
