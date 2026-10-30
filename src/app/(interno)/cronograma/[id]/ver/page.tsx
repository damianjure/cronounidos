import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { loadAgenda } from "@/lib/agenda/server";
import { ScopedAgenda } from "@/components/agenda/scoped-agenda";
import { ShareWhatsApp } from "@/components/agenda/share-whatsapp";
import { PrintButton, PrintSheet } from "@/components/agenda/print-sheet";
export default async function Consultation({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const agenda = await loadAgenda(id);
  const state =
    agenda.status === "cancelled"
      ? "Cancelada"
      : agenda.status === "finished"
        ? "Finalizada"
        : agenda.draft
          ? "Borrador · No publicado"
          : "Publicado";
  return (
    <>
      <Link href="/cronograma">‹ Reuniones</Link>
      <div className="page-heading">
        <div>
          <h1>{agenda.title}</h1>
          <p className="muted">
            {agenda.date.split("-").reverse().join("/")} · {state}
          </p>
        </div>
        <div className="editor-toolbar consult-actions">
          {agenda.canEdit && (
            <Link className="button button-primary" href={`/cronograma/${id}`}>
              Editar cronograma
            </Link>
          )}
          {/* Print, WhatsApp and the PDF builder live together so the
              schedule, not four buttons, is what fills the phone screen. */}
          <details className="consult-share">
            <summary className="button button-outline">Compartir</summary>
            <div className="consult-share-menu">
              <PrintButton />
              {!agenda.draft && agenda.status === "published" && (
                <ShareWhatsApp
                  meetingId={id}
                  title={agenda.title}
                  date={agenda.date}
                />
              )}
              {agenda.canShare &&
                !agenda.draft &&
                agenda.status !== "cancelled" && (
                  <Link
                    className="button button-outline"
                    href={`/cronograma/${id}/compartir`}
                  >
                    Compartir programa
                  </Link>
                )}
            </div>
          </details>
          {!agenda.draft && agenda.status !== "cancelled" && (
            <Link className="button button-outline" href={`/en-vivo/${id}`}>
              {agenda.status === "finished" ? "Ver ejecución" : "En vivo"}
            </Link>
          )}
        </div>
      </div>
      <PrintSheet
        title={agenda.title}
        date={agenda.date}
        blocks={agenda.blocks}
      />
      <p className="notice">
        Modo consulta.{" "}
        {agenda.draft
          ? "Este borrador no está publicado."
          : "Estás viendo la versión publicada, no el borrador de edición."}
      </p>
      {agenda.hasDraft && (
        <p className="muted">
          Hay cambios sin publicar. Podés revisarlos desde Editar cronograma.
        </p>
      )}
      <section className="panel">
        <h2>Cronograma</h2>
        <ScopedAgenda
          blocks={agenda.blocks}
          editHref={agenda.canEdit ? `/cronograma/${id}` : undefined}
          personalized={!!agenda.viewer}
        />
      </section>
    </>
  );
}
