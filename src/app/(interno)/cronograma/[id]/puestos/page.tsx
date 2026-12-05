import { notFound, redirect } from "next/navigation";
import { isUuid } from "@/lib/is-uuid";

export const metadata = { title: "Puestos" };

// «Puestos» se cerró el 05/12/2026: lo que mostraba (puestos por equipo,
// reemplazos, cruces y responsables) es la sección «Puestos por equipo» de
// «Personas». Esta ruta queda solo para enlaces y marcadores viejos.
const KEEP = ["volver", "error", "ok", "disp"] as const;

export default async function Positions({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const query = await searchParams;
  const next = new URLSearchParams();
  for (const key of KEEP) {
    const value = query[key];
    if (typeof value === "string") next.set(key, value);
  }
  const text = next.toString();
  redirect(`/cronograma/${id}/personas${text ? `?${text}` : ""}`);
}
