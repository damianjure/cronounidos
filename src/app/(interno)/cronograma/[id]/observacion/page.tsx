import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { sendObservation } from "./actions";

export const metadata = { title: "Enviar una observación" };
const errors: Record<string, string> = {
  datos: "Escribí la observación (hasta 500 caracteres).",
  editor:
    "Quien edita el programa no necesita enviar observaciones: editá directamente.",
  cerrada: "La reunión ya está cerrada o cancelada.",
  permiso: "No tenés acceso a esta reunión para enviar observaciones.",
  guardar: "No se pudo enviar. Intentá de nuevo.",
};
const rows = z.array(
  z.object({
    id: z.uuid(),
    blockKey: z.string().nullable(),
    body: z.string(),
    createdAt: z.string(),
    author: z.string(),
  }),
);

export default async function Observation({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const query = await searchParams;
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  // Solo Programa y Administración leen lo enviado; para el resto la base responde «Forbidden».
  const read = await access.client.rpc("list_meeting_observations", {
    p_meeting: id,
  });
  const list = rows.safeParse(read.data);
  // R-19: say it before offering the form, not after the text was typed. A
  // failed read keeps the form: the database still decides on send.
  const statusRead = await access.client
    .from("meeting_list")
    .select("status")
    .eq("id", id)
    .maybeSingle();
  const closed =
    !statusRead.error &&
    ["finished", "cancelled"].includes(
      (statusRead.data as { status: string } | null)?.status ?? "",
    );
  return (
    <>
      <Link className="back-link" href={`/cronograma/${id}/ver`}>
        <ChevronLeft size={18} aria-hidden="true" />
        Volver al cronograma
      </Link>
      <h1>Enviar una observación</h1>
      <p className="muted">
        Llega a Programa y Administración. No hay respuesta y no cambia el
        borrador. No es el feedback posterior a la reunión ni un mensaje.
      </p>
      {query.ok && (
        <p className="notice" role="status">
          Observación enviada.
        </p>
      )}
      {query.error && (
        <p className="notice error" role="alert">
          {errors[query.error] ?? errors.guardar}
        </p>
      )}
      {closed ? (
        <p className="notice" role="status">
          {errors.cerrada} Ya no se pueden enviar observaciones.
        </p>
      ) : (
        <form action={sendObservation} className="panel stack">
          <input type="hidden" name="meetingId" value={id} />
          <label className="field">
            Actividad (opcional)
            <input name="block" maxLength={100} placeholder="Toda la reunión" />
          </label>
          <label className="field">
            Observación
            <textarea name="body" rows={4} maxLength={500} required />
          </label>
          <SubmitButton>Enviar observación</SubmitButton>
        </form>
      )}
      {list.success && (
        <section className="panel" aria-labelledby="received">
          <h2 id="received">Observaciones recibidas</h2>
          {list.data.length === 0 ? (
            <p className="muted">Todavía no hay observaciones.</p>
          ) : (
            <ul className="stack" style={{ listStyle: "none", padding: 0 }}>
              {list.data.map((o) => (
                <li key={o.id}>
                  <strong>{o.author}</strong>
                  {o.blockKey ? ` · ${o.blockKey}` : ""}
                  <p>{o.body}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
