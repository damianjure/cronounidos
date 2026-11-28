import { redirect } from "next/navigation";

export const metadata = { title: "Disponibilidad del equipo" };

/**
 * Plan 6.1: la disponibilidad del equipo pasó a ser una pestaña de «Equipo»
 * (mi-area/equipo). La dirección vieja queda como redirección porque hay
 * enlaces que apuntan acá (por ejemplo, la puerta de Disponibilidad personal) y
 * las acciones de consulta vuelven a esta dirección con su resultado.
 */
export default async function TeamAvailabilityRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const query = await searchParams;
  const params = new URLSearchParams({ tab: "disponibilidad" });
  if (query.equipo) params.set("equipo", query.equipo);
  for (const key of ["ok", "error", "t"] as const)
    if (query[key]) params.set(key, query[key]);
  redirect(`/mi-area/equipo?${params.toString()}`);
}
