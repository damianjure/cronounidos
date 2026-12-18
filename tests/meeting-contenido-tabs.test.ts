import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  useRouter: () => ({ refresh: vi.fn() }),
}));
import {
  contenidoLinks,
  materialContentCount,
  musicaMaterialTabs,
  type MeetingNav,
} from "../src/lib/meeting-nav";
import { MeetingMoments } from "../src/components/meeting/meeting-nav";

// DECISIONS (25/11/2026, «Recursos» en «Más» y contenido según el equipo en la
// reunión): «junto a Programa aparecen Música y Material solo si alguno de los
// equipos de la persona tiene algo ahí. Quien está en varios equipos (por
// ejemplo Música y Multimedia) ve las dos pestañas, primero la de su función
// principal.»

const musicTeam = { teamId: "t-music", areaKey: "music", primary: false };
const multimediaTeam = {
  teamId: "t-multimedia",
  areaKey: "multimedia",
  primary: false,
};

it("no hay pestaña sin equipo del área, aunque la reunión tenga contenido", () => {
  expect(musicaMaterialTabs({ teams: [], songs: 4, material: 3 })).toEqual([]);
  expect(
    musicaMaterialTabs({
      teams: [{ teamId: "t-sound", areaKey: "sound", primary: false }],
      songs: 4,
      material: 3,
    }),
  ).toEqual([]);
});

it("no hay pestaña si el equipo de la persona no tiene nada en esa reunión", () => {
  expect(
    musicaMaterialTabs({ teams: [musicTeam], songs: 0, material: 0 }),
  ).toEqual([]);
  expect(
    musicaMaterialTabs({ teams: [multimediaTeam], songs: 3, material: 0 }),
  ).toEqual([]);
});

it("cada pestaña aparece por su propio equipo y su propio contenido", () => {
  expect(
    musicaMaterialTabs({ teams: [musicTeam], songs: 2, material: 0 }),
  ).toEqual(["musica"]);
  expect(
    musicaMaterialTabs({ teams: [multimediaTeam], songs: 0, material: 1 }),
  ).toEqual(["material"]);
});

it("con los dos equipos ve las dos pestañas, primero la de su función principal", () => {
  expect(
    musicaMaterialTabs({
      teams: [musicTeam, multimediaTeam],
      songs: 2,
      material: 1,
    }),
  ).toEqual(["musica", "material"]);
  expect(
    musicaMaterialTabs({
      teams: [musicTeam, { ...multimediaTeam, primary: true }],
      songs: 2,
      material: 1,
    }),
  ).toEqual(["material", "musica"]);
  expect(
    musicaMaterialTabs({
      teams: [{ ...musicTeam, primary: true }, multimediaTeam],
      songs: 2,
      material: 1,
    }),
  ).toEqual(["musica", "material"]);
});

it("sin función principal marcada en ninguno de los dos, Música va primero", () => {
  expect(
    musicaMaterialTabs({
      teams: [multimediaTeam, musicTeam],
      songs: 2,
      material: 1,
    }),
  ).toEqual(["musica", "material"]);
});

it("Material cuenta solo los bloques que recibieron algo", () => {
  expect(
    materialContentCount({
      blocks: [
        { songs: [{ songId: "s" }], notes: [] },
        { songs: [], notes: [{ id: "n" }] },
        { songs: [], notes: [] },
      ],
    }),
  ).toBe(2);
  expect(materialContentCount({ blocks: [] })).toBe(0);
  expect(materialContentCount(null)).toBe(0);
});

it("Material también cuenta los bloques que solo recibieron enlaces", () => {
  const view = {
    blocks: [
      { blockKey: "a", songs: [{ songId: "s" }], notes: [] },
      { blockKey: "b", songs: [], notes: [] },
      { blockKey: "c", songs: [], notes: [] },
    ],
  };
  // «a» ya contaba; «b» suma por su enlace; «c» sigue vacío.
  expect(materialContentCount(view, ["a", "b", "b"])).toBe(2);
  expect(materialContentCount(view, [])).toBe(1);
  // Sin la vista de bloques no hay nada que contar, ni siquiera enlaces.
  expect(materialContentCount(null, ["a"])).toBe(0);
});

it("un toque a la música y al material de la reunión", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  expect(contenidoLinks(id, ["musica"])).toEqual([
    { key: "musica", href: `/repertorio/${id}`, label: "Ver la música" },
  ]);
  expect(contenidoLinks(id, ["material", "musica"])).toEqual([
    { key: "material", href: `/material/${id}`, label: "Ver el material" },
    { key: "musica", href: `/repertorio/${id}`, label: "Ver la música" },
  ]);
  expect(contenidoLinks(id, [])).toEqual([]);
});

const id = "11111111-1111-4111-8111-111111111111";
const planner: MeetingNav = {
  title: "Culto del domingo",
  date: "2026-11-22",
  status: "published",
  published: true,
  canPlan: true,
  liveStarted: true,
  canEdit: true,
  canShare: false,
  canStaff: true,
  teams: [],
};
const subLabels = (html: string) => {
  const nav = html.match(
    /<nav[^>]*aria-label="Secciones de la reunión"[^>]*>(.*?)<\/nav>/,
  );
  return nav
    ? [...nav[1].matchAll(/<a [^>]*>(.*?)<\/a>/g)].map((x) =>
        x[1].replace(/<[^>]*>/g, ""),
      )
    : null;
};

it("las pestañas de la reunión son Programa · Personas y después Música y Material", () => {
  const base = renderToStaticMarkup(
    h(MeetingMoments, {
      id,
      nav: planner,
      moment: "preparar" as const,
      sub: "programa" as const,
    }),
  );
  expect(subLabels(base)).toEqual([
    "Programa",
    "Personas",
    "En vivo",
    "Cierre",
  ]);
  const withContents = renderToStaticMarkup(
    h(MeetingMoments, {
      id,
      nav: planner,
      moment: "preparar" as const,
      sub: "musica" as const,
      contents: ["musica", "material"] as const,
    }),
  );
  expect(subLabels(withContents)).toEqual([
    "Programa",
    "Personas",
    "Música",
    "Material",
    "En vivo",
    "Cierre",
  ]);
  expect(withContents).toContain(`href="/repertorio/${id}"`);
  expect(withContents).toContain(`href="/material/${id}"`);
  expect(withContents).toMatch(
    new RegExp(`aria-current="page" href="/repertorio/${id}"`),
  );
});

it("sin contenido en la reunión, Música y Material no se dibujan", () => {
  const html = renderToStaticMarkup(
    h(MeetingMoments, {
      id,
      nav: planner,
      moment: "preparar" as const,
      sub: "programa" as const,
      contents: [] as const,
    }),
  );
  expect(subLabels(html)).toEqual([
    "Programa",
    "Personas",
    "En vivo",
    "Cierre",
  ]);
  expect(html).not.toContain(`/repertorio/${id}`);
});
