import { afterEach, expect, it, vi } from "vitest";
import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match";
import {
  matchHas,
  prepareDestination,
} from "next/dist/shared/lib/router/utils/prepare-destination";
import { parseBandejaTab } from "@/components/bandeja/bandeja-header";

type Rule = {
  source: string;
  destination: string;
  has?: { type: "query"; key: string; value?: string }[];
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function rules() {
  vi.stubEnv("APP_URL", "");
  const config = (await import("../next.config")).default;
  return (await config.redirects!()) as Rule[];
}

/**
 * Follows an address through the table the way Next does (first rule that
 * matches, `has` on the query, destination query laid over the source one).
 * Returns the address the browser lands on, or null when nothing matches.
 */
async function follow(address: string) {
  const url = new URL(address, "http://app.test");
  const query: Record<string, string | string[]> = {};
  for (const [key, value] of url.searchParams) {
    const seen = query[key];
    query[key] =
      seen === undefined
        ? value
        : [...(Array.isArray(seen) ? seen : [seen]), value];
  }
  for (const rule of await rules()) {
    const params = getPathMatch(rule.source)(url.pathname);
    if (!params) continue;
    const has = rule.has
      ? matchHas({ headers: {} } as never, query, rule.has as never)
      : {};
    if (has === false) continue;
    const { parsedDestination } = prepareDestination({
      appendParamsToQuery: false,
      destination: rule.destination,
      params: { ...params, ...has },
      query,
    });
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(parsedDestination.query ?? {}))
      for (const one of [value].flat()) search.append(key, String(one));
    return `${parsedDestination.pathname}?${search}${parsedDestination.hash ?? ""}`;
  }
  return null;
}

// The order of the parameters is Next's business; what lands is not.
const norm = (address: string | null) => {
  if (!address) return address;
  const url = new URL(address, "http://app.test");
  const entries = [...url.searchParams].sort(([a, x], [b, y]) =>
    `${a}=${x}`.localeCompare(`${b}=${y}`),
  );
  return `${url.pathname}?${new URLSearchParams(entries)}${url.hash}`;
};
const to = (tab: string, rest = "", hash = "") =>
  `/bandeja?tab=${tab}${rest}${hash}`;

// Without parameters, then with the ones that must travel (meeting, notice, ok,
// error, oferta, responsable, ensayo).
const keep =
  "meeting=m1&notice=n1&ok=1&error=guardar&oferta=o1&responsable=r1&ensayo=e1";
const kept =
  "&meeting=m1&notice=n1&ok=1&error=guardar&oferta=o1&responsable=r1&ensayo=e1";

