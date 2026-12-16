import { cache } from "react";
import { requireAccess } from "@/lib/auth";

/**
 * ¿Esta persona ve la reunión? La política de lectura de `meetings` decide: una
 * fila que no vuelve es una reunión que no existe o que no le toca. Sirve para
 * contestar «No encontramos» como elemento, sin lanzar `notFound()` (que llega
 * tarde, ver `MeetingMissing`). Una lectura fallida no se disfraza de «no
 * existe»: lanza.
 */
export const meetingVisible = cache(async (id: string): Promise<boolean> => {
  const access = await requireAccess();
  if (access.state !== "approved") return false;
  const { data, error } = await access.client
    .from("meetings")
    .select("id")
    .eq("org_id", access.orgId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("No se pudo consultar la reunión.");
  return Boolean(data);
});
