import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  current: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
  cookie: vi.fn(),
  setCookie: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({
    rpc: m.rpc,
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: m.current }) }),
    }),
    storage: { from: () => ({ upload: m.upload, remove: m.remove }) },
  }),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => m.cookie(name),
    set: m.setCookie,
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
import { completeProfile } from "@/app/completar-perfil/actions";
import { joinTeam, rememberLink } from "@/app/unirse/actions";
import { LINK_COOKIE } from "@/lib/invitations";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const google = {
  id: "u1",
  app_metadata: { provider: "google" },
  user_metadata: { avatar_url: "https://lh3.googleusercontent.com/a/x=s96-c" },
};

function form(over: Record<string, string | File> = {}) {
  const f = new FormData();
  const data = {
    firstName: "Ana",
    lastName: "Pérez",
    phone: "",
    birthDate: "",
    ...over,
  };
  for (const [k, v] of Object.entries(data)) f.set(k, v);
  // A caller cannot choose whose profile is written.
  f.set("userId", "attacker");
  return f;
}
const run = (f = form()) => completeProfile({ message: "" }, f);

beforeEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  m.cookie.mockReturnValue(undefined);
  m.access.mockResolvedValue({ state: "pending", user: { id: "u1" } });
  m.rpc.mockResolvedValue({ error: null });
  m.current.mockResolvedValue({ data: { avatar_path: null } });
  m.upload.mockResolvedValue({ error: null });
  m.remove.mockResolvedValue({ error: null });
});

