// A published meeting opens in «Ver» for who edits and cannot publish.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { opensViewOnly, readCanPublish } from "@/lib/meeting-nav-rules";

const client = (answer: () => unknown) => ({
  rpc: vi.fn(
    async () => answer() as { data: unknown; error: { code: string } | null },
  ),
});

describe("who opens a published meeting in «Ver»", () => {
  it.each([
    ["Admin and Coordinación who publish", "published", true, false],
    ["who edits and cannot publish", "published", false, true],
    ["a draft, who cannot publish", "draft", false, false],
    ["an unread permission", "published", undefined, false],
  ])("%s", (_, status, canPublish, viewOnly) => {
    expect(opensViewOnly({ status, canPublish })).toBe(viewOnly);
  });

  it("asks the database, once, for the church", async () => {
    const yes = client(() => ({ data: true, error: null }));
    expect(await readCanPublish(yes, "org")).toBe(true);
    expect(yes.rpc).toHaveBeenCalledWith("can_publish_meetings", {
      p_org: "org",
    });
    const no = client(() => ({ data: false, error: null }));
    expect(await readCanPublish(no, "org")).toBe(false);
  });

  it("answers «unknown» when it cannot be read, never «no»", async () => {
    const failed = client(() => ({ data: null, error: { code: "PGRST202" } }));
    expect(await readCanPublish(failed, "org")).toBeUndefined();
    const offline = client(() => {
      throw new Error("offline");
    });
    expect(await readCanPublish(offline, "org")).toBeUndefined();
  });

  // Without this button the new link would take the editor away from them.
  it("«Ver» offers «Editar» to whoever can edit, publishing or not", () => {
    const view = readFileSync(
      "src/app/(interno)/cronograma/[id]/ver/consultation.tsx",
      "utf8",
    );
    expect(view).toMatch(
      /\{agenda\.canEdit && \(\s*<Link\s+replace\s+className="button button-outline"\s+href=\{`\/cronograma\/\$\{id\}\$\{origin\}`\}\s*>\s*(?:<Pencil [^>]*\/>\s*)?Editar\s*</,
    );
    expect(view).not.toContain("canPublish");
  });
});
