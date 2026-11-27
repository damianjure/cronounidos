import { redirect } from "next/navigation";
import { legacyHref, queryToStrings } from "@/app/(interno)/recursos/tabs";

export const metadata = { title: "Materiales" };

/**
 * «Música por reunión» ya no es una entrada: la biblioteca de las próximas
 * reuniones vive en «Recursos → Materiales» y el repertorio de cada reunión es
 * su pestaña «Música» (DECISIONS 25/11/2026). Esta dirección queda para lo que
 * todavía vuelve acá: `repertorio/[id]/actions.ts` y `material/[id]/actions.ts`
 * redirigen a `/repertorio` cuando no pueden leer la reunión.
 */
export default async function LegacyRepertoire({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  redirect(legacyHref("materiales", queryToStrings(await searchParams)));
}
