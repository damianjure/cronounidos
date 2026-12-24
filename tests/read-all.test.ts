import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PAGE_SIZE, readAll } from "../src/lib/read-all";
import { cappedClient } from "./capped-client";

const list = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i }));
type Result = { data: { id: number }[] | null; error: unknown };

const read = (stub: ReturnType<typeof cappedClient>) =>
  readAll(
    () => stub.client.from("people") as unknown as PromiseLike<Result>,
    ["id"],
  );

describe("readAll", () => {
  it("uses the same page size as the database row cap", () => {
    const config = readFileSync("supabase/config.toml", "utf8");
    expect(config).toContain(`max_rows = ${PAGE_SIZE}`);
  });

  it("reads past the cap, in a stable order", async () => {
    const stub = cappedClient({ people: list(2500) });
    const result = await read(stub);
    expect(result.error).toBeNull();
    expect(result.data).toEqual(list(2500));
    expect(stub.requests.slice(1)).toEqual([
      { source: "people", orders: ["id"], range: [0, 999] },
      { source: "people", orders: ["id"], range: [1000, 1999] },
      { source: "people", orders: ["id"], range: [2000, 2999] },
    ]);
  });

  it("ends on an exact multiple of the page", async () => {
    const stub = cappedClient({ people: list(2000) });
    expect((await read(stub)).data).toHaveLength(2000);
  });

  it("is an error when a later page fails, never a partial list", async () => {
    const stub = cappedClient(
      { people: list(1500) },
      { failSecondPage: "people" },
    );
    const result = await read(stub);
    expect(result.data).toBeNull();
    expect(result.error).toEqual({ message: "boom" });
  });

  it("asks once, untouched, when the list fits", async () => {
    const stub = cappedClient({ people: list(999) });
    expect((await read(stub)).data).toHaveLength(999);
    expect(stub.requests).toEqual([
      { source: "people", orders: [], range: null },
    ]);
  });
});
