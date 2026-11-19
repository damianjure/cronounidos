import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  STALE_MESSAGE,
  clearStale,
  errorCopy,
  nextReachability,
} from "@/lib/connectivity";

const read = (path: string) => readFileSync(path, "utf8");

describe("nextReachability", () => {
  const table = [
    // prev, ok, onLine, next
    ["reachable", true, true, "reachable"],
    ["reachable", false, true, "unreachable"],
    ["unreachable", true, true, "reachable"],
    ["unreachable", false, true, "unreachable"],
    ["reachable", true, false, "unreachable"],
    ["reachable", false, false, "unreachable"],
    ["unreachable", true, false, "unreachable"],
    ["unreachable", false, false, "unreachable"],
  ] as const;
  it.each(table)("%s + ok=%s onLine=%s -> %s", (prev, ok, onLine, next) => {
    expect(nextReachability(prev, { ok, onLine })).toBe(next);
  });
});

describe("errorCopy", () => {
  it("says there is no connection when the phone is offline or the server is unreachable", () => {
    const network =
      "Sin conexión con el servidor. Probá de nuevo en un momento.";
    expect(errorCopy({ reachable: true, onLine: false })).toBe(network);
    expect(errorCopy({ reachable: false, onLine: true })).toBe(network);
    expect(errorCopy({ reachable: false, onLine: false })).toBe(network);
  });
  it("keeps the generic copy for every other error", () => {
    expect(errorCopy({ reachable: true, onLine: true })).toBe(
      "Fue un problema nuestro. Probá de nuevo en unos segundos.",
    );
  });
});

describe("clearStale", () => {
  it("drops the stale-response message once a read works or a sync ends", () => {
    expect(clearStale(STALE_MESSAGE, true)).toBe("");
  });
  it("keeps it while the sync has not worked", () => {
    expect(clearStale(STALE_MESSAGE, false)).toBe(STALE_MESSAGE);
  });
  it("never touches any other message", () => {
    expect(clearStale("Otra cosa", true)).toBe("Otra cosa");
    expect(clearStale("", true)).toBe("");
  });
});

describe("heartbeat endpoint", () => {
  it("answers 204 with no body, no cookies and no caching", async () => {
    const { GET } = await import("@/app/api/latido/route");
    const response = GET();
    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
  it("skips the session proxy so a Supabase outage is not read as our server being down", () => {
    expect(read("src/proxy.ts")).toMatch(/matcher:[\s\S]*api\/latido/);
  });
  it("does not read the session or any data", () => {
    const source = read("src/app/api/latido/route.ts");
    expect(source).not.toMatch(/cookies|supabase|accessContext|auth/i);
  });
});
