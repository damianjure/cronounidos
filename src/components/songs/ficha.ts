import { recursosHref } from "@/app/(interno)/recursos/tabs";

/**
 * La ficha de una canción en «Recursos · Canciones» (DECISIONS 25/11/2026,
 * tramo 2 de 7.4): las pestañas son
 * Letra · Acordes · Link · Historial; el tono y el BPM viven en «Acordes». La pestaña y la canción abierta
 * viven en la dirección (`?song=&ficha=`), como en «Recursos», para que un
 * enlace abra exactamente la parte que importa.
 */
export type FichaTab = "letra" | "acordes" | "link" | "historial";

export const FICHA_TABS: readonly FichaTab[] = [
  "letra",
  "acordes",
  "link",
  "historial",
];

export const FICHA_TAB_LABEL: Record<FichaTab, string> = {
  letra: "Letra",
  acordes: "Acordes",
  link: "Link",
  historial: "Historial",
};

/** Las etiquetas de la biblioteca, dichas igual en la lista y en la ficha. */
export const TAG_TEXT: Record<string, string> = {
  choir: "Coro",
  music: "Música",
  both: "Coro y Música",
};

/** `?ficha=` elige la pestaña; sin ella (o con una que no existe) abre Letra. */
export function fichaTab(query: { ficha?: string }): FichaTab {
  // «Video» pasó a llamarse «Link» (14/12/2026): un enlace viejo sigue abriendo.
  const asked = query.ficha === "video" ? "link" : query.ficha;
  return FICHA_TABS.find((tab) => tab === asked) ?? "letra";
}

/** Enlace a una pestaña de la ficha, conservando lo demás de la dirección. */
export function fichaHref(tab: FichaTab, extra: Record<string, string> = {}) {
  return recursosHref("canciones", { ...extra, ficha: tab });
}

/**
 * «Tono G · 72 BPM», arriba de los acordes: el dato que falta no se nombra. El
 * tono solo llega a quien ve el cifrado.
 */
export function chordsSummary({
  chordsKey,
  bpm,
}: {
  chordsKey?: string | null;
  bpm?: number | null;
}) {
  return [chordsKey ? `Tono ${chordsKey}` : "", bpm ? `${bpm} BPM` : ""]
    .filter(Boolean)
    .join(" · ");
}

/** Lo que una acción de la ficha devuelve a la dirección: búsqueda, filtros y página. */
export function fichaKeep(form: FormData) {
  const keep: Record<string, string> = {};
  for (const key of [
    "q",
    "etiqueta",
    "letra",
    "enlaces",
    "interprete",
    "page",
  ]) {
    const value = form.get(`keep_${key}`);
    if (typeof value === "string" && value && value.length <= 200)
      keep[key] = value;
  }
  return keep;
}
