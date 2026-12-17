// Sitios que el test guardia encontró en catálogos y contenidos: plantillas,
// series, canciones y archivos de recursos leen el código del error de la base
// (o el texto viejo), igual que el resto de la serie.
import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  context: vi.fn(),
  rpc: vi.fn(),
  access: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/editor/server", () => ({ editorContext: m.context }));
vi.mock("@/lib/auth", () => ({
  accessContext: m.access,
  requireAccess: m.access,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));
import { applyTemplateSelected } from "@/app/(interno)/cronograma/catalogos/actions";
import {
  saveCatalogItem,
  saveSongDetails,
} from "@/app/(interno)/cronograma/contenidos/actions";
import { deleteResourceFile } from "@/app/(interno)/cronograma/contenidos/upload";
import { DB_ERRORS, type DbErrorKey } from "@/lib/db-errors";
import { dbErrorVariants, otherDbError } from "./helpers/db-error-variants";

const u = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const form = (values: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
};
async function seen(run: () => Promise<unknown>) {
  try {
    return JSON.stringify(await run());
  } catch (e) {
    return (e as Error).message;
  }
}
const failWith = (error: unknown) =>
  m.rpc.mockImplementation(async () => ({ data: null, error }));
beforeEach(() => {
  vi.resetAllMocks();
  const ctx = { state: "approved", orgId: u(9), client: { rpc: m.rpc } };
  m.context.mockResolvedValue(ctx);
  m.access.mockResolvedValue(ctx);
});

const template = () =>
  applyTemplateSelected(
    form({ id: u(1), version: "2", confirm: "yes", targets: `${u(2)}:3` }),
  );
const series = () =>
  saveCatalogItem(
    { message: "" },
    form({ kind: "series", id: u(3), title: "Serie", expectedCount: "0" }),
  );
const song = () =>
  saveSongDetails(
    { message: "" },
    form({ id: u(4), title: "Título", artist: "Artista" }),
  );
const file = () =>
  deleteResourceFile(
    form({
      id: u(5),
      oldPath: `${u(6)}/${u(7)}.pdf`,
      confirm: "yes",
    }),
  );

type Case = [string, DbErrorKey, () => Promise<unknown>, RegExp];
const cases: Case[] = [
  ["applyTemplateSelected", "versionConflict", template, /cambi/i],
  ["applyTemplateSelected", "templateVersionConflict", template, /cambi/i],
  ["applyTemplateSelected", "existingDraft", template, /cambi/i],
  ["applyTemplateSelected", "meetingClosed", template, /cambi/i],
  [
    "saveCatalogItem(series)",
    "seriesNameTaken",
    series,
    /Ya existe otra serie/,
  ],
  [
    "saveCatalogItem(series)",
    "seriesHasPrivateMeetings",
    series,
    /contactá a Admin/,
  ],
  ["saveCatalogItem(series)", "seriesChanged", series, /La serie cambió/],
  ["saveSongDetails", "duplicateSong", song, /Ya hay una canción/],
  ["deleteResourceFile", "resourceChanged", file, /error=conflicto/],
  ["deleteResourceFile", "resourceInUse", file, /error=uso/],
];
describe("catálogos y contenidos", () => {
  for (const [name, key, run, expected] of cases)
    for (const { label, error } of dbErrorVariants(key))
      it(`${name}: ${key} por ${label}`, async () => {
        failWith(error);
        const got = await seen(run);
        expect(got).toMatch(expected);
        // Solo el texto viejo, sin el código, ya no decide.
        failWith({ code: "P0001", message: DB_ERRORS[key].messages[0] });
        expect(await seen(run)).not.toBe(got);
        failWith(otherDbError);
        expect(await seen(run)).not.toBe(got);
      });
});
