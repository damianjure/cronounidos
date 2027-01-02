"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  regenerateCalendarLink,
  revokeCalendarLink,
  type CalendarLinkResult,
} from "@/app/(interno)/calendario/actions";
import { googleCalendarUrl } from "@/lib/calendar/feed";
import { copyText } from "@/lib/copy-text";

export type FeedStatus = { version: number; createdAt: string } | null;
const since = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", {
    dateStyle: "medium",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date(iso));

// There is something to replace only once a link exists.
export function replacesLink(status: FeedStatus, url: string | undefined) {
  return status !== null || url !== undefined;
}

// Una tarjeta por enlace. El token se muestra una sola vez, en la respuesta de
// esta visita: la base guarda solo el hash. El enlace nunca se corta a la
// vista. Regenerar y quitar piden confirmación (la falla de Tecnoiglesia que el
// propietario pidió no copiar).
export function FeedCard({
  kind,
  title,
  description,
  status,
  canManage,
}: {
  kind: "personal" | "church";
  title: string;
  description: string;
  status: FeedStatus;
  canManage: boolean;
}) {
  const [dialog, confirm] = useConfirm();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<CalendarLinkResult | null>(null);
  const data = () => {
    const form = new FormData();
    form.set("kind", kind);
    return form;
  };
  const url = result?.ok && result.kind === kind ? result.url : undefined;
  const request = async (what: "regenerate" | "revoke") => {
    const ok =
      what === "regenerate" && !replacesLink(status, url)
        ? true
        : await confirm(
            what === "regenerate"
              ? {
                  title: `¿Regenerar ${title.toLowerCase()}?`,
                  description:
                    "El enlace anterior deja de servir. Quien lo usaba tiene que agregar el nuevo.",
                  confirmLabel: "Regenerar enlace",
                  cancelLabel: "Volver",
                  destructive: true,
                }
              : {
                  title: `¿Quitar ${title.toLowerCase()}?`,
                  description:
                    "Quien lo usaba deja de recibir novedades. No se puede deshacer.",
                  confirmLabel: "Quitar enlace",
                  cancelLabel: "Volver",
                  destructive: true,
                },
          );
    if (!ok) return;
    startTransition(async () => {
      setResult(
        await (what === "regenerate"
          ? regenerateCalendarLink({ message: "" }, data())
          : revokeCalendarLink({ message: "" }, data())),
      );
    });
  };
  return (
    <section
      className="panel feed-card"
      aria-labelledby={`calendar-${kind}-title`}
    >
      <div className="section-title">
        <h2 id={`calendar-${kind}-title`}>{title}</h2>
      </div>
      <p className="muted">{description}</p>
      {url ? (
        <div>
          <p className="muted break-all" role="status">
            {url}
          </p>
          <p className="feed-actions">
            <Button asChild variant="outline">
              <a href={googleCalendarUrl(url)} target="_blank" rel="noreferrer">
                Añadir a Google Calendar
              </a>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={async () => {
                const id = "calendar-link";
                if (await copyText(navigator.clipboard, url))
                  toast.success(
                    "Enlace copiado. Pegalo en tu app de calendario.",
                    { id },
                  );
                else
                  toast.error(
                    "No se pudo copiar. Mantené apretado el enlace para copiarlo.",
                    { id },
                  );
              }}
            >
              Copiar enlace
            </Button>
          </p>
          <p className="muted" role="status">
            Para Outlook u otra app. Copialo ahora: no se vuelve a mostrar.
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
        <p className="feed-actions">
          <Button
            type="button"
            variant={kind === "personal" ? undefined : "outline"}
            disabled={pending}
            onClick={() => void request("regenerate")}
          >
            {status ? "Regenerar enlace" : "Generar enlace"}
          </Button>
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
        status={personal}
        canManage
      />
      <FeedCard
        kind="church"
        title="Calendario de la iglesia"
        description="Las reuniones publicadas, para compartir con el equipo."
        status={church}
        canManage={canChurch}
      />
      <details className="page-help">
        <summary>Cómo funciona</summary>
        <dl className="facts">
          <dt>Mi calendario</dt>
          <dd>Solo tuyo. Lo que no respondiste figura sin confirmar.</dd>
          <dt>De la iglesia</dt>
          <dd>Sin borradores, reuniones de equipo ni nombres.</dd>
          <dt>El enlace</dt>
          <dd>
            Se muestra una vez. Si generás otro, el anterior deja de andar.
          </dd>
          {!canChurch && (
            <>
              <dt>Quién renueva el de la iglesia</dt>
              <dd>Admin o el Coordinador de reunión.</dd>
            </>
          )}
        </dl>
      </details>
    </>
  );
}