it("validates before touching the database", async () => {
  const r = await run(form({ firstName: " " }));
  expect(r.fieldErrors).toMatchObject({ firstName: expect.any(String) });
  expect(m.rpc).not.toHaveBeenCalled();
});
it("rejects an invalid phone or birthday with a field error", async () => {
  expect((await run(form({ phone: "12" }))).fieldErrors).toMatchObject({
    phone: expect.any(String),
  });
  expect(
    (await run(form({ birthDate: "2999-01-01" }))).fieldErrors,
  ).toMatchObject({ birthDate: expect.any(String) });
});
it("saves through the RPC and sends a pending account to /pendiente", async () => {
  await expect(
    run(form({ phone: "+54 11 5555 0100", birthDate: "1990-03-14" })),
  ).rejects.toThrow("redirect:/pendiente?perfil=1");
  expect(m.rpc).toHaveBeenCalledWith("complete_my_profile", {
    p_first: "Ana",
    p_last: "Pérez",
    p_phone: "+54 11 5555 0100",
    p_birth: "1990-03-14",
    p_avatar_path: null,
    p_clear_avatar: false,
    // Nothing ticked: the photo stays private (Admin only).
    p_photo_shared: false,
  });
  expect(m.upload).not.toHaveBeenCalled();
});
it("one step: without a membership, saving also asks for access", async () => {
  vi.stubEnv("ACCESS_REQUEST_ORG_SLUG", "unidos-demo");
  const none = { state: "pending", membership: "none", user: { id: "u1" } };
  m.access.mockResolvedValue(none);
  await expect(run()).rejects.toThrow(/^redirect:\/pendiente\?perfil=1$/);
  expect(m.rpc.mock.calls.map(([name]) => name)).toEqual([
    "complete_my_profile",
    "request_access",
  ]);
  expect(m.rpc).toHaveBeenLastCalledWith("request_access", {
    p_slug: "unidos-demo",
  });
  // The data is saved even if the request fails, and the page says so.
  m.rpc.mockImplementation(async (name: string) => ({
    error: name === "request_access" ? { message: "down" } : null,
  }));
  await expect(run()).rejects.toThrow(
    "redirect:/pendiente?perfil=1&error=solicitud",
  );
});
it.each([
  ["already pending or invited", "pending", undefined, "unidos-demo"],
  ["suspended", "suspended", undefined, "unidos-demo"],
  ["coming from a team link", "none", "a".repeat(64), "unidos-demo"],
  ["no organization configured", "none", undefined, ""],
])(
  "saving does not ask for access: %s",
  async (_name, membership, link, slug) => {
    vi.stubEnv("ACCESS_REQUEST_ORG_SLUG", slug);
    m.cookie.mockImplementation((name: string) =>
      link && name === LINK_COOKIE ? { value: link } : undefined,
    );
    m.access.mockResolvedValue({
      state: "pending",
      membership,
      user: { id: "u1" },
    });
    await expect(run()).rejects.toThrow("redirect:/pendiente?perfil=1");
    expect(m.rpc).not.toHaveBeenCalledWith("request_access", expect.anything());
  },
);
it("«que mis compañeros vean mi foto» sends the consent to the RPC", async () => {
  await expect(run(form({ sharePhoto: "on" }))).rejects.toThrow("redirect:");
  expect(m.rpc).toHaveBeenCalledWith(
    "complete_my_profile",
    expect.objectContaining({ p_photo_shared: true }),
  );
});
it("saving drops the pages the browser prefetched while the data was missing", async () => {
  m.access.mockResolvedValue({ state: "approved", user: { id: "u1" } });
  await expect(run()).rejects.toThrow("redirect:/inicio");
  expect(m.revalidate).toHaveBeenCalledWith("/", "layout");
});
it("a failed save keeps the prefetched pages: nothing changed", async () => {
  m.rpc.mockResolvedValue({ error: { message: "boom" } });
  await run();
  expect(m.revalidate).not.toHaveBeenCalled();
});
it("an approved account goes back to the dashboard", async () => {
  m.access.mockResolvedValue({ state: "approved", user: { id: "u1" } });
  await expect(run()).rejects.toThrow("redirect:/inicio");
});
it("volver: an approved account continues to the page that asked for the data", async () => {
  m.access.mockResolvedValue({ state: "approved", user: { id: "u1" } });
  await expect(
    run(form({ volver: "/personas?view=por-aprobar" })),
  ).rejects.toThrow("redirect:/personas?view=por-aprobar");
});
it("volver: an outside or circular destination is ignored", async () => {
  m.access.mockResolvedValue({ state: "approved", user: { id: "u1" } });
  for (const bad of [
    "//evil.example",
    "https://evil.example",
    "/ingresar?x=1",
  ]) {
    await expect(run(form({ volver: bad }))).rejects.toThrow(
      "redirect:/inicio",
    );
  }
});
it("editing from «Mi cuenta» stays there; a pending account ignores that", async () => {
  m.access.mockResolvedValue({ state: "approved", user: { id: "u1" } });
  await expect(run(form({ from: "cuenta" }))).rejects.toThrow(
    "redirect:/cuenta?ok=datos",
  );
  m.access.mockResolvedValue({ state: "pending", user: { id: "u1" } });
  await expect(run(form({ from: "cuenta" }))).rejects.toThrow(
    "redirect:/pendiente?perfil=1",
  );
});
it("an anonymous visitor is sent to sign in", async () => {
  m.access.mockResolvedValue({ state: "anonymous" });
  await expect(run()).rejects.toThrow("redirect:/ingresar");
  expect(m.rpc).not.toHaveBeenCalled();
});
it("a database error shows a safe message, not the raw one", async () => {
  m.rpc.mockResolvedValue({ error: { message: "secret detail" } });
  const r = await run();
  expect(r.ok).not.toBe(true);
  expect(r.message).not.toContain("secret");
});