it.each([
  // /respuestas: the general rule, any tab.
  ["/respuestas", to("responder")],
  ["/respuestas?tab=confirmar", to("responder")],
  [`/respuestas?tab=confirmar&${keep}`, to("responder", kept)],
  // «Feedback» and «Disponibilidad» are cards of the one list: an anchor.
  ["/respuestas?tab=feedback", to("responder", "", "#feedback")],
  ["/respuestas?tab=feedback&ok=1", to("responder", "&ok=1", "#feedback")],
  [
    "/respuestas?tab=disponibilidad&error=asignada",
    to("responder", "&error=asignada", "#disponibilidad"),
  ],
  ["/respuestas?tab=disponibilidad", to("responder", "", "#disponibilidad")],
  // /avisos.
  ["/avisos", to("leer")],
  ["/avisos?ver=todos", to("leer", "&ver=todos")],
  [`/avisos?${keep}`, to("leer", kept)],
  // /notas and its folders.
  ["/notas", to("leer")],
  ["/notas?ok=eliminada", to("leer", "&ok=eliminada")],
  ["/notas?ver=enviadas", to("enviado", "&ver=enviadas")],
  [
    "/notas?ver=enviadas&error=datos",
    to("enviado", "&ver=enviadas&error=datos"),
  ],
  ["/notas?ver=archivadas", to("leer", "&ver=archivadas", "#archivadas")],
  ["/notas?archivadas=1", to("leer", "&archivadas=1", "#archivadas")],
  ["/notas?archivadas=1&ok=1", to("leer", "&archivadas=1&ok=1", "#archivadas")],
  // /pedidos and its folders.
  ["/pedidos", to("responder")],
  ["/pedidos?ok=enviado", to("responder", "&ok=enviado")],
  ["/pedidos?ver=me-piden", to("responder", "&ver=me-piden")],
  [
    "/pedidos?ver=me-piden&error=datos",
    to("responder", "&ver=me-piden&error=datos"),
  ],
  ["/pedidos?ver=pedi", to("enviado", "&ver=pedi")],
  ["/pedidos?ver=resueltos", to("enviado", "&ver=resueltos")],
  ["/pedidos?respondidos=1", to("enviado", "&respondidos=1")],
  [
    "/pedidos?ver=me-piden&respondidos=1",
    to("enviado", "&ver=me-piden&respondidos=1"),
  ],
  ["/pedidos?ver=pedi&ok=respondido", to("enviado", "&ver=pedi&ok=respondido")],
  // /confirmaciones goes straight there: no hop through /respuestas.
  ["/confirmaciones", to("responder")],
  [`/confirmaciones?${keep}`, to("responder", kept)],
])("%s lands on %s", async (old, now) => {
  expect(norm(await follow(old))).toBe(norm(now));
});

it("the new tab wins when the old link already brings one", async () => {
  // Next lays the destination's query over the source's: the old `tab` is lost.
  const lands = async (old: string) => norm(await follow(old));
  expect(await lands("/respuestas?tab=confirmar&tab=feedback")).toBe(
    norm(to("responder", "", "#feedback")),
  );
  expect(await lands("/avisos?tab=enviado")).toBe(norm(to("leer")));
  expect(await lands("/pedidos?ver=pedi&tab=leer")).toBe(
    norm(to("enviado", "&ver=pedi")),
  );
  expect(await lands("/notas?tab=responder&tab=enviado")).toBe(
    norm(to("leer")),
  );
  expect(await lands("/confirmaciones?tab=leer")).toBe(norm(to("responder")));
});

it("the old links that already had a tab never end with two", async () => {
  for (const old of [
    "/respuestas?tab=disponibilidad",
    "/avisos?tab=x",
    "/notas?tab=x&ver=enviadas",
    "/pedidos?tab=x",
  ]) {
    const landed = (await follow(old))!;
    expect(landed.match(/tab=/g), old).toHaveLength(1);
  }
});

it("the Bandeja reads one tab even when the address brings several", () => {
  // A repeated key reaches the page as a list, never as a string.
  expect(parseBandejaTab(["leer", "enviado"])).toBe("responder");
  expect(parseBandejaTab("leer")).toBe("leer");
  expect(parseBandejaTab(undefined)).toBe("responder");
});

it("no old route keeps a table row that sends it somewhere else", async () => {
  // Each old index is only reached through the table: a single destination
  // family (/bandeja) and the specific rules come before the general one.
  const all = await rules();
  for (const source of ["/respuestas", "/avisos", "/notas", "/pedidos"]) {
    const mine = all.filter((r) => r.source === source);
    expect(mine.length, source).toBeGreaterThan(0);
    expect(
      mine.every((r) => r.destination.startsWith("/bandeja?tab=")),
      source,
    ).toBe(true);
    const lastSpecific = mine.map((r) => !!r.has).lastIndexOf(true);
    const firstGeneral = mine.findIndex((r) => !r.has);
    if (lastSpecific !== -1) expect(lastSpecific).toBeLessThan(firstGeneral);
  }
  expect(all.filter((r) => r.source === "/confirmaciones")).toEqual([
    {
      source: "/confirmaciones",
      destination: "/bandeja?tab=responder",
      permanent: false,
    },
  ]);
});
