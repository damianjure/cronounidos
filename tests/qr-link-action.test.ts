import { beforeEach, expect, it, vi } from "vitest";

// Plan 6.3 · las acciones del QR: «Mostrar QR» reusa el mismo enlace de un uso
// (create_qr_link, tope de 10 minutos) y al cerrar lo anula (close_qr_link).
// Las acciones solo reenvían: quién puede y con qué rol lo decide el servidor.
const m = vi.hoisted(() => ({ rpc: vi.fn(), revalidate: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "o",
    client: { rpc: m.rpc },
  }),
}));
import {
  closeQrLink,
  createQrLink,
  loadQrLevels,
} from "@/app/(interno)/mi-area/invitaciones-actions";

const T = "11111111-1111-4111-8111-111111111111";
const token = "a".repeat(64);
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
beforeEach(() => {
  m.rpc.mockReset();
  m.revalidate.mockReset();
  vi.stubEnv("APP_URL", "https://unidos.example.invalid");
});

it("pide el código con el equipo y el rol, y devuelve el enlace para dibujar", async () => {
  m.rpc.mockResolvedValue({
    data: { id: "link-1", token, level: "collaborator" },
    error: null,
  });
  const r = await createQrLink(
    { message: "" },
    form({ team: T, level: "collaborator" }),
  );
  expect(m.rpc).toHaveBeenCalledWith("create_qr_link", {
    p_org: "o",
    p_team: T,
    p_level: "collaborator",
  });
  expect(r).toMatchObject({
    ok: true,
    linkId: "link-1",
    level: "collaborator",
    url: `https://unidos.example.invalid/unirse?t=${token}`,
  });
  expect(r.message).toMatch(/10 minutos/);
});

it("un rol inventado no llega al servidor", async () => {
  for (const level of ["admin", "owner", "", "pastor"])
    expect(
      await createQrLink({ message: "" }, form({ team: T, level })),
    ).toEqual({ message: "Revisá el equipo y el rol." });
  expect(m.rpc).not.toHaveBeenCalled();
});

it("cuando el servidor dice que no, la pantalla no inventa un enlace", async () => {
  m.rpc.mockResolvedValue({
    data: null,
    error: { message: "Forbidden" },
  });
  const r = await createQrLink(
    { message: "" },
    form({ team: T, level: "responsible" }),
  );
  expect(r.url).toBeUndefined();
  expect(r.ok).toBeUndefined();
  expect(r.message).toBe(
    "No podés crear un código en este equipo con ese rol.",
  );
});

it("cerrar la pantalla anula el código que se mostró", async () => {
  m.rpc.mockResolvedValue({ data: true, error: null });
  const linkId = "33333333-3333-4333-8333-333333333333";
  await closeQrLink({ message: "" }, form({ linkId }));
  expect(m.rpc).toHaveBeenCalledWith("close_qr_link", {
    p_org: "o",
    p_link: linkId,
  });
});

it("las opciones de rol son las del servidor; lo que no es un nivel no se muestra", async () => {
  m.rpc.mockResolvedValue({
    data: ["collaborator", "responsible", "admin", 7],
    error: null,
  });
  expect(await loadQrLevels(T)).toEqual(["collaborator", "responsible"]);
  expect(m.rpc).toHaveBeenCalledWith("qr_invite_options", {
    p_org: "o",
    p_team: T,
  });
  m.rpc.mockResolvedValue({ data: null, error: { message: "x" } });
  expect(await loadQrLevels(T)).toEqual([]);
  expect(await loadQrLevels("no-es-un-uuid")).toEqual([]);
});
