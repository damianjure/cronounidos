import { redirect } from "next/navigation";
import { legacyHref, queryToStrings } from "@/app/(interno)/recursos/tabs";

export const metadata = { title: "Contenidos reutilizables" };

/**
 * «Contenidos» es la pestaña «Contenidos reutilizables» de «Recursos»
 * (DECISIONS 25/11/2026). La pantalla se mudó a
 * `src/components/contenidos/contenidos-view.tsx`; esta dirección queda para lo
 * que todavía vuelve acá: las acciones y la subida de archivos de esta carpeta
 * (`actions.ts`, `upload.ts`) y los enlaces guardados. Conserva la vista
 * (`vista=reunion|catalogo`), el período, el filtro y los avisos.
 */
export default async function LegacyContents({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  redirect(legacyHref("contenidos", queryToStrings(await searchParams)));
}
