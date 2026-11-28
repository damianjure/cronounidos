import { recursosHref } from "@/app/(interno)/recursos/tabs";

/**
 * La ficha de una canción en «Recursos · Canciones» (DECISIONS 25/11/2026,
 * tramo 2 de 7.4): arriba los chips de tono, BPM y etiqueta y debajo las
 * pestañas Letra · Acordes · Video · Historial. La pestaña y la canción abierta
 * viven en la dirección (`?song=&ficha=`), como en «Recursos», para que un
 * enlace abra exactamente la parte que importa.
 */
export type FichaTab = "letra" | "acordes" | "video" | "historial";

export const FICHA_TABS: readonly FichaTab[] = [
  "letra",
  "acordes",
  "video",
  "historial",
];

export const FICHA_TAB_LABEL: Record<FichaTab, string> = {
  letra: "Letra",
  acordes: "Acordes",
  video: "Video",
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
  return FICHA_TABS.find((tab) => tab === query.ficha) ?? "letra";
}

/** Enlace a una pestaña de la ficha, conservando lo demás de la dirección. */
export function fichaHref(tab: FichaTab, extra: Record<string, string> = {}) {
  return recursosHref("canciones", { ...extra, ficha: tab });
}

export type FichaChip = { label: string; text: string };

/**
 * Los chips de la ficha: tono, BPM y etiqueta. El tono es el de la canción (el
 * que se usa para transportar los acordes) y solo aparece si la persona ve el
 * cifrado; un dato que falta no deja un chip vacío.
 */
export function fichaChips({
  chordsKey,
  bpm,
  tag,
}: {
  chordsKey?: string | null;
  bpm?: number | null;
  tag?: string | null;
}): FichaChip[] {
  const chips: FichaChip[] = [];
  if (chordsKey) chips.push({ label: "Tono", text: chordsKey });
  if (bpm) chips.push({ label: "BPM", text: String(bpm) });
  const label = tag ? TAG_TEXT[tag] : undefined;
  if (label) chips.push({ label: "Etiqueta", text: label });
  return chips;
}
