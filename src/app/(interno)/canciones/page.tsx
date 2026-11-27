import { redirect } from "next/navigation";
import { legacyHref, queryToStrings } from "@/app/(interno)/recursos/tabs";

export const metadata = { title: "Canciones" };

/**
 * «Canciones» es una pestaña de «Recursos» (DECISIONS 25/11/2026). La pantalla
 * se mudó a `src/components/songs/songs-library.tsx`; esta dirección queda solo
 * para lo que todavía vuelve acá: las acciones de `./actions.ts` (agregar canción
 * y guardar letra) y los enlaces guardados. Conserva la búsqueda y los avisos.
 */
export default async function LegacySongs({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  redirect(legacyHref("canciones", queryToStrings(await searchParams)));
}
