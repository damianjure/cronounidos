"use client";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  regenerateCalendarLink,
  revokeCalendarLink,
  type CalendarLinkResult,
} from "@/app/(interno)/calendario/actions";
import { googleCalendarUrl } from "@/lib/calendar/feed";

export type FeedStatus = { version: number; createdAt: string } | null;
const since = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", {
    dateStyle: "medium",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date(iso));

// Una tarjeta por enlace. El token se muestra una sola vez, en la respuesta de
// esta visita: la base guarda solo el hash. El enlace nunca se corta a la
// vista. Regenerar y quitar piden confirmación (la falla de Tecnoiglesia que el
// propietario pidió no copiar).
function FeedCard({
  kind,
  title,
  description,
  help,
  status,
  canManage,
}: {
  kind: "personal" | "church";
  title: string;
  description: string;
  help: string;
  status: FeedStatus;
  canManage: boolean;
}) {
  const [dialog, confirm] = useConfirm();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<CalendarLinkResult | null>(null);
  const [copied, setCopied] = useState(false);
  const data = () => {
    const form = new FormData();
    form.set("kind", kind);
    return form;
  };
  const url = result?.ok && result.kind === kind ? result.url : undefined;
  const request = async (what: "regenerate" | "revoke") => {
    const ok = await confirm(
      what === "regenerate"
        ? {
            title: `¿Regenerar ${title.toLowerCase()}?`,
            description:
              "El enlace anterior deja de funcionar en el acto. Quien lo tuviera agregado a su calendario tendrá que agregar el nuevo.",
            confirmLabel: "Regenerar enlace",
            cancelLabel: "Volver",
          }
        : {
            title: `¿Quitar ${title.toLowerCase()}?`,
            description:
              "El enlace deja de existir. Quien lo tuviera agregado dejará de recibir novedades. No se puede deshacer.",
            confirmLabel: "Quitar enlace",
            cancelLabel: "Volver",
            destructive: true,
          },
    );
    if (!ok) return;
    setCopied(false);
    startTransition(async () => {
      setResult(
        await (what === "regenerate"
          ? regenerateCalendarLink({ message: "" }, data())
          : revokeCalendarLink({ message: "" }, data())),
      );
    });
  };
  return (
    <section className="panel" aria-labelledby={`calendar-${kind}-title`}>
      <div className="section-title">
        <h2 id={`calendar-${kind}-title`}>{title}</h2>
      </div>
      <p className="muted">{description}</p>
      <details className="page-help">
        <summary>Cómo funciona</summary>
        <p className="muted">{help}</p>
        <p className="muted">
          El enlace se muestra una sola vez, al generarlo. Si lo perdés, generá
          uno nuevo: el anterior deja de funcionar.
        </p>
      </details>
      {url ? (
        <div>
          <p className="muted break-all" role="status">
            {url}
          </p>
          <p>
            <Button asChild variant="outline">
              <a href={googleCalendarUrl(url)} target="_blank" rel="noreferrer">
                Añadir a Google Calendar
              </a>
            </Button>{" "}
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                navigator.clipboard
                  ?.writeText(url)
                  .then(() => setCopied(true))
                  .catch(() => setCopied(false))
              }
            >
              Añadir a Outlook u otro
            </Button>
          </p>
          <p className="muted" role="status">
            {copied
              ? "Enlace copiado: pegalo en tu app de calendario."
              : "Copialo ahora: no se vuelve a mostrar."}
          </p>
        </div>
      ) : (
        <p className="muted" role="status">
          {status
            ? `Enlace activo desde el ${since(status.createdAt)}.`
            : "Todavía no hay un enlace."}
        </p>
      )}
      {canManage && (
        <p>
          <Button
            type="button"
            variant={kind === "personal" ? undefined : "outline"}
            disabled={pending}
            onClick={() => void request("regenerate")}
          >
            {status ? "Regenerar enlace" : "Generar enlace"}
          </Button>{" "}
          {status && (
            <Button
              type="button"
              variant="danger"
              disabled={pending}
              onClick={() => void request("revoke")}
            >
              Quitar enlace
            </Button>
          )}
        </p>
      )}
      {result?.message && (
        <p
          className={result.ok ? "form-message" : "form-message error"}
          role={result.ok ? "status" : "alert"}
        >
          {result.message}
        </p>
      )}
      {dialog}
    </section>
  );
}

export function CalendarSubscription({
  personal,
  church,
  canChurch,
}: {
  personal: FeedStatus;
  church: FeedStatus;
  canChurch: boolean;
}) {
  return (
    <>
      <FeedCard
        kind="personal"
        title="Mi calendario"
        description="Tus asignaciones en el calendario de tu teléfono."
        help="Es un enlace privado, solo tuyo. Las asignaciones que todavía no respondiste aparecen como tentativas."
        status={personal}
        canManage
      />
      <FeedCard
        kind="church"
        title="Calendario de la iglesia"
        description="Las reuniones publicadas, para compartir con el equipo."
        help="No incluye borradores, reuniones privadas de equipo ni nombres de personas."
        status={church}
        canManage={canChurch}
      />
      {!canChurch && (
        <p className="muted">
          El enlace de la iglesia lo regenera Admin o el Coordinador de reunión.
        </p>
      )}
    </>
  );
}