it("copies Google's photo into the caller's own folder when asked", async () => {
  m.access.mockResolvedValue({ state: "pending", user: google });
  const fetchMock = vi.fn(async () => new Response(JPEG, { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  await expect(run(form({ useGooglePhoto: "on" }))).rejects.toThrow(
    "redirect:/pendiente?perfil=1",
  );
  expect(fetchMock).toHaveBeenCalledWith(
    "https://lh3.googleusercontent.com/a/x=s256-c",
    expect.objectContaining({ redirect: "error" }),
  );
  expect(m.upload).toHaveBeenCalledWith("u1/avatar.jpg", expect.anything(), {
    contentType: "image/jpeg",
    upsert: true,
  });
  expect(m.rpc).toHaveBeenCalledWith(
    "complete_my_profile",
    expect.objectContaining({ p_avatar_path: "u1/avatar.jpg" }),
  );
});
it("does not fetch when the box is not ticked", async () => {
  m.access.mockResolvedValue({ state: "pending", user: google });
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  await expect(run()).rejects.toThrow("redirect:/pendiente?perfil=1");
  expect(fetchMock).not.toHaveBeenCalled();
});
it("an email account never triggers a fetch, even if it asks", async () => {
  m.access.mockResolvedValue({
    state: "pending",
    user: {
      id: "u1",
      app_metadata: { provider: "email" },
      user_metadata: { avatar_url: "https://lh3.googleusercontent.com/a/x" },
    },
  });
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  await expect(run(form({ useGooglePhoto: "on" }))).rejects.toThrow(
    "redirect:/pendiente?perfil=1&foto=error",
  );
  expect(fetchMock).not.toHaveBeenCalled();
});
it.each([
  ["a network failure", () => Promise.reject(new Error("down"))],
  ["an HTTP error", async () => new Response("no", { status: 500 })],
  ["a non-image body", async () => new Response("<html>", { status: 200 })],
  [
    "an oversized body",
    async () =>
      new Response(new Uint8Array(1_048_577).fill(0xff), { status: 200 }),
  ],
])("Google's photo failing (%s) never blocks the save", async (_n, impl) => {
  m.access.mockResolvedValue({ state: "pending", user: google });
  vi.stubGlobal("fetch", vi.fn(impl));
  await expect(run(form({ useGooglePhoto: "on" }))).rejects.toThrow(
    "redirect:/pendiente?perfil=1&foto=error",
  );
  expect(m.rpc).toHaveBeenCalledWith(
    "complete_my_profile",
    expect.objectContaining({ p_first: "Ana", p_avatar_path: null }),
  );
  expect(m.upload).not.toHaveBeenCalled();
});

it("stores an uploaded photo and removes the old file when the extension changes", async () => {
  m.current.mockResolvedValue({ data: { avatar_path: "u1/avatar.png" } });
  const file = new File([JPEG], "avatar.jpg", { type: "image/jpeg" });
  await expect(run(form({ photo: file }))).rejects.toThrow(
    "redirect:/pendiente?perfil=1",
  );
  expect(m.upload).toHaveBeenCalledWith(
    "u1/avatar.jpg",
    expect.anything(),
    expect.anything(),
  );
  expect(m.remove).toHaveBeenCalledWith(["u1/avatar.png"]);
});
it("does not delete the file it just replaced in place", async () => {
  m.current.mockResolvedValue({ data: { avatar_path: "u1/avatar.jpg" } });
  const file = new File([JPEG], "avatar.jpg", { type: "image/jpeg" });
  await expect(run(form({ photo: file }))).rejects.toThrow("redirect:");
  expect(m.remove).not.toHaveBeenCalled();
});
it.each([
  [
    "a fake image",
    new File([new TextEncoder().encode("<svg onload=x>")], "a.jpg", {
      type: "image/jpeg",
    }),
  ],
  [
    "an oversized file",
    new File([new Uint8Array(1_048_577).fill(0xff)], "a.jpg", {
      type: "image/jpeg",
    }),
  ],
])("rejects %s with a field error and writes nothing", async (_n, file) => {
  const r = await run(form({ photo: file }));
  expect(r.fieldErrors).toMatchObject({ photo: expect.any(String) });
  expect(m.upload).not.toHaveBeenCalled();
  expect(m.rpc).not.toHaveBeenCalled();
});
it("an uploaded photo that cannot be stored is an error, not a silent skip", async () => {
  m.upload.mockResolvedValue({ error: { message: "x" } });
  const file = new File([JPEG], "avatar.jpg", { type: "image/jpeg" });
  const r = await run(form({ photo: file }));
  expect(r.ok).not.toBe(true);
  expect(m.rpc).not.toHaveBeenCalled();
});
it("«quitar» clears the photo and deletes the file", async () => {
  m.current.mockResolvedValue({ data: { avatar_path: "u1/avatar.jpg" } });
  await expect(run(form({ removePhoto: "on" }))).rejects.toThrow("redirect:");
  expect(m.rpc).toHaveBeenCalledWith(
    "complete_my_profile",
    expect.objectContaining({ p_avatar_path: null, p_clear_avatar: true }),
  );
  expect(m.remove).toHaveBeenCalledWith(["u1/avatar.jpg"]);
});

it("remembering a link to sign in does not consent to joining after profile completion", async () => {
  const token = "d".repeat(64);
  const jar = new Map<string, string>();
  m.setCookie.mockImplementation((name: string, value: string) =>
    jar.set(name, value),
  );
  m.cookie.mockImplementation((name: string) =>
    jar.has(name) ? { value: jar.get(name) } : undefined,
  );
  const link = new FormData();
  link.set("token", token);
  link.set("to", "ingresar");
  await expect(rememberLink(link)).rejects.toThrow("redirect:/ingresar");
  await expect(run()).rejects.toThrow("redirect:/pendiente?perfil=1");
  expect(m.rpc).toHaveBeenCalledTimes(1);
  expect(m.rpc).toHaveBeenCalledWith("complete_my_profile", expect.anything());
});

async function confirmLinkNeedingName(token: string) {
  const jar = new Map<string, string>();
  m.setCookie.mockImplementation((name: string, value: string) =>
    jar.set(name, value),
  );
  m.cookie.mockImplementation((name: string) =>
    jar.has(name) ? { value: jar.get(name) } : undefined,
  );
  m.rpc.mockResolvedValueOnce({ data: { reason: "needs_name" }, error: null });
  const link = new FormData();
  link.set("token", token);
  await expect(joinTeam(link)).rejects.toThrow("redirect:/completar-perfil");
  return jar;
}

it("joins the team by itself after saving the data the link asked for (no second «Unirme»)", async () => {
  const token = "d".repeat(64);
  await confirmLinkNeedingName(token);
  m.rpc.mockImplementation(async (name: string) =>
    name === "redeem_member_link"
      ? { data: { joined: true }, error: null }
      : { error: null },
  );
  await expect(run()).rejects.toThrow("redirect:/inicio");
  expect(m.rpc).toHaveBeenCalledTimes(3);
  expect(m.rpc).toHaveBeenLastCalledWith("redeem_member_link", {
    p_token: token,
  });
});
it("starting sign-in again discards an earlier confirmation even for the same link", async () => {
  const token = "d".repeat(64);
  await confirmLinkNeedingName(token);
  const link = new FormData();
  link.set("token", token);
  await expect(rememberLink(link)).rejects.toThrow("redirect:/ingresar");
  m.rpc.mockClear();
  await expect(run()).rejects.toThrow("redirect:/pendiente?perfil=1");
  expect(m.rpc).toHaveBeenCalledTimes(1);
  expect(m.rpc).toHaveBeenCalledWith("complete_my_profile", expect.anything());
});
it("does not redeem a confirmed link when the saved link is different", async () => {
  const jar = await confirmLinkNeedingName("d".repeat(64));
  jar.set("unirse", "e".repeat(64));
  m.rpc.mockClear();
  await expect(run()).rejects.toThrow("redirect:/pendiente?perfil=1");
  expect(m.rpc).toHaveBeenCalledTimes(1);
  expect(m.rpc).toHaveBeenCalledWith("complete_my_profile", expect.anything());
});
it("a different account cannot redeem a previously confirmed link", async () => {
  const token = "d".repeat(64);
  await confirmLinkNeedingName(token);
  m.access.mockResolvedValue({ state: "pending", user: { id: "u2" } });
  m.rpc.mockClear();
  await expect(run()).rejects.toThrow("redirect:/pendiente?perfil=1");
  expect(m.rpc).toHaveBeenCalledTimes(1);
  expect(m.rpc).toHaveBeenCalledWith("complete_my_profile", expect.anything());
});
it("a refused link after the profile goes back to the link page with the reason", async () => {
  const token = "d".repeat(64);
  await confirmLinkNeedingName(token);
  m.rpc.mockImplementation(async (name: string) =>
    name === "redeem_member_link"
      ? { data: { joined: false, reason: "used" }, error: null }
      : { error: null },
  );
  await expect(run()).rejects.toThrow(`redirect:/unirse?t=${token}&r=used`);
});
it("a kept value that is not a link is ignored", async () => {
  m.cookie.mockReturnValue({ value: "no-es-un-enlace" });
  await expect(run()).rejects.toThrow("redirect:/pendiente?perfil=1");
  expect(m.rpc).not.toHaveBeenCalledWith(
    "redeem_member_link",
    expect.anything(),
  );
});
