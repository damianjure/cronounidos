import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  context: vi.fn(),
  rpc: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/editor/server", () => ({ editorContext: m.context }));
vi.mock("@/lib/auth", () => ({
  accessContext: vi.fn(),
  requireAccess: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Error(`redirect:${url}`);
  }),
  useSearchParams: () => m.params,
  usePathname: () => "/recursos",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
import { deleteCatalogItem } from "../src/app/(interno)/cronograma/contenidos/actions";
import { CatalogNotice } from "../src/components/catalog/catalog-form";
import { placesText } from "../src/lib/contents/where-used";

const RES = "80000000-0000-4000-8000-000000000001";
const form = (kind: string) => {
  const f = new FormData();
  f.set("kind", kind);
  f.set("id", RES);
  f.set("confirmed", "1");
  return f;
};

beforeEach(() => {
  vi.resetAllMocks();
  m.params = new URLSearchParams();
});

it("S10: formats where an item is used with the meeting name and date", () => {
  expect(placesText([{ title: "Reunión general", date: "2026-12-27" }])).toBe(
    "Reunión general (27 dic)",
  );
  expect(
    placesText([
      { title: "A", date: "2026-12-27" },
      { title: "B", date: "2027-01-03" },
      { title: "C", date: "2027-01-10" },
      { title: "D", date: "2027-01-17" },
    ]),
  ).toBe("A (27 dic), B (3 ene), C (10 ene) y 1 más");
  expect(placesText([])).toBeNull();
});

it("S10: the «en uso» notice says where, and keeps the old text without it", () => {
  m.params = new URLSearchParams("error=uso&donde=Reunión general (27 dic)");
  expect(renderToStaticMarkup(CatalogNotice())).toContain(
    "El recurso está en uso en Reunión general (27 dic).",
  );
  m.params = new URLSearchParams("error=uso");
  expect(renderToStaticMarkup(CatalogNotice())).toContain(
    "El recurso está en uso. Cambiá primero sus vínculos en un borrador.",
  );
});

it("S10: refusing to delete a resource in use redirects with where it is used", async () => {
  const chain = (data: unknown): Record<string, unknown> => {
    const c: Record<string, unknown> = {
      then: (done: (v: unknown) => unknown) => done({ data, error: null }),
    };
    for (const k of ["select", "eq", "in", "order", "limit"]) c[k] = () => c;
    return c;
  };
  m.rpc.mockResolvedValue({ data: null, error: { message: "in use" } });
  m.context.mockResolvedValue({
    orgId: "org",
    client: {
      rpc: m.rpc,
      from: (table: string) =>
        chain(
          table === "resource_links"
            ? [{ block_id: "b1" }]
            : table === "meeting_blocks"
              ? [{ id: "b1", revision_id: "r1" }]
              : table === "meeting_revisions"
                ? [{ id: "r1", meeting_id: "mt1" }]
                : table === "meetings"
                  ? [
                      {
                        id: "mt1",
                        title: "Reunión general",
                        date: "2026-12-27",
                      },
                    ]
                  : [],
        ),
    },
  });
  let url = "";
  try {
    await deleteCatalogItem(form("resources"));
  } catch (error) {
    url = (error as Error).message;
  }
  expect(url).toContain("error=uso");
  expect(decodeURIComponent(url)).toContain("donde=Reunión general (27 dic)");
});

it("S10: a failed lookup of where still redirects with the plain «en uso»", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "in use" } });
  m.context.mockResolvedValue({
    orgId: "org",
    client: {
      rpc: m.rpc,
      from: () => {
        throw new Error("boom");
      },
    },
  });
  await expect(deleteCatalogItem(form("resources"))).rejects.toThrow(
    "redirect:/cronograma/contenidos?tipo=resources&error=uso",
  );
});
