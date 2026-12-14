import { describe, expect, it } from "vitest";
import { limpiarSql } from "../scripts/fixtures/pasada-limpiar.mjs";

describe("pasada --limpiar", () => {
  const sql = limpiarSql("pasada-android", "pasada.invalid");

  it("keeps accounts of the same domain that belong to another org", () => {
    expect(sql).toContain("p.org_id is distinct from");
    expect(sql).toContain("m.org_id is distinct from");
    expect(sql).toContain(
      "delete from auth.users where id in (select id from pasada_users)",
    );
    expect(sql).not.toContain("delete from auth.users where email");
  });

  it("sweeps the meeting rows that have no org_id", () => {
    for (const column of [
      "meeting_id",
      "revision_id",
      "block_id",
      "assignment_id",
      "request_id",
    ])
      expect(sql).toContain(`where ${column}=any($1)`);
  });

  it("leaves alone the orphans that existed before the run", () => {
    expect(sql.indexOf("insert into pasada_prior")).toBeLessThan(
      sql.indexOf("do $limpiar$"),
    );
    expect(sql).toContain("not exists(select 1 from pasada_prior");
  });

  it("deletes everything in one transaction, accounts under FK rules", () => {
    expect(sql.startsWith("begin;")).toBe(true);
    expect(sql.endsWith("commit;")).toBe(true);
    expect(sql.indexOf("session_replication_role = origin")).toBeLessThan(
      sql.indexOf("delete from auth.users"),
    );
  });

  it("rejects values that could inject SQL", () => {
    expect(() => limpiarSql("x' or 1=1--", "pasada.invalid")).toThrow();
    expect(() => limpiarSql("pasada-android", "a'; drop")).toThrow();
  });
});
