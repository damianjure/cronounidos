import { beforeEach, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({ state: "approved", client: { rpc } }),
}));
import { requestTeamDays } from "@/components/team/request-days-action";

const T = "11111111-1111-4111-8111-111111111111";
const ask = async (month = "2027-01-01") => {
  const form = new FormData();
  form.set("teamId", T);
  form.set("month", month);
  return requestTeamDays(form).then(
    () => "",
    (e: Error) => e.message,
  );
};
const back = (answer: string) =>
  `REDIRECT /mi-area/equipo?tab=disponibilidad&equipo=${T}&${answer}#pedir-dias`;

beforeEach(() => rpc.mockReset());

it("comes back to the «Pedir días» panel with how many people got it", async () => {
  rpc.mockResolvedValue({ data: 4, error: null });
  expect(await ask()).toBe(back("ok=dias-4"));
});

it("comes back to the same panel when it could not be sent", async () => {
  expect(await ask("enero")).toBe(back("error=dias-mes"));
  rpc.mockResolvedValue({ data: null, error: { code: "42501" } });
  expect(await ask()).toBe(back("error=dias-permiso"));
  rpc.mockResolvedValue({ data: null, error: { code: "XX000" } });
  expect(await ask()).toBe(back("error=dias-guardar"));
});
