import { beforeEach, expect, it, vi } from "vitest";

// DECISIONS 24/12/2026 · «Enlace para esta persona»: the actions only forward
// to create_person_link and redeem_person_link; the database decides.
const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  set: vi.fn(),
  revalidate: vi.fn(),
  redirect: vi.fn((to: string) => {
    throw new Error(`REDIRECT:${to}`);
  }),
  from: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ set: m.set, get: () => undefined }),
}));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "o",
    client: { rpc: m.rpc },
  }),
  accessContext: async () => ({ state: "pending", user: { id: "u1" } }),
}));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({ rpc: m.rpc, from: m.from }),
}));
import {
  createPersonLink,
  createQrLink,
} from "@/app/(interno)/mi-area/invitaciones-actions";
import { joinAsPerson, joinTeam } from "@/app/unirse/actions";
import { linkJoinMessage } from "@/lib/invitations";

const TEAM = "11111111-1111-4111-8111-111111111111";
const PERSON = "22222222-2222-4222-8222-222222222222";
const token = "c".repeat(64);
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("APP_URL", "https://unidos.example.invalid");
});

it("creates the link for that record and returns it once", async () => {
  m.rpc.mockResolvedValue({ data: { id: "l1", token }, error: null });
  const r = await createPersonLink(
    { message: "" },
    form({ team: TEAM, person: PERSON }),
  );
  expect(m.rpc).toHaveBeenCalledWith("create_person_link", {
    p_org: "o",
    p_person: PERSON,
    p_team: TEAM,
    p_purpose: "link",
  });
  expect(r).toMatchObject({
    ok: true,
    url: `https://unidos.example.invalid/unirse?t=${token}`,
  });
  expect(r.message).toMatch(/30 días/);
});

it("a refusal says so and gives no link", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "Forbidden" } });
  const r = await createPersonLink(
    { message: "" },
    form({ team: TEAM, person: PERSON }),
  );
  expect(r.ok).toBeUndefined();
  expect(r.url).toBeUndefined();
  expect(r.message).toBe("No podés crear un enlace para esta persona.");
});

it("the QR of a record asks for the person link, never a team QR", async () => {
  m.rpc.mockResolvedValue({ data: { id: "l2", token }, error: null });
  const r = await createQrLink(
    { message: "" },
    form({ team: TEAM, person: PERSON, level: "collaborator" }),
  );
  expect(m.rpc.mock.calls).toEqual([
    [
      "create_person_link",
      { p_org: "o", p_person: PERSON, p_team: TEAM, p_purpose: "qr" },
    ],
  ]);
  expect(r).toMatchObject({ ok: true, linkId: "l2", level: "collaborator" });
});

it("a person link opened by the general button goes back to the named confirmation", async () => {
  m.rpc.mockResolvedValue({
    data: { joined: false, reason: "person_link" },
    error: null,
  });
  await expect(joinTeam(form({ token }))).rejects.toThrow(
    new RegExp(`^REDIRECT:/unirse\\?t=${token}$`),
  );
});

it("confirming as that person redeems the person link and clears the kept one", async () => {
  m.rpc.mockResolvedValue({ data: { joined: true }, error: null });
  await expect(joinAsPerson(form({ token }))).rejects.toThrow(
    "REDIRECT:/inicio",
  );
  expect(m.rpc).toHaveBeenCalledWith("redeem_person_link", { p_token: token });
  expect(m.set).toHaveBeenCalledWith(
    "unirse",
    "",
    expect.objectContaining({ maxAge: 0 }),
  );
});

it("each refusal of a person link has its own message", () => {
  const generic = linkJoinMessage("nope");
  for (const reason of [
    "person_taken",
    "person_inactive",
    "account_linked",
    "email_other_person",
    "person_scope",
    "person_invited",
    "account_deleted",
  ])
    expect(linkJoinMessage(reason)).not.toBe(generic);
});
