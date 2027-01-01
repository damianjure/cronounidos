import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(url);
  },
}));
import {
  saveWorshipNote,
  saveWorshipTeam,
} from "../src/app/(interno)/repertorio/[id]/actions";

// Alabanza (S4) · las escrituras de la carga en Música. Las funciones
// de la base son las que deciden quién puede (Responsable de Música, Colabora o
// Admin); acá se verifica que la pantalla le pase exactamente lo elegido, que
// el equipo pueda quedar vacío y que
// la aclaración se recorte sin bloquear. Datos ficticios.
const meeting = "70000000-0000-4000-8000-000000000001";
const p1 = "70000000-0000-4000-8000-000000000011";
const p2 = "70000000-0000-4000-8000-000000000012";

type Field = [string, string];
const form = (...fields: Field[]) => {
  const data = new FormData();
  data.set("meetingId", meeting);
  for (const [name, value] of fields) data.append(name, value);
  return data;
};

beforeEach(() => {
  vi.clearAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ error: null });
});

it("el equipo del día puede quedar vacío: el paso es opcional", async () => {
  await expect(saveWorshipTeam(form())).rejects.toThrow("?ok=equipo-vacio");
  expect(m.rpc).toHaveBeenCalledWith("save_worship_day_team", {
    p_meeting: meeting,
    p_people: [],
    p_leader: null,
  });
});

it("guarda el equipo en orden y a quién lidera", async () => {
  await expect(
    saveWorshipTeam(form(["person", p2], ["person", p1], ["leader", p1])),
  ).rejects.toThrow("?ok=equipo");
  expect(m.rpc).toHaveBeenCalledWith("save_worship_day_team", {
    p_meeting: meeting,
    p_people: [p2, p1],
    p_leader: p1,
  });
});

it("un líder que la base rechaza se explica sin inventar un equipo", async () => {
  m.rpc.mockResolvedValue({
    error: { code: "CU411", message: "Invalid leader" },
  });
  await expect(
    saveWorshipTeam(form(["person", p1], ["leader", p2])),
  ).rejects.toThrow("?error=lider");
});

it("una persona mal escrita no llega a la base", async () => {
  await expect(saveWorshipTeam(form(["person", "no-es-uuid"]))).rejects.toThrow(
    "?error=equipo",
  );
  expect(m.rpc).not.toHaveBeenCalled();
});

it("la aclaración se recorta y vaciarla la borra", async () => {
  await expect(
    saveWorshipNote(form(["note", "  Falta la letra de la 3.  "])),
  ).rejects.toThrow("?ok=nota");
  expect(m.rpc).toHaveBeenCalledWith("save_worship_note", {
    p_meeting: meeting,
    p_note: "Falta la letra de la 3.",
  });
  vi.clearAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ error: null });
  await expect(saveWorshipNote(form(["note", "   "]))).rejects.toThrow(
    "?ok=nota",
  );
  expect(m.rpc).toHaveBeenCalledWith("save_worship_note", {
    p_meeting: meeting,
    p_note: null,
  });
});

it("una aclaración demasiado larga no se guarda", async () => {
  await expect(
    saveWorshipNote(form(["note", "a".repeat(501)])),
  ).rejects.toThrow("?error=nota");
  expect(m.rpc).not.toHaveBeenCalled();
});
