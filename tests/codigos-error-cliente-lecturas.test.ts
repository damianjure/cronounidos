// PR C, grupo 5 (lecturas «Forbidden» → notFound / pantalla de permiso): el
// permiso negado se lee por código (42501) o por el texto viejo, igual que
// antes; un error ajeno no se toma por permiso.
import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));
import { renderToStaticMarkup } from "react-dom/server";
import Calendar from "@/app/(interno)/calendario/page";
import Coverage from "@/app/(interno)/cobertura/page";
import PeopleMatrix from "@/app/(interno)/cobertura/personas/page";
import History from "@/app/(interno)/administracion/historial/page";
import { dbErrorVariants, otherDbError } from "./helpers/db-error-variants";

// El historial primero pregunta si es administrador y recién después lee.
const failWith = (error: unknown) =>
  m.rpc.mockImplementation(async (name: string) =>
    name === "has_permission"
      ? { data: true, error: null }
      : { data: null, error },
  );
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: { rpc: m.rpc },
  });
});
async function outcome(run: () => Promise<unknown>) {
  try {
    const out = await run();
    return typeof out === "object" && out
      ? renderToStaticMarkup(out as never)
      : String(out);
  } catch (e) {
    return (e as Error).message;
  }
}
const pages: [string, () => Promise<unknown>, "notFound" | "permiso"][] = [
  [
    "calendario",
    () => Calendar({ searchParams: Promise.resolve({ month: "2029-11" }) }),
    "permiso",
  ],
  [
    "cobertura",
    () => Coverage({ searchParams: Promise.resolve({ month: "2029-11" }) }),
    "notFound",
  ],
  [
    "cobertura/personas",
    () => PeopleMatrix({ searchParams: Promise.resolve({ month: "2029-11" }) }),
    "notFound",
  ],
  [
    "historial",
    () => History({ searchParams: Promise.resolve({}) }),
    "notFound",
  ],
];

describe("lecturas con permiso negado", () => {
  for (const [name, page, kind] of pages) {
    for (const { label, error } of dbErrorVariants("forbidden"))
      it(`${name}: sin permiso por ${label}`, async () => {
        failWith(error);
        const out = await outcome(page);
        if (kind === "notFound") expect(out).toBe("NEXT_NOT_FOUND");
        else expect(out).toMatch(/Necesitás permiso|No tenés permiso/);
      });
    it(`${name}: un error ajeno no se toma por «sin permiso»`, async () => {
      failWith(otherDbError);
      const out = await outcome(page);
      expect(out).not.toBe("NEXT_NOT_FOUND");
      expect(out).not.toContain("No tenés permiso para ver el calendario");
    });
  }
});
