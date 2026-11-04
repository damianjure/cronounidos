import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { loadAgenda } from "@/lib/agenda/server";
import { requireAccess } from "@/lib/auth";
import { ScopedAgenda } from "@/components/agenda/scoped-agenda";
import { ShareWhatsApp } from "@/components/agenda/share-whatsapp";
import { PrintButton, PrintSheet } from "@/components/agenda/print-sheet";

export const metadata = { title: "Vista del cronograma" };
export default async function Consultation({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const agenda = await loadAgenda(id);
  // While live runs, "En vivo" is the main action; a failed read keeps editing first.
  const access = await requireAccess();
  const live = access.client
    ? await access.client
        .from("meeting_live_state")
        .select("status")
        .eq("meeting_id", id)
        .maybeSingle()
    : null;
  const running = live?.data?.status === "running";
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
      <Link className="back-link" href="/cronograma">
        <ChevronLeft size={18} aria-hidden="true" />
        Crono
      </Link>
      <div className="page-heading">
        <div>
          <h1>{agenda.title}</h1>
          <p className="muted">
            {agenda.date.split("-").reverse().join("/")} · {state}
          </p>
        </div>
        <div className="editor-toolbar consult-actions">
          {running && (
            <Link className="button button-primary" href={`/en-vivo/${id}`}>
              En vivo
            </Link>
          )}
          {agenda.canEdit && (
            <Link
              className={`button ${running ? "button-outline" : "button-primary"}`}
              href={`/cronograma/${id}`}
            >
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
          {!running && !agenda.draft && agenda.status !== "cancelled" && (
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
