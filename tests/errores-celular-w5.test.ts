import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  from: vi.fn(),
  ctx: vi.fn(),
  cookieSet: vi.fn(),
  join: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  requireAccess: m.access,
  accessContext: m.ctx,
  enforceProfileGate: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Error(`redirect:${url}`);
  }),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ set: m.cookieSet, get: () => undefined }),
}));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({ rpc: m.rpc, from: m.from }),
}));
import { saveDirectoryItem } from "../src/app/(interno)/personas/actions";
import { metadataSchema, blockSchema } from "../src/lib/editor/model";
import { PersonasNotices } from "../src/components/personas/notices";
import { joinTeam } from "../src/app/unirse/actions";

const src = (p: string) => readFileSync(p, "utf8");
const team = (name = "Equipo ficticio") => {
  const f = new FormData();
  f.set("kind", "teams");
  f.set("name", name);
  f.set("active", "on");
  return f;
};
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc, from: m.from },
  });
  m.rpc.mockResolvedValue({ data: true, error: null });
  m.from.mockReturnValue({ insert: m.insert });
  m.insert.mockResolvedValue({ error: null });
});

// S9: duplicate team name.
it("a duplicate team name says so instead of blaming the connection", async () => {
  m.insert.mockResolvedValue({
    error: { code: "23505", message: "duplicate key value" },
  });
  const r = await saveDirectoryItem({ message: "" }, team());
  expect(r.message).toBe("Ya existe un equipo con ese nombre.");
});
it("a real failure keeps the connection message and a good save still works", async () => {
  m.insert.mockResolvedValue({ error: { message: "fetch failed" } });
  const r = await saveDirectoryItem({ message: "" }, team());
  expect(r.message).toContain("Revisá la conexión");
  m.insert.mockResolvedValue({ error: null });
  expect(await saveDirectoryItem({ message: "" }, team())).toMatchObject({
    ok: true,
  });
});

// S9: empty meeting title.
const meta = {
  title: "Reunión",
  date: "2026-12-20",
  startLocalTime: "10:00",
  timezone: "America/Argentina/Buenos_Aires",
  meetingTypeId: null,
  seriesId: null,
};
it("an empty meeting title has a Spanish message", () => {
  const r = metadataSchema.safeParse({ ...meta, title: "  " });
  expect(r.success).toBe(false);
  expect(r.error?.issues[0].message).toBe("Poné un título.");
  expect(metadataSchema.safeParse(meta).success).toBe(true);
});
it("an empty block name has a Spanish message too", () => {
  const r = blockSchema.safeParse({ name: "" });
  const msgs = r.error?.issues.map((i) => i.message) ?? [];
  expect(msgs).toContain("Poné un nombre.");
});

// S13
it("«Suspender acceso» asks first and says what happened", () => {
  const code = src("src/components/personas/access-block.tsx");
  const i = code.indexOf("<ConfirmForm\n          action={suspendMember}");
  expect(i).toBeGreaterThan(-1);
  const html = renderToStaticMarkup(
    createElement(PersonasNotices, { ok: "suspendido" }),
  );
  expect(html).toContain("Acceso suspendido.");
  expect(html).not.toContain("Operación completada.");
});
it("other notices keep their text", () => {
  expect(
    renderToStaticMarkup(createElement(PersonasNotices, { ok: "rol" })),
  ).toContain("Rol guardado.");
});

// S14: suspended account on /cuenta.
it("a suspended account on /cuenta goes to /pendiente, not to the profile form", async () => {
  vi.doMock("@/lib/supabase/server", () => ({
    serverClient: async () => ({}),
  }));
  const { default: Account } = await import("../src/app/cuenta/page");
  m.ctx.mockResolvedValue({
    state: "pending",
    user: { id: "u" },
    membership: "suspended",
  });
  await expect(Account({ searchParams: Promise.resolve({}) })).rejects.toThrow(
    "redirect:/pendiente",
  );
  m.ctx.mockResolvedValue({
    state: "pending",
    user: { id: "u" },
    membership: "none",
  });
  await expect(Account({ searchParams: Promise.resolve({}) })).rejects.toThrow(
    "redirect:/completar-perfil",
  );
});

// S14: one confirmation to join.
const token = "c".repeat(64);
it("confirming the link also accepts the offer it leaves, so no second «Aceptar»", async () => {
  const sel = {
    select: () => sel,
    eq: () => sel,
    order: () => sel,
    limit: () => sel,
    maybeSingle: async () => ({ data: { id: "offer-1" }, error: null }),
  };
  m.from.mockReturnValue(sel);
  m.rpc.mockImplementation(async (name: string) =>
    name === "redeem_member_link"
      ? { data: { joined: true, offer: true, teamId: "t1" }, error: null }
      : { data: { ok: true }, error: null },
  );
  const f = new FormData();
  f.set("token", token);
  await expect(joinTeam(f)).rejects.toThrow("redirect:/inicio");
  expect(m.rpc).toHaveBeenCalledWith("respond_invitation_offer", {
    p_offer: "offer-1",
    p_accept: true,
  });
});
it("if the offer cannot be accepted the join still succeeds", async () => {
  m.from.mockImplementation(() => {
    throw new Error("x");
  });
  m.rpc.mockResolvedValue({
    data: { joined: true, offer: true, teamId: "t1" },
    error: null,
  });
  const f = new FormData();
  f.set("token", token);
  await expect(joinTeam(f)).rejects.toThrow("redirect:/inicio");
});

// S9: wrong current password marks its field.
it("the change-password form wires the current field's error", () => {
  const code = src("src/components/change-password-form.tsx");
  expect(code).toContain('{...attrs("current")}');
  expect(code).toContain('error("current")');
});
