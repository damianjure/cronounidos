import { expect, it } from "vitest";
import { localPostgresEnvironment } from "../scripts/lib/local-postgres.mjs";
it.each([
  "postgresql://u:p@127.0.0.1:54322/postgres?host=remote.example",
  "postgresql://u:p@127.0.0.1:54322/postgres?hostaddr=203.0.113.1",
  "postgresql://u:p@127.0.0.1:54322/postgres?port=5432",
  "postgresql://u:p@127.0.0.1:54322/postgres?service=remote",
  "postgresql://u:p@127.0.0.1:54322/postgres#remote",
  "postgresql://u:p@localhost:54322/postgres",
  "postgresql://u:p@127.0.0.1:5432/postgres",
  "postgresql://u:p@remote.example:54322/postgres",
  "postgresql://u:%ZZ@127.0.0.1:54322/postgres",
  "host=remote.example dbname=postgres",
  undefined,
])("rejects non-exact local URLs without leaking inputs (%s)", (value) => {
  expect(() => localPostgresEnvironment(value)).toThrow();
  try {
    localPostgresEnvironment(value);
  } catch (error) {
    expect(error.message).not.toContain("u:p");
    expect(error.message).not.toContain("remote.example");
  }
});
it("strips PG environment overrides and accepts exact local URI", () => {
  const env = localPostgresEnvironment(
    "postgresql://u:p@127.0.0.1:54322/postgres",
    {
      PATH: "/bin",
      PGHOSTADDR: "203.0.113.1",
      PGSERVICE: "remote",
      PGOPTIONS: "-c search_path=other",
      PGPASSWORD: "private",
      PGPASSFILE: "/secret",
      PGPORT: "5432",
      PGDATABASE: "other",
      PGCONNECT_TIMEOUT: "999",
    },
  );
  expect(env).toEqual({ PATH: "/bin", PGCONNECT_TIMEOUT: "5" });
});
