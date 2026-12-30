/**
 * «Recursos»: la biblioteca general de «Más» (DECISIONS 25/11/2026) que junta
 * lo que antes eran cuatro entradas —canciones, repertorio, material y
 * contenidos— en tres pestañas. La pestaña vive en la dirección (`?tab=`), como
 * las de «Equipo» y «Contenidos», para que un enlace pueda abrir la que importa.
 * Nada de esto otorga acceso: cada pestaña conserva su propia guarda.
 */
export type RecursosTab = "canciones" | "materiales" | "contenidos";

export const RECURSOS_TAB_LABEL: Record<RecursosTab, string> = {
  canciones: "Canciones",
  materiales: "Materiales",
  contenidos: "Contenidos",
};

/**
 * Materiales es para todos; Canciones, para quien lee la biblioteca; Contenidos
 * reutilizables, para quien coordina.
 */
const ORDER: RecursosTab[] = ["canciones", "materiales", "contenidos"];

export function recursosTabs(
  canCoordinate: boolean,
  canReadSongs = true,
): RecursosTab[] {
  return ORDER.filter(
    (tab) =>
      (tab !== "contenidos" || canCoordinate) &&
      (tab !== "canciones" || canReadSongs),
  );
}

/**
 * `?tab=` elige la pestaña; una que no corresponde (o no existe) cae en la
 * primera propia. Un enlace a Canciones se respeta siempre: esa pantalla explica
 * de quién es.
 */
export function recursosTab(
  query: { tab?: string },
  canCoordinate: boolean,
  canReadSongs = true,
): RecursosTab {
  if (query.tab === "canciones") return "canciones";
  const tabs = recursosTabs(canCoordinate, canReadSongs);
  return tabs.find((tab) => tab === query.tab) ?? tabs[0];
}

/** Enlace a una pestaña, conservando lo demás de la dirección (búsqueda, filtros). */
export function recursosHref(
  tab: RecursosTab,
  extra: Record<string, string> = {},
) {
  const params = new URLSearchParams({ tab, ...extra });
  return `/recursos?${params}`;
}

/** Las direcciones viejas siguen entrando: cada una apunta a su pestaña. */
export function legacyHref(tab: RecursosTab, query: Record<string, string>) {
  const params = new URLSearchParams({ tab });
  for (const [key, value] of Object.entries(query))
    if (value) params.set(key, value);
  return `/recursos?${params}`;
}

/** Los parámetros de la dirección como texto: ignora listas y valores vacíos. */
export function queryToStrings(
  query: Record<string, string | string[] | undefined>,
) {
  const flat: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    const text = Array.isArray(value) ? value[0] : value;
    if (text) flat[key] = text;
  }
  return flat;
}
